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
export const RAW_LEATHER_SWATCHES_DATA=[];
export const LEATHER_COLOR_SWATCHES_DATA=[];
export const RAW_BUCKLE_FINISHES_DATA=[];
export const BUCKLE_HARDWARE_FINISHES_DATA=[];
_r.hideLibrary=(d)=>{
  Object.assign(OWNER_TANNERIES_DATA,d.ownerTanneries);
  OWNER_HIDE_LIBRARY_DATA.splice(0,OWNER_HIDE_LIBRARY_DATA.length,...d.ownerHideLibrary.map((h)=>({
    ...h,
    stretchAlongBackbonePct:h.stretchAlongBackbonePct??undefined,
    stretchAcrossBackbonePct:h.stretchAcrossBackbonePct??undefined,
    wetMoldingStretchLimitPct:h.wetMoldingStretchLimitPct??undefined,
  })));
  RAW_LEATHER_SWATCHES_DATA.splice(0,RAW_LEATHER_SWATCHES_DATA.length,...d.rawLeatherSwatches);
  LEATHER_COLOR_SWATCHES_DATA.splice(0,LEATHER_COLOR_SWATCHES_DATA.length,...d.rawLeatherSwatches.map(([id,name,tannery,physicsProfileId,colorHex,edgeHex,stitchThreadHex,roughness,metalness])=>({id,name,tannery,tannageLabel:tannery,physicsProfileId,colorHex,edgeHex,stitchThreadHex,roughness,metalness})));
  RAW_BUCKLE_FINISHES_DATA.splice(0,RAW_BUCKLE_FINISHES_DATA.length,...d.rawBuckleFinishes);
  BUCKLE_HARDWARE_FINISHES_DATA.splice(0,BUCKLE_HARDWARE_FINISHES_DATA.length,...d.rawBuckleFinishes.map(([id,name,colorHex,roughness,metalness])=>({id,name,colorHex,roughness,metalness})));
};`,
  },
  {
    suffix: '/packages/leather/src/patterns/hardware-catalog-data.ts',
    sectionKey: 'leatherHardware',
    code: `${REG_PREAMBLE}
export const HARDWARE_PRESET_SPECS_DATA={};
_r.leatherHardware=(d)=>{
  Object.assign(HARDWARE_PRESET_SPECS_DATA,d);
};`,
  },
  {
    suffix: '/packages/horology/src/kinematics/external-movement-catalog-data.ts',
    sectionKey: 'horologyMovements',
    code: `${REG_PREAMBLE}
export const EXTERNAL_MOVEMENT_SPECIMENS_DATA=[];
export const HG3_ENVELOPE_SPECS_DATA={};
_r.horologyMovements=(d)=>{
  EXTERNAL_MOVEMENT_SPECIMENS_DATA.splice(0,EXTERNAL_MOVEMENT_SPECIMENS_DATA.length,...d.externalMovementSpecimens);
  Object.assign(HG3_ENVELOPE_SPECS_DATA,d.hg3EnvelopeSpecs);
};`,
  },
  {
    suffix: '/packages/horology/src/iso-286-catalog-data.ts',
    sectionKey: 'iso286Tables',
    code: `${REG_PREAMBLE}
export const IT_TABLE_UM_DATA={};
export const SHAFT_DEV_MAIN_UM_DATA={};
export const SHAFT_S_SUBSTEPS_UM_DATA=[];
_r.iso286Tables=(d)=>{
  Object.assign(IT_TABLE_UM_DATA,d.itTableUm);
  Object.assign(SHAFT_DEV_MAIN_UM_DATA,d.shaftDevMainUm);
  SHAFT_S_SUBSTEPS_UM_DATA.splice(0,SHAFT_S_SUBSTEPS_UM_DATA.length,...d.shaftSSubstepsUm);
};`,
  },
  {
    suffix: '/packages/horology/src/jewels/micro-fasteners-catalog-data.ts',
    sectionKey: 'microFasteners',
    code: `${REG_PREAMBLE}
export const WATCH_SCREW_ROWS_DATA=[];
export const ISO_MINI_ROWS_DATA=[];
export const WATCH_SCREW_ENVELOPES_DATA={};
export const ISO_MINIATURE_SCREW_ENVELOPES_DATA={};
_r.microFasteners=(d)=>{
  WATCH_SCREW_ROWS_DATA.splice(0,WATCH_SCREW_ROWS_DATA.length,...d.watchScrewRows);
  ISO_MINI_ROWS_DATA.splice(0,ISO_MINI_ROWS_DATA.length,...d.isoMiniRows);
  const f=(rows,c,out)=>{for(const r of rows)out[r[0]]={designation:r[0],majorDiameterMm:r[1],pitchMm:r[2],headDiameterMm:r[3],headHeightMm:r[4],slotWidthMm:r[5],slotDepthMm:r[6],tapDrillMm:r[7],clearanceHoleMm:r[8],counterboreDiameterMm:r[9],sourceTag:'reference-default',citationNote:c};};
  f(d.watchScrewRows,d.watchScrewCitation,WATCH_SCREW_ENVELOPES_DATA);
  f(d.isoMiniRows,d.isoMiniCitation,ISO_MINIATURE_SCREW_ENVELOPES_DATA);
};`,
  },
  {
    suffix: '/packages/kernel/src/sheet-metal/sheet-metal-catalog-data.ts',
    sectionKey: 'sheetMetalPresets',
    code: `${REG_PREAMBLE}
export const SHEET_METAL_MATERIAL_PRESETS_DATA={};
_r.sheetMetalPresets=(d)=>{
  Object.assign(SHEET_METAL_MATERIAL_PRESETS_DATA,d);
};`,
  },
  {
    suffix: '/packages/interchange/src/2d/leather-cam-catalog-data.ts',
    sectionKey: 'leatherCamLayers',
    code: `${REG_PREAMBLE}
export const LEATHER_CAM_LAYER_MAP_DATA={};
_r.leatherCamLayers=(d)=>{
  Object.assign(LEATHER_CAM_LAYER_MAP_DATA,d);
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
 * Build-only empty hydration store stubs for Wave 13 `OR-15` / `OR-16` (`ADR 025`)
 * `@sjcad/interchange` `*-catalog-data.ts` leaf modules. Hydrated lazily at runtime from
 * `/knowledge/virtual-machines-v1.json` and `/knowledge/material-compensation-v1.json`
 * so `0 B` of catalog data ships inside `dist/assets/*.js`.
 */
export const WAVE13_KNOWLEDGE_LEAF_STUBS: readonly CatalogLeafStub[] = [
  {
    suffix: '/packages/interchange/src/verify/virtual-machine-catalog-data.ts',
    sectionKey: 'virtualMachines',
    code: `export const VIRTUAL_MACHINE_PRESETS_DATA=[];`,
  },
  {
    suffix: '/packages/interchange/src/3d/material-compensation-catalog-data.ts',
    sectionKey: 'materialCompensation',
    code: `export const MATERIAL_COMPENSATION_PRESETS_DATA=[];`,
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
  for (const entry of WAVE13_KNOWLEDGE_LEAF_STUBS) {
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

const JS_TYPEOF_SKIP = new Set([
  'string',
  'number',
  'object',
  'boolean',
  'function',
  'undefined',
  'symbol',
  'bigint',
  'use strict',
]);

const BOOTSTRAP_COPY_SKIP = new Set([
  'module',
  'classic',
  'message',
  'SOLVE_SKETCH_PREVIEW',
  'uiIcons',
  'uiSelectOptions',
  'workerPresets',
  'copyTable',
  'shortCopyTable',
  'sjcad.knowledge.hydrators',
]);

function isEligibleShortCopyString(val: string): boolean {
  if (val.length < 6 || val.length > 11) return false;
  if (JS_TYPEOF_SKIP.has(val) || BOOTSTRAP_COPY_SKIP.has(val)) return false;
  if (!/[A-Za-z]{3,}/.test(val)) return false;
  if (/^(?:https?:|data:|\/[a-zA-Z0-9._-]+$|\.\.?\/)/.test(val)) return false;
  if (val.includes('[data-')) return false;
  if (val.includes('copyTable')) return false;
  return true;
}

function isEligibleCopyString(val: string, _mode: 'app' | 'headless-errors'): boolean {
  if (val.length < 12) return false;
  if (BOOTSTRAP_COPY_SKIP.has(val)) return false;
  if (!/[A-Za-z]{3,}/.test(val)) return false;
  if (/^(?:https?:|data:|\/[a-zA-Z0-9._-]+$|\.\.?\/)/.test(val)) return false;
  if (val.includes('[data-')) return false;
  // Never replace bootstrap hydration error strings or catalog paths (may run before __sjT exists)
  if (val.includes('/knowledge/') || val.includes('shop-catalogs') || val.includes('copyTable')) {
    return false;
  }
  // Never replace CSS class lists (lowercase hyphen/space tokens only)
  if (/^[a-z0-9_-]+(?: [a-z0-9_-]+)+$/.test(val)) return false;
  return true;
}

function decodeJsStringBody(raw: string, allowMultiline = false): string | null {
  if (!allowMultiline && (raw.includes('\n') || raw.includes('\r'))) return null;
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i]!;
    if (c !== '\\') {
      out += c;
      continue;
    }
    if (i + 1 >= raw.length) return null;
    const n = raw[++i]!;
    if (n === 'n') out += '\n';
    else if (n === 'r') out += '\r';
    else if (n === 't') out += '\t';
    else if (n === '\\' || n === '`' || n === '$' || n === '"' || n === "'") out += n;
    else if (n === 'x' && i + 2 < raw.length) {
      const hex = raw.slice(i + 1, i + 3);
      if (!/^[0-9a-fA-F]{2}$/.test(hex)) return null;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 2;
    } else if (n === 'u' && raw[i + 1] === '{') {
      const close = raw.indexOf('}', i + 2);
      if (close === -1) return null;
      const hex = raw.slice(i + 2, close);
      if (!/^[0-9a-fA-F]{1,6}$/.test(hex)) return null;
      const cp = parseInt(hex, 16);
      if (cp > 0x10ffff) return null;
      out += String.fromCodePoint(cp);
      i = close;
    } else if (n === 'u' && i + 4 < raw.length) {
      const hex = raw.slice(i + 1, i + 5);
      if (!/^[0-9a-fA-F]{4}$/.test(hex)) return null;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 4;
    } else {
      return null;
    }
  }
  return out;
}

function skipJsComment(code: string, i: number): number {
  const ch = code[i];
  if (ch === '/' && code[i + 1] === '/') {
    const nl = code.indexOf('\n', i + 2);
    return nl === -1 ? code.length : nl + 1;
  }
  if (ch === '/' && code[i + 1] === '*') {
    const end = code.indexOf('*/', i + 2);
    return end === -1 ? code.length : end + 2;
  }
  return -1;
}

function scanTemplateLiteralEnd(code: string, start: number): {
  readonly end: number;
  readonly quasis: readonly { readonly start: number; readonly end: number }[];
} {
  const quasis: { start: number; end: number }[] = [];
  let j = start + 1;
  let qStart = j;
  const len = code.length;
  while (j < len) {
    const c = code[j]!;
    if (c === '\\') {
      j += 2;
      continue;
    }
    if (c === '$' && code[j + 1] === '{') {
      quasis.push({ start: qStart, end: j });
      j += 2;
      let depth = 1;
      while (j < len && depth > 0) {
        const sc = skipJsComment(code, j);
        if (sc !== -1) {
          j = sc;
          continue;
        }
        const ec = code[j]!;
        if (ec === "'" || ec === '"') {
          j++;
          while (j < len) {
            if (code[j] === '\\') {
              j += 2;
              continue;
            }
            if (code[j] === ec) {
              j++;
              break;
            }
            j++;
          }
          continue;
        }
        if (ec === '`') {
          j = scanTemplateLiteralEnd(code, j).end;
          continue;
        }
        if (ec === '{') depth++;
        else if (ec === '}') depth--;
        j++;
      }
      qStart = j;
      continue;
    }
    if (c === '`') {
      quasis.push({ start: qStart, end: j });
      return { end: j + 1, quasis };
    }
    j++;
  }
  return { end: len, quasis };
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
  shortMap?: ReadonlyMap<string, number>,
  collectShort?: Set<string>,
): { readonly code: string; readonly count: number; readonly shortCount: number } {
  const parts: string[] = [];
  let cursor = 0;
  let count = 0;
  let shortCount = 0;
  const braceIsFnStack: boolean[] = [];
  let fnDepth = 0;

  let i = 0;
  const len = code.length;
  while (i < len) {
    const skipped = skipJsComment(code, i);
    if (skipped !== -1) {
      i = skipped;
      continue;
    }
    const ch = code[i]!;
    if (ch === '`') {
      const prevCh = prevNonSpaceChar(code, i);
      const prevWord = readPrevWord(code, i);
      const isKeyword =
        prevWord === 'return' ||
        prevWord === 'throw' ||
        prevWord === 'case' ||
        prevWord === 'await' ||
        prevWord === 'yield' ||
        prevWord === 'typeof' ||
        prevWord === 'void' ||
        prevWord === 'in' ||
        prevWord === 'of';
      const isTagged = !isKeyword && /[A-Za-z0-9_$)\]]/.test(prevCh);
      const { end: tplEnd, quasis } = scanTemplateLiteralEnd(code, i);
      if (!isTagged && fnDepth > 0 && prevWord !== 'case') {
        if (quasis.length === 1) {
          const q = quasis[0]!;
          const rawQ = code.slice(q.start, q.end);
          const decoded = decodeJsStringBody(rawQ, true);
          if (decoded !== null && isEligibleCopyString(decoded, mode)) {
            if (collect !== undefined) collect.add(decoded);
            const idx = copyMap.get(decoded);
            if (idx !== undefined) {
              parts.push(code.slice(cursor, i), `__sjT(${String(idx)})`);
              cursor = tplEnd;
              count++;
            }
          }
        } else {
          for (const q of quasis) {
            const rawQ = code.slice(q.start, q.end);
            const decoded = decodeJsStringBody(rawQ, true);
            if (decoded !== null && isEligibleCopyString(decoded, mode)) {
              if (collect !== undefined) collect.add(decoded);
              const idx = copyMap.get(decoded);
              if (idx !== undefined) {
                parts.push(code.slice(cursor, q.start), `\${__sjT(${String(idx)})}`);
                cursor = q.end;
                count++;
              }
            } else if (
              decoded !== null &&
              (shortMap !== undefined || collectShort !== undefined) &&
              isEligibleShortCopyString(decoded)
            ) {
              if (collectShort !== undefined) collectShort.add(decoded);
              const sIdx = shortMap?.get(decoded);
              if (sIdx !== undefined) {
                parts.push(code.slice(cursor, q.start), `\${__sjS(${String(sIdx)})}`);
                cursor = q.end;
                shortCount++;
              }
            }
          }
        }
      }
      i = tplEnd;
      continue;
    }
    if (ch === '{') {
      const prevCh = prevNonSpaceChar(code, i);
      let isParenFn = false;
      if (prevCh === ')' && fnDepth === 0) {
        // Walk back to matching `(` to distinguish function/method `foo(...) {` from top-level `if/for/while/switch/catch (...) {`
        let p = i - 1;
        while (p >= 0 && /\s/.test(code[p]!)) p--;
        let pd = 0;
        while (p >= 0) {
          const pc = code[p]!;
          if (pc === ')') pd++;
          else if (pc === '(') {
            pd--;
            if (pd === 0) break;
          }
          p--;
        }
        const kw = p > 0 ? readPrevWord(code, p) : '';
        isParenFn = kw !== 'if' && kw !== 'for' && kw !== 'while' && kw !== 'switch' && kw !== 'catch';
      }
      const isFnOpen =
        isParenFn ||
        (prevCh === '>' && code.slice(Math.max(0, i - 4), i).includes('=>'));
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
        const prevCh = prevNonSpaceChar(code, i);
        const prevWord = readPrevWord(code, i);
        const nextCh = nextNonSpaceChar(code, j);
        const isObjectKey = nextCh === ':' && (prevCh === '{' || prevCh === ',');
        const canReplacePos =
          prevWord !== 'case' &&
          prevWord !== 'from' &&
          prevWord !== 'import' &&
          prevWord !== 'export' &&
          !isObjectKey;

        if (canReplacePos) {
          let isTarget = false;
          if (mode === 'app') {
            isTarget = fnDepth > 0;
          } else if (fnDepth > 0) {
            isTarget = j - i - 2 >= 6;
          }

          if (isTarget) {
            const decoded = decodeJsStringBody(rawLit.slice(1, -1));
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
            } else if (
              decoded !== null &&
              (shortMap !== undefined || collectShort !== undefined) &&
              isEligibleShortCopyString(decoded)
            ) {
              if (collectShort !== undefined) {
                collectShort.add(decoded);
              }
              const sIdx = shortMap?.get(decoded);
              if (sIdx !== undefined) {
                parts.push(code.slice(cursor, i), `__sjS(${String(sIdx)})`);
                cursor = j;
                shortCount++;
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

  if (count === 0 && shortCount === 0) {
    return { code, count: 0, shortCount: 0 };
  }
  parts.push(code.slice(cursor));
  return { code: parts.join(''), count, shortCount };
}

let cachedCopyMap: Map<string, number> | null = null;
let cachedShortCopyMap: Map<string, number> | null = null;

function getCopyTableMap(): Map<string, number> {
  if (cachedCopyMap !== null) return cachedCopyMap;
  const pack = JSON.parse(readFileSync(SHOP_CATALOGS_JSON_PATH, 'utf8')) as {
    readonly copyTable?: readonly string[];
    readonly shortCopyTable?: readonly string[];
  };
  const map = new Map<string, number>();
  if (Array.isArray(pack.copyTable)) {
    for (let i = 0; i < pack.copyTable.length; i += 1) {
      map.set(pack.copyTable[i]!, i);
    }
  }
  const sMap = new Map<string, number>();
  if (Array.isArray(pack.shortCopyTable)) {
    for (let i = 0; i < pack.shortCopyTable.length; i += 1) {
      sMap.set(pack.shortCopyTable[i]!, i);
    }
  }
  cachedCopyMap = map;
  cachedShortCopyMap = sMap;
  return map;
}

function getShortCopyTableMap(): Map<string, number> {
  if (cachedShortCopyMap === null) getCopyTableMap();
  return cachedShortCopyMap!;
}

let cachedShaderChunkKeys: ReadonlySet<string> | null = null;

function getShaderChunkKeys(): ReadonlySet<string> {
  if (cachedShaderChunkKeys !== null) return cachedShaderChunkKeys;
  const pack = JSON.parse(readFileSync(SHOP_CATALOGS_JSON_PATH, 'utf8')) as {
    readonly shaderChunks?: Readonly<Record<string, string>>;
  };
  cachedShaderChunkKeys = new Set(
    pack.shaderChunks !== undefined && typeof pack.shaderChunks === 'object'
      ? Object.keys(pack.shaderChunks)
      : [],
  );
  return cachedShaderChunkKeys;
}

/**
 * Externalize minified Three.js GLSL `ShaderChunk` text strings to `shop-catalogs-v1.json::shaderChunks`
 * so `0 B` of static GLSL shader text ships in `dist/assets/index-*.js` while preserving 100% identical
 * WebGL2 shaders and leaving `three-browser-vite-plugin.ts` (`{ trackRenderInfo?: boolean }`) untouched.
 */
export function externalizeThreeShaderChunks(code: string): string {
  const scStart = code.indexOf('const ShaderChunk = {');
  if (scStart === -1) return code;
  const scEnd = code.indexOf('};', scStart);
  if (scEnd === -1) return code;
  const scBlock = code.slice(scStart, scEnd + 2);
  // Only externalize the main-thread `threeBrowserVitePlugin`-pruned ShaderChunk table.
  if (scBlock.includes('alphahash_fragment')) return code;
  const keys = getShaderChunkKeys();
  for (const ln of scBlock.split('\n')) {
    const m = /^\t([a-zA-Z0-9_]+):\s*[a-zA-Z0-9_$]+,?\s*$/.exec(ln);
    if (m !== null && !keys.has(m[1]!)) {
      throw new Error(`Missing ShaderChunk "${m[1]!}" in shop-catalogs-v1.json::shaderChunks`);
    }
  }
  const hydratedChunkDecl =
    `const ShaderChunk = {};\n` +
    `(globalThis[Symbol.for(${JSON.stringify(KNOWLEDGE_HYDRATOR_SYMBOL_KEY)})]??={}).shaderChunks=(d)=>{Object.assign(ShaderChunk,d);};`;
  let next = `${code.slice(0, scStart)}${hydratedChunkDecl}${code.slice(scEnd + 2)}`;
  next = next.replace(
    /\b(vertexShader|fragmentShader):\s*ShaderChunk\.([a-zA-Z0-9_]+)/g,
    'get $1(){return ShaderChunk.$2;}',
  );
  return next;
}

export function externalizeCamDialectDescriptors(code: string): string {
  const m = /(export\s+)?const DIALECT_DESCRIPTORS\s*=/.exec(code);
  if (!m) return code;
  const start = m.index;
  const openParen = code.indexOf('(', start + m[0].length);
  if (openParen === -1) return code;
  let depth = 0;
  let end = -1;
  for (let i = openParen; i < code.length; i++) {
    const ch = code[i];
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) {
        end = code[i + 1] === ';' ? i + 2 : i + 1;
        break;
      }
    }
  }
  if (end <= start) return code;
  const prefix = m[1] ?? '';
  const hydrated =
    `${prefix}const DIALECT_DESCRIPTORS = {};\n` +
    `(globalThis[Symbol.for(${JSON.stringify(KNOWLEDGE_HYDRATOR_SYMBOL_KEY)})]??={}).camDialects=(d)=>{Object.assign(DIALECT_DESCRIPTORS,d);};`;
  return `${code.slice(0, start)}${hydrated}${code.slice(end)}`;
}

export function externalizeCamPostFactory(code: string): string {
  return code.replace(
    /const\s+d\s*=\s*DIALECT_DESCRIPTORS\[dialect\];\s*return\s+Object\.freeze\(\{\s*dialect:\s*d\.dialect,\s*displayName:\s*d\.displayName,\s*defaultExtension:\s*d\.defaultExtension,\s*supportedAxisTiers:\s*d\.supportedAxisTiers,/,
    `return Object.freeze({\n    dialect,\n    get displayName() { return DIALECT_DESCRIPTORS[dialect].displayName; },\n    get defaultExtension() { return DIALECT_DESCRIPTORS[dialect].defaultExtension; },\n    get supportedAxisTiers() { return DIALECT_DESCRIPTORS[dialect].supportedAxisTiers; },`,
  );
}

/**
 * Externalize declarative UI preset tables in `packages/app/src/ui/m34c-drafts.ts`
 * (`UI_MOLD_COMP_QUICK_PRESETS`, `UI_ISO_METRIC_THREAD_PRESETS`, `UI_CASTING_DRAFT_PRESETS`)
 * strictly at Vite build time (`W14-S1`) into `shop-catalogs-v1.json::uiDraftPresets` so
 * Node/Vitest imports remain synchronously populated while `0 B` ships in `dist/assets/index-*.js`.
 */
export function externalizeUiDraftPresets(code: string): string {
  const names = [
    ['UI_MOLD_COMP_QUICK_PRESETS', 'moldCompQuickPresets'],
    ['UI_ISO_METRIC_THREAD_PRESETS', 'isoMetricThreadPresets'],
    ['UI_CASTING_DRAFT_PRESETS', 'castingDraftPresets'],
  ] as const;
  let next = code;
  let replaced = 0;
  for (const [varName] of names) {
    const re = new RegExp(`(export\\s+)?const\\s+${varName}\\s*=\\s*\\[[\\s\\S]*?\\];`);
    const m = re.exec(next);
    if (m !== null) {
      next = `${next.slice(0, m.index)}${m[1] ?? ''}const ${varName} = [];${next.slice(m.index + m[0].length)}`;
      replaced += 1;
    }
  }
  if (replaced === 0) return code;
  const hydrator =
    `\n(globalThis[Symbol.for(${JSON.stringify(KNOWLEDGE_HYDRATOR_SYMBOL_KEY)})]??={}).uiDraftPresets=(d)=>{` +
    names
      .map(([v, k]) => `if(d.${k})${v}.splice(0,${v}.length,...d.${k});`)
      .join('') +
    `};\n`;
  return next + hydrator;
}

/**
 * Vite build-only plugin pair (ADR 022 `W12-R5a` / ADR 025 `W13-R1..R2`):
 *  1. `load` (`enforce: 'pre'`): swaps pure declarative `*-catalog-data.ts` leaves with tiny
 *     runtime hydration stores so `0 B` of static reference catalogs enter `dist/assets/*.js`.
 *  2. `transform` (post-TS): swaps committed static copy literals & template quasis from
 *     `/knowledge/shop-catalogs-v1.json` (`copyTable`) into compact `globalThis.__sjT(i)` lookups,
 *     and externalizes minified GLSL `ShaderChunk` strings to `shop-catalogs-v1.json::shaderChunks`.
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
          return 'export const __sjT=(i)=>globalThis.__sjT(i);export const __sjS=(i)=>globalThis.__sjS(i);';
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
        if (clean.endsWith('/three/build/three.module.js')) {
          const next = externalizeThreeShaderChunks(code);
          return next === code ? null : { code: next, map: null };
        }
        if (clean.endsWith('/packages/cam/src/posts/dialects.ts')) {
          const next = externalizeCamDialectDescriptors(code);
          return next === code ? null : { code: next, map: null };
        }
        if (clean.endsWith('/packages/cam/src/posts/index.ts')) {
          const next = externalizeCamPostFactory(code);
          return next === code ? null : { code: next, map: null };
        }
        let workingCode = code;
        if (clean.endsWith('/packages/app/src/ui/m34c-drafts.ts')) {
          workingCode = externalizeUiDraftPresets(workingCode);
        }
        const mode = APP_COPY_TARGET_RE.test(clean)
          ? 'app'
          : HEADLESS_ERROR_TARGET_RE.test(clean)
            ? 'headless-errors'
            : null;
        if (mode === null) return workingCode === code ? null : { code: workingCode, map: null };
        const copyMap = getCopyTableMap();
        const shortMap = getShortCopyTableMap();
        if (copyMap.size === 0 && shortMap.size === 0) {
          return workingCode === code ? null : { code: workingCode, map: null };
        }
        const { code: nextCode, count, shortCount } = rewriteStaticCopyStrings(
          workingCode,
          mode,
          copyMap,
          undefined,
          shortMap,
        );
        if (count === 0 && shortCount === 0) {
          return workingCode === code ? null : { code: workingCode, map: null };
        }
        const imports = [
          ...(count > 0 ? ['__sjT'] : []),
          ...(shortCount > 0 ? ['__sjS'] : []),
        ].join(',');
        return {
          code: `import{${imports}}from${JSON.stringify(VIRTUAL_COPY_HELPER_ID)};\n${nextCode}`,
          map: null,
        };
      },
    },
  ];
}
