import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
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
  next = next.replace(
    /\[\s*'00',\s*'01',\s*'02'[\s\S]*?'ff'\s*\]/,
    'Array.from({length:256},(_,i)=>i.toString(16).padStart(2,"0"))',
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
 * Wave 15 Stage 0 (`W15-R1`) provably JSON-safe declarative static table descriptors.
 * Externalized strictly at Vite build time (`apply: 'build'`), keeping Node/Vitest exports
 * synchronously populated and all `95` StrykerJS modules untouched.
 *
 * Explicitly EXCLUDES `LACING_PATTERN_PHYSICS` (arrow functions) and `NIHS_20_02_CLASSICAL_REFERENCE`
 * (`resolveFactors` method + import-time indexing).
 */
export interface StaticTableExternalizationSpec {
  readonly suffix: string;
  readonly sectionKey: string;
  readonly varName: string;
  readonly kind: 'object' | 'array' | 'set' | 'string';
  readonly extraEmptyArrays?: readonly string[] | undefined;
  readonly postHydrateCode?: string | undefined;
}

export const W15_STATIC_TABLE_SPECS: readonly StaticTableExternalizationSpec[] = [
  {
    suffix: '/packages/kernel/src/machinery/fasteners.ts',
    sectionKey: 'isoFastenerEnvelopes',
    varName: 'ISO_FASTENER_ENVELOPES',
    kind: 'object',
  },
  {
    suffix: '/packages/kernel/src/machinery/bearings.ts',
    sectionKey: 'isoDeepGrooveBearings',
    varName: 'ISO_DEEP_GROOVE_BEARINGS',
    kind: 'object',
  },
  {
    suffix: '/packages/leather/src/stitch-line.ts',
    sectionKey: 'machineSpiPresets',
    varName: 'MACHINE_SPI_PRESETS',
    kind: 'object',
  },
  {
    suffix: '/packages/leather/src/unroll/unroll-schema.ts',
    sectionKey: 'squishElasticityPresets',
    varName: 'SQUISH_ELASTICITY_PRESETS',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/2d/dxf-exporter.ts',
    sectionKey: 'dxfLayerSpecs',
    varName: 'DXF_LAYER_SPECS',
    kind: 'object',
  },
  {
    suffix: '/packages/kernel/src/features/hole-thread-builder.ts',
    sectionKey: 'isoMetricThreads',
    varName: 'ISO_METRIC_THREADS',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/horology-parts/watch-case-builder.ts',
    sectionKey: 'caseFinishPalette',
    varName: 'CASE_FINISH_PALETTE',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/cam-panel.ts',
    sectionKey: 'camDialectOptions',
    varName: 'CAM_DIALECT_OPTIONS',
    kind: 'array',
    extraEmptyArrays: ['CAM_TOOL_OPTIONS', 'CAM_MATERIAL_OPTIONS', 'CAM_STRATEGY_OPTIONS', 'CAM_WCS_OPTIONS'],
  },
  {
    suffix: '/packages/interchange/src/2d/hpgl-exporter.ts',
    sectionKey: 'defaultHpglToolSlots',
    varName: 'DEFAULT_HPGL_TOOL_SLOTS',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/shop-readiness.ts',
    sectionKey: 'uiShopReadiness',
    varName: 'UI_CASTING_SHRINK_PRESETS',
    kind: 'array',
    extraEmptyArrays: ['UI_SCALE_QUICK_PRESETS'],
    postHydrateCode:
      'UI_SCALE_QUICK_PRESETS.splice(0,UI_SCALE_QUICK_PRESETS.length,UI_CASTING_SHRINK_PRESETS[0],UI_CASTING_SHRINK_PRESETS[1],UI_CASTING_SHRINK_PRESETS[5],UI_CASTING_SHRINK_PRESETS[7]);',
  },
  {
    suffix: '/packages/app/src/ui/shop-readiness.ts',
    sectionKey: 'uiResinChordPresets',
    varName: 'UI_RESIN_CHORD_PRESETS',
    kind: 'array',
  },
  {
    suffix: '/packages/app/src/ui/ribbon.ts',
    sectionKey: 'uiRibbonButtons',
    varName: 'RIBBON_BUTTON_SPECS',
    kind: 'array',
  },
  // Wave 18 Stage 0 (W18-R4) verified JSON-safe, zero-module-init-dereference static tables
  {
    suffix: '/packages/cam/src/kinematics/multiaxis-kinematics.ts',
    sectionKey: 'default5AxisKinematics',
    varName: 'DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/2d/technical-drawing-schema.ts',
    sectionKey: 'drawingSheetPortraitMm',
    varName: 'DRAWING_SHEET_PORTRAIT_MM',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/2d/technical-drawing-schema.ts',
    sectionKey: 'iso5455Scales',
    varName: 'ISO_5455_SCALES',
    kind: 'array',
  },
  {
    suffix: '/packages/interchange/src/2d/clicker-die.ts',
    sectionKey: 'defaultClickerPresses',
    varName: 'DEFAULT_CLICKER_PRESSES',
    kind: 'array',
  },
  {
    suffix: '/packages/cam/src/ir/cam-ir.ts',
    sectionKey: 'defaultWcsG54',
    varName: 'DEFAULT_WCS_G54',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/2d/svg-exporter.ts',
    sectionKey: 'lightburnPalette',
    varName: 'LIGHTBURN_PALETTE',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/2d/svg-exporter.ts',
    sectionKey: 'trotecEpilogPalette',
    varName: 'TROTEC_EPILOG_PALETTE',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/iso-286.ts',
    sectionKey: 'iso286MainSteps',
    varName: 'ISO_286_MAIN_STEPS',
    kind: 'array',
  },
  {
    suffix: '/packages/kernel/src/features/draft-builder.ts',
    sectionKey: 'castingDraftPresetsRad',
    varName: 'CASTING_DRAFT_PRESETS_RAD',
    kind: 'object',
  },
  {
    suffix: '/packages/leather/src/stitching/catalog.ts',
    sectionKey: 'usThreadTable',
    varName: 'US_THREAD_TABLE',
    kind: 'array',
  },
  {
    suffix: '/packages/leather/src/stitching/catalog.ts',
    sectionKey: 'frenchCableTable',
    varName: 'FRENCH_CABLE_TABLE',
    kind: 'array',
  },
  {
    suffix: '/packages/leather/src/stitching/catalog.ts',
    sectionKey: 'japaneseBanteTable',
    varName: 'JAPANESE_BANTE_TABLE',
    kind: 'array',
  },
  {
    suffix: '/packages/leather/src/dfm/leather-dfm.ts',
    sectionKey: 'allLeatherDfmRules',
    varName: 'ALL_LEATHER_DFM_RULES',
    kind: 'array',
  },
  {
    suffix: '/packages/kernel/src/adapter/occt-wasm-kernel.ts',
    sectionKey: 'occtHlrCategories',
    varName: 'HLR_CATEGORIES',
    kind: 'array',
  },
  {
    suffix: '/packages/app/src/ui/leather-dfm-panel.ts',
    sectionKey: 'defaultLeatherDfmParams',
    varName: 'DEFAULT_LEATHER_DFM_PARAMS',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/view-cube.ts',
    sectionKey: 'viewCubeFaces',
    varName: 'CUBE_FACES',
    kind: 'array',
  },
  {
    suffix: '/packages/app/src/ui/view-cube.ts',
    sectionKey: 'viewCubeQuickViews',
    varName: 'QUICK_VIEWS',
    kind: 'array',
  },
  {
    suffix: '/packages/app/src/ui/ribbon.ts',
    sectionKey: 'uiRibbonTabs',
    varName: 'RIBBON_TAB_SPECS',
    kind: 'array',
  },
  {
    suffix: '/packages/app/src/ui/property-manager.ts',
    sectionKey: 'pmKindLabels',
    varName: 'KIND_LABELS',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/feature-tree.ts',
    sectionKey: 'originPlaneSpecs',
    varName: 'ORIGIN_PLANES',
    kind: 'array',
  },
  {
    suffix: '/packages/app/src/ui/state.ts',
    sectionKey: 'uiRibbonTabIds',
    varName: 'RIBBON_TABS',
    kind: 'array',
  },
  {
    suffix: '/packages/app/src/sketch/sketch-overlay.ts',
    sectionKey: 'sketchConstraintGlyphs',
    varName: 'CONSTRAINT_GLYPH_MAP',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/sketch/sketch-overlay.ts',
    sectionKey: 'sketchDofStrokeColors',
    varName: 'DOF_STROKE_COLOR',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/sketch/sketch-overlay.ts',
    sectionKey: 'sketchConstraintStateColors',
    varName: 'CONSTRAINT_STATE_COLOR',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/viewport/viewport.ts',
    sectionKey: 'viewportSketchFrustums',
    varName: 'SKETCH_FRUSTUM_BY_PROFILE',
    kind: 'object',
  },
  // W19-R4 Wave 18 turning & Wave 19 GD&T static tables
  {
    suffix: '/packages/cam/src/turning/turning-schema.ts',
    sectionKey: 'turningToolPresets',
    varName: 'TURNING_TOOL_PRESETS',
    kind: 'array',
  },
  {
    suffix: '/packages/cam/src/turning/turning-post.ts',
    sectionKey: 'turningDialectDescriptors',
    varName: 'TURNING_DIALECT_DESCRIPTORS',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/2d/technical-drawing-gdt.ts',
    sectionKey: 'gdtCharacteristicIds',
    varName: 'GDT_CHARACTERISTIC_IDS',
    kind: 'array',
  },
  // W20-R4 Wave 20 Stage 0A remaining turning static table (40 -> 41)
  {
    suffix: '/packages/cam/src/turning/turning-schema.ts',
    sectionKey: 'turningMachinePresets',
    varName: 'TURNING_MACHINE_PRESETS',
    kind: 'object',
  },
  // W22-R3 Wave 22 Stage 0A Wave 20/21 mill-turn & AP242 PMI static tables (41 -> 46)
  {
    suffix: '/packages/cam/src/turning/millturn-schema.ts',
    sectionKey: 'millturnMachinePresets',
    varName: 'MILLTURN_MACHINE_PRESETS',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/turning/millturn-schema.ts',
    sectionKey: 'liveToolPresets',
    varName: 'LIVE_TOOL_PRESETS',
    kind: 'array',
  },
  {
    suffix: '/packages/interchange/src/3d/step-ap242-pmi.ts',
    sectionKey: 'gdtToXcafToleranceKind',
    varName: 'GDT_TO_XCAF_TOLERANCE_KIND',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/3d/step-ap242-pmi.ts',
    sectionKey: 'xcafToGdtCharacteristic',
    varName: 'XCAF_TO_GDT_CHARACTERISTIC',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/3d/step-ap242-pmi.ts',
    sectionKey: 'stepAp242ToleranceEntityKeywords',
    varName: 'STEP_AP242_TOLERANCE_ENTITY_KEYWORDS',
    kind: 'object',
    extraEmptyArrays: ['ALL_TOLERANCE_KEYWORDS'],
    postHydrateCode:
      'ALL_TOLERANCE_KEYWORDS.splice(0,ALL_TOLERANCE_KEYWORDS.length,...Object.values(STEP_AP242_TOLERANCE_ENTITY_KEYWORDS));',
  },
  // W23-R3 Wave 23 automatic >490KB standby trim valve (4 verified zero-init-deref worker tables, 46 -> 50)
  {
    suffix: '/packages/cam/src/turning/millturn-post.ts',
    sectionKey: 'millturnDialectDescriptors',
    varName: 'MILLTURN_DIALECT_DESCRIPTORS',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/turning/millturn-backplot.ts',
    sectionKey: 'bpDialectCodes',
    varName: 'BP_DIALECT_CODES',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/3d/pmi-3d-annotations.ts',
    sectionKey: 'pmi3dCharacteristicGlyphs',
    varName: 'PMI_3D_CHARACTERISTIC_GLYPHS',
    kind: 'object',
  },
  {
    suffix: '/packages/leather/src/patterns/pattern-schema.ts',
    sectionKey: 'defaultLeatherLayerMapping',
    varName: 'DEFAULT_LEATHER_LAYER_MAPPING',
    kind: 'object',
  },
  // W24-R3 Wave 24 Stage 0A verified zero-init-deref bundled static tables (50 -> 58)
  {
    suffix: '/packages/app/src/ui/m34c-drafts.ts',
    sectionKey: 'axisPresetVecs',
    varName: 'AXIS_PRESET_VECS',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/studio-drawer.ts',
    sectionKey: 'specialtyDefaults',
    varName: 'SPECIALTY_DEFAULTS',
    kind: 'object',
  },
  {
    suffix: '/packages/kernel/src/document/document-session.ts',
    sectionKey: 'emptyBrepEvolution',
    varName: 'EMPTY_BREP_EVOLUTION',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/ribbon.ts',
    sectionKey: 'autosaveLabels',
    varName: 'AUTOSAVE_LABELS',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/turning/turning-backplot.ts',
    sectionKey: 'bpQuadrantShift',
    varName: 'BP_QUADRANT_SHIFT',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/turning/turning-2axis.ts',
    sectionKey: 'quadrantTipShift',
    varName: 'QUADRANT_TIP_SHIFT',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/2d/export-2d-ir.ts',
    sectionKey: 'layerCutPriority',
    varName: 'LAYER_CUT_PRIORITY',
    kind: 'object',
  },
  {
    suffix: '/packages/interchange/src/2d/hlr-projection.ts',
    sectionKey: 'categoryPrecedence',
    varName: 'CATEGORY_PRECEDENCE',
    kind: 'object',
  },
  // W25-R1 Wave 25 Stage 0A verified zero-init-deref bundled static tables (58 -> 67)
  {
    suffix: '/packages/cam/src/workholding/multi-setup-workholding.ts',
    sectionKey: 'workholdingMachineEnvelopes',
    varName: 'WORKHOLDING_MACHINE_ENVELOPES',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/workholding/multi-setup-workholding.ts',
    sectionKey: 'kurtD688ViseDefaultsMm',
    varName: 'KURT_D688_VISE_DEFAULTS_MM',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/workholding/multi-setup-workholding.ts',
    sectionKey: 'workholdingWcsOrder',
    varName: 'WCS_ORDER',
    kind: 'array',
  },
  {
    suffix: '/packages/cam/src/workholding/probing-and-pickup.ts',
    sectionKey: 'probingWcsToIndex',
    varName: 'WCS_TO_INDEX',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/sketch-advanced-popover.ts',
    sectionKey: 'sketchPointerTools',
    varName: 'POINTER_TOOLS',
    kind: 'array',
  },
  {
    suffix: '/packages/leather/src/stitching/catalog.ts',
    sectionKey: 'metallicLaceClasses',
    varName: 'METALLIC_LACE_CLASSES',
    kind: 'set',
  },
  {
    suffix: '/packages/leather/src/stitching/stitch-lace-dfm.ts',
    sectionKey: 'slitOrDiamondStyles',
    varName: 'SLIT_OR_DIAMOND_STYLES',
    kind: 'set',
  },
  {
    suffix: '/packages/interchange/src/3d/threemf-exporter.ts',
    sectionKey: 'threemfContentTypesXml',
    varName: 'CONTENT_TYPES_XML',
    kind: 'string',
  },
  {
    suffix: '/packages/interchange/src/3d/threemf-exporter.ts',
    sectionKey: 'threemfRelsXml',
    varName: 'RELS_XML',
    kind: 'string',
  },
  // W26-R1 Wave 26 Stage 0A verified zero-init-deref Wave 25 horology static tables (67 -> 72)
  {
    suffix: '/packages/horology/src/chronometry/balance-escapement-chronometry.ts',
    sectionKey: 'caliberChronometryPresets',
    varName: 'CALIBER_CHRONOMETRY_PRESETS',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/chronometry/mainspring-barrel.ts',
    sectionKey: 'mainspringAlloyCatalog',
    varName: 'MAINSPRING_ALLOY_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/chronometry/balance-escapement-chronometry.ts',
    sectionKey: 'iso3159Thresholds',
    varName: 'ISO_3159_THRESHOLDS',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/chronometry/balance-escapement-chronometry.ts',
    sectionKey: 'hairspringAlloyCatalog',
    varName: 'HAIRSPRING_ALLOY_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/horology-panel.ts',
    sectionKey: 'chronoPresetUiDefaults',
    varName: 'CHRONO_PRESET_UI_DEFAULTS',
    kind: 'object',
  },
  // W27-R1 Wave 27 Stage 0A verified zero-init-deref Wave 26 leather & file-IO static tables (72 -> 77)
  {
    suffix: '/packages/leather/src/production/contoured-grading-and-lacing.ts',
    sectionKey: 'leatherFastenerCatalog',
    varName: 'LEATHER_FASTENER_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/leather/src/production/hide-yield-and-shop-costing.ts',
    sectionKey: 'hideCutRegionCatalog',
    varName: 'HIDE_CUT_REGION_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/leather/src/production/contoured-grading-and-lacing.ts',
    sectionKey: 'standardChicagoPostLengthsMm',
    varName: 'STANDARD_CHICAGO_POST_LENGTHS_MM',
    kind: 'array',
  },
  {
    suffix: '/packages/leather/src/production/contoured-grading-and-lacing.ts',
    sectionKey: 'standardRivetPostLengthsMm',
    varName: 'STANDARD_RIVET_POST_LENGTHS_MM',
    kind: 'array',
  },
  {
    suffix: '/packages/app/src/persistence/file-io.ts',
    sectionKey: 'sjcadDocumentFilter',
    varName: 'SJCAD_DOCUMENT_FILTER',
    kind: 'object',
  },
  // Wave 28 Stage 0A (`W28-R1a`, 77 -> 83): Wave 27 `@sjcad/assembly/src/mechanisms/` zero-init-deref tables
  {
    suffix: '/packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts',
    sectionKey: 'boltPropertyClassCatalog',
    varName: 'BOLT_PROPERTY_CLASS_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts',
    sectionKey: 'boltLubricationCatalog',
    varName: 'BOLT_LUBRICATION_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts',
    sectionKey: 'clampedMemberMaterialCatalog',
    varName: 'CLAMPED_MEMBER_MATERIAL_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts',
    sectionKey: 'parallelKeyCatalog',
    varName: 'PARALLEL_KEY_CATALOG',
    kind: 'array',
  },
  {
    suffix: '/packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts',
    sectionKey: 'shaftMaterialCatalog',
    varName: 'SHAFT_MATERIAL_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/assembly/src/mechanisms/planar-kinematics.ts',
    sectionKey: 'planarMechanismPresets',
    varName: 'PLANAR_MECHANISM_PRESETS',
    kind: 'object',
  },
  // Wave 29 Stage 0A (`W29-R1a`, 83 -> 89): Wave 28 live zero-init-deref horology tables & UI preset defaults
  {
    suffix: '/packages/horology/src/sealing/case-oring-gland.ts',
    sectionKey: 'elastomerCompoundCatalog',
    varName: 'ELASTOMER_COMPOUND_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/sealing/case-oring-gland.ts',
    sectionKey: 'watchCaseAlloyCatalog',
    varName: 'WATCH_CASE_ALLOY_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/sealing/case-oring-gland.ts',
    sectionKey: 'caseSealingDisclaimer',
    varName: 'CASE_SEALING_NON_CERTIFICATION_DISCLAIMER',
    kind: 'string',
  },
  {
    suffix: '/packages/horology/src/winding/automatic-rotor-and-magic-lever.ts',
    sectionKey: 'rotorAlloyCatalog',
    varName: 'ROTOR_ALLOY_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/winding/automatic-rotor-and-magic-lever.ts',
    sectionKey: 'rotorBearingCatalog',
    varName: 'ROTOR_BEARING_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/horology-panel.ts',
    sectionKey: 'caseRotorPresetUiDefaults',
    varName: 'CASE_ROTOR_PRESET_UI_DEFAULTS',
    kind: 'object',
  },
  // Wave 30 Stage 0A (`W30-R1a`, 89 -> 92): 3 genuinely unexternalized live zero-init-deref domain tables/strings
  {
    suffix: '/packages/kernel/src/parameters/parameter-types.ts',
    sectionKey: 'parameterUnitDefinitions',
    varName: 'PARAMETER_UNIT_DEFINITIONS',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/chronometry/balance-escapement-chronometry.ts',
    sectionKey: 'iso3159Disclaimer',
    varName: 'ISO_3159_NON_ACCREDITATION_DISCLAIMER',
    kind: 'string',
  },
  {
    suffix: '/packages/cam/src/posts/dialects.ts',
    sectionKey: 'or08DefaultOwnerNote',
    varName: 'OR08_DEFAULT_OWNER_NOTE',
    kind: 'string',
  },
  // Wave 31 Stage 0A (`W31-R1a`, 92 -> 96): 4 verified live Wave 30 CAM zero-init-deref tables/strings
  {
    suffix: '/packages/cam/src/highspeed/trochoidal-slot-rctf.ts',
    sectionKey: 'highspeedMachineDynamicsPresets',
    varName: 'HIGHSPEED_MACHINE_DYNAMICS_PRESETS',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/highspeed/trochoidal-slot-rctf.ts',
    sectionKey: 'highspeedMaterialKienzlePresets',
    varName: 'HIGHSPEED_MATERIAL_KIENZLE_PRESETS',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/highspeed/deflection-and-chatter-sld.ts',
    sectionKey: 'endmillSubstrateProperties',
    varName: 'ENDMILL_SUBSTRATE_PROPERTIES',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/highspeed/deflection-and-chatter-sld.ts',
    sectionKey: 'highspeedFrfDisclaimer',
    varName: 'HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER',
    kind: 'string',
  },
  // Wave 32 Stage 0A (`W32-R1a`, 96 -> 98): 2 verified live Wave 31 spring zero-init-deref catalogs
  {
    suffix: '/packages/assembly/src/springs/helical-springs-fatigue-buckling.ts',
    sectionKey: 'springWireMaterialCatalog',
    varName: 'SPRING_WIRE_MATERIAL_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/assembly/src/springs/belleville-disc-springs.ts',
    sectionKey: 'bellevilleMaterialCatalog',
    varName: 'BELLEVILLE_MATERIAL_CATALOG',
    kind: 'object',
  },
  // Wave 33 Stage 0A (`W33-R1a`, 98 -> 99): 1 verified live Wave 32 leather closure zero-init-deref catalog
  {
    suffix: '/packages/leather/src/closures/zipper-channel-and-corners.ts',
    sectionKey: 'zipperGaugeReferenceCatalog',
    varName: 'ZIPPER_GAUGE_REFERENCE_CATALOG',
    kind: 'object',
  },
  // Wave 34 Stage 0A (`W34-R1a`, 99 -> 103): 4 verified live Wave 33 horology complications zero-init-deref tables
  {
    suffix: '/packages/horology/src/complications/chronograph-mechanics.ts',
    sectionKey: 'chronographFrictionCatalog',
    varName: 'CHRONOGRAPH_FRICTION_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/complications/calendar-jumper-quickset.ts',
    sectionKey: 'calendarSpringAlloyCatalog',
    varName: 'CALENDAR_SPRING_ALLOY_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/horology/src/complications/calendar-jumper-quickset.ts',
    sectionKey: 'complicationsWorkbenchPresets',
    varName: 'COMPLICATIONS_WORKBENCH_PRESETS',
    kind: 'object',
  },
  {
    suffix: '/packages/app/src/ui/horology-panel.ts',
    sectionKey: 'complicationsPresetUiDefaults',
    varName: 'COMPLICATIONS_PRESET_UI_DEFAULTS',
    kind: 'object',
  },
  // Wave 35 Stage 0A (`W35-R1a`, 103 -> 107): 4 verified live Wave 34 CAM holemaking zero-init-deref tables
  {
    suffix: '/packages/cam/src/holemaking/thread-milling-kinematics.ts',
    sectionKey: 'threadMillStandardCatalog',
    varName: 'THREAD_MILL_STANDARD_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/holemaking/deep-hole-and-rigid-tap.ts',
    sectionKey: 'holemakingToolMaterialCatalog',
    varName: 'HOLEMAKING_TOOL_MATERIAL_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/holemaking/deep-hole-and-rigid-tap.ts',
    sectionKey: 'holemakingMaterialFactorsCatalog',
    varName: 'HOLEMAKING_MATERIAL_FACTORS_CATALOG',
    kind: 'object',
  },
  {
    suffix: '/packages/cam/src/holemaking/deep-hole-and-rigid-tap.ts',
    sectionKey: 'machineSpindleDecelRevPerS2',
    varName: 'MACHINE_SPINDLE_DECEL_REV_PER_S2',
    kind: 'object',
  },
];

function findConstStatementEnd(code: string, eqPos: number): number {
  let i = eqPos + 1;
  const len = code.length;
  let brace = 0;
  let bracket = 0;
  let paren = 0;
  while (i < len) {
    const sc = skipJsComment(code, i);
    if (sc !== -1) {
      i = sc;
      continue;
    }
    const ch = code[i]!;
    if (ch === "'" || ch === '"') {
      i++;
      while (i < len) {
        if (code[i] === '\\') {
          i += 2;
          continue;
        }
        if (code[i] === ch) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (ch === '`') {
      i = scanTemplateLiteralEnd(code, i).end;
      continue;
    }
    if (ch === '{') brace++;
    else if (ch === '}') brace--;
    else if (ch === '[') bracket++;
    else if (ch === ']') bracket--;
    else if (ch === '(') paren++;
    else if (ch === ')') paren--;
    else if (ch === ';' && brace === 0 && bracket === 0 && paren === 0) {
      return i + 1;
    }
    i++;
  }
  return -1;
}

function replaceConstDecl(
  code: string,
  varName: string,
  emptyLiteral: '{}' | '[]' | 'new Set()' | '""',
  declKind: 'const' | 'let' = 'const',
): { readonly code: string; readonly replaced: boolean } {
  const re = new RegExp(`(export\\s+)?const\\s+${varName}\\s*=`);
  const m = re.exec(code);
  if (m === null) return { code, replaced: false };
  const eqPos = m.index + m[0].length - 1;
  const end = findConstStatementEnd(code, eqPos);
  if (end === -1) return { code, replaced: false };
  const prefix = m[1] ?? '';
  return {
    code: `${code.slice(0, m.index)}${prefix}${declKind} ${varName} = ${emptyLiteral};${code.slice(end)}`,
    replaced: true,
  };
}

/**
 * Externalize any matching `W15_STATIC_TABLE_SPECS` declarative JSON table at Vite build time (`W15-R1`).
 */
export function externalizeStaticTableForId(code: string, id: string): string {
  const clean = id.replaceAll('\\', '/').split('?')[0] ?? '';
  let next = code;
  let hydrators = '';
  for (const spec of W15_STATIC_TABLE_SPECS) {
    if (!clean.endsWith(spec.suffix)) continue;
    const emptyLit =
      spec.kind === 'object'
        ? '{}'
        : spec.kind === 'array'
          ? '[]'
          : spec.kind === 'set'
            ? 'new Set()'
            : '""';
    const primary = replaceConstDecl(next, spec.varName, emptyLit, spec.kind === 'string' ? 'let' : 'const');
    if (!primary.replaced) continue;
    next = primary.code;
    if (spec.extraEmptyArrays !== undefined) {
      for (const extra of spec.extraEmptyArrays) {
        next = replaceConstDecl(next, extra, '[]').code;
      }
    }
    const body =
      spec.kind === 'object'
        ? `Object.assign(${spec.varName},d);`
        : spec.kind === 'array'
          ? `${spec.varName}.splice(0,${spec.varName}.length,...d);`
          : spec.kind === 'set'
            ? `${spec.varName}.clear();for(const x of d)${spec.varName}.add(x);`
            : `${spec.varName}=d;`;
    hydrators +=
      `\n(globalThis[Symbol.for(${JSON.stringify(KNOWLEDGE_HYDRATOR_SYMBOL_KEY)})]??={}).${spec.sectionKey}=(d)=>{${body}${spec.postHydrateCode ?? ''}};\n`;
  }
  return hydrators.length > 0 ? next + hydrators : code;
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

export interface ChunkCopyBlocksData {
  readonly b: readonly (readonly number[])[];
  readonly k: readonly number[];
  readonly o?: readonly unknown[] | undefined;
  readonly s?: readonly (readonly number[])[] | undefined;
  readonly p?: readonly number[] | undefined;
  /**
   * Count of data-only `promotedObjSubs` rows at the head of `s` (`0 .. c-1`);
   * all remaining rows (`c .. s.length-1`) are strictly cursor sub-arrays pre-wrapped as
   * `g => _e(z, g)` factories (`W33-R4e`: `let q = _.c()` & `_.y(q => ...)`).
   */
  readonly c?: number | undefined;
  /**
   * Partition boundaries for `d.o` and `d.s[0..c-1]` (`W33-R4f` / `W34-R4`):
   * - 4-tuple `[oRawEnd, oTmplEnd, sRawEnd, sTmplEnd]` (legacy `W33-R4f` tmpl + obj partitions)
   * - 12-tuple `[oRawEnd, oTmplEnd, sRawEnd, sTmplEnd, oObjEnd, oTernEnd, oQqEnd, sObjEnd, sTernEnd, sQqEnd, sEqEnd, sChainEnd]`
   *   extending pre-wrapped callables to pure-primitive ternary (`c=>c?z[0]:z[1]`), nullish default
   *   (`x=>x??k`), strict equality (`x=>x===k`), multi-segment read chains (`x=>x[k0][k1]...`), and
   *   optional tail reads (`x=>x?.[k]`).
   */
  readonly f?: readonly number[] | undefined;
  /**
   * Optional Stage 0A Wave 35 (`W35-R4b/d`) tail-pool partition
   * `[oEqEnd, oPeEnd, oPqEnd, sOptEnd, sWriteEnd, sMc0End, sPeEnd, sPqEnd, sPwEnd]`
   * separating `prop-eq`, `prop-qq`, `prop-write-lit`, `opt-read`, `prop-write`, `method-call-0`,
   * and `chain-method` while keeping `d.f` backward-compatible at 12 elements.
   */
  readonly g?: readonly number[] | undefined;
  /**
   * Sorted unique flat `__sjA` indices referenced directly by Pass-1 `__sjT(N)` / `__sjS(N)` calls
   * (including conditional/ternary branches before `d.o` folding) not already covered by `b`/`k`/`s`/`p`,
   * enabling lossless Option 2 index-preserving `""` slot-blanking in `splitShopCatalogsByRole()`.
   */
  readonly r?: readonly number[] | undefined;
}

export type ChunkCopyRole = 'worker' | 'main' | 'occt';

const CHUNK_COPY_SKIP = new Set([
  ...JS_TYPEOF_SKIP,
  ...BOOTSTRAP_COPY_SKIP,
  'default',
  'tinyCopyTable',
  'chunkCopyBlocksWorker',
  'chunkCopyBlocksMain',
  'chunkCopyBlocksOcct',
  '__sjA',
  '__sjPackO',
  'utf8',
  'utf-8',
  'ascii',
  'latin1',
  'binary',
  'arraybuffer',
  'application/wasm',
  'wasm',
  'Module',
  'memory',
]);

const BOOTSTRAP_FN_MARKERS = [
  'shop-catalogs',
  'sjcad.knowledge.hydrators',
  'copyTable',
  'shortCopyTable',
  'tinyCopyTable',
  'chunkCopyBlocks',
  '__sjT',
  '__sjS',
  '__sjA',
  '__sjPackO',
  'SOLVE_SKETCH_PREVIEW',
  'Missing #app',
  'WebAssembly.instantiate',
  'instantiateStreaming',
  'locateFile',
] as const;

function isChunkCopyStringEligible(val: string, role: ChunkCopyRole): boolean {
  const minLen = role === 'occt' ? 5 : 4;
  if (val.length < minLen) return false;
  if (CHUNK_COPY_SKIP.has(val)) return false;
  if (/^(?:https?:|data:|blob:|\/|\.\.?\/)/.test(val)) return false;
  if (
    val.includes('[data-') ||
    val.includes('/knowledge/') ||
    val.includes('shop-catalogs') ||
    val.includes('copyTable') ||
    val.includes('.wasm') ||
    val.includes('.json') ||
    val.includes('.css') ||
    val.includes('assets/')
  ) {
    return false;
  }
  return true;
}

function isAstFunctionLike(n: ts.Node): n is ts.FunctionLikeDeclaration {
  return (
    ts.isFunctionDeclaration(n) ||
    ts.isFunctionExpression(n) ||
    ts.isArrowFunction(n) ||
    ts.isMethodDeclaration(n) ||
    ts.isConstructorDeclaration(n) ||
    ts.isGetAccessorDeclaration(n) ||
    ts.isSetAccessorDeclaration(n)
  );
}

const EAGER_CALLBACK_METHODS = new Set([
  'from',
  'map',
  'forEach',
  'filter',
  'reduce',
  'reduceRight',
  'flatMap',
  'some',
  'every',
  'find',
  'findIndex',
  'sort',
]);

// Hot per-triangle / per-edge Three.js raycasting methods in `index-*.js` (`P-11` hover-pick gate):
// keeping direct dot-property accesses avoids computed `_B[...]` bracket overhead inside tight pick loops.
export const HOT_RAYCAST_METHODS = new Set([
  'raycast',
  '_computeIntersections',
  '_checkIntersection',
  'intersectTriangle',
  'intersectBox',
  'intersectSphere',
  'distanceSqToSegment',
  'fromBufferAttribute',
  'getX',
  'getY',
  'getZ',
  'getNormal',
  'setFromCamera',
  'updateMatrixWorld',
  'updateWorldMatrix',
  'applyMatrix4',
  'setHoveredFace',
  'setHoveredEdge',
  'hitTestEdge',
  'setEdges',
  'setFaces',
]);

function isAstIife(n: ts.Node): boolean {
  if (!ts.isFunctionExpression(n) && !ts.isArrowFunction(n)) return false;
  let cur: ts.Node = n;
  while (cur.parent !== undefined && ts.isParenthesizedExpression(cur.parent)) {
    cur = cur.parent;
  }
  return cur.parent !== undefined && ts.isCallExpression(cur.parent) && cur.parent.expression === cur;
}

function isAstEagerTopLevelCallback(n: ts.Node): boolean {
  if (!ts.isFunctionExpression(n) && !ts.isArrowFunction(n)) return false;
  let cur: ts.Node = n;
  while (cur.parent !== undefined && ts.isParenthesizedExpression(cur.parent)) {
    cur = cur.parent;
  }
  const p = cur.parent;
  return (
    p !== undefined &&
    ts.isCallExpression(p) &&
    p.expression !== cur &&
    ts.isPropertyAccessExpression(p.expression) &&
    EAGER_CALLBACK_METHODS.has(p.expression.name.text)
  );
}

function hasBootstrapMarker(fn: ts.FunctionLikeDeclaration, code: string, sf: ts.SourceFile): boolean {
  if (
    fn.parent !== undefined &&
    ts.isPropertyAssignment(fn.parent) &&
    ts.isIdentifier(fn.parent.name) &&
    fn.parent.name.text === 'INIT'
  ) {
    return true;
  }
  const bodyText = code.slice(fn.getStart(sf), fn.getEnd());
  for (const marker of BOOTSTRAP_FN_MARKERS) {
    if (bodyText.includes(marker)) return true;
  }
  return false;
}

function collectAstIdentifiers(node: ts.Node): Set<string> {
  const out = new Set<string>();
  const walk = (n: ts.Node): void => {
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isNonLexicalPropName =
        p !== undefined &&
        ((ts.isPropertyAccessExpression(p) && p.name === n) ||
          (ts.isPropertyAssignment(p) && p.name === n) ||
          (ts.isMethodDeclaration(p) && p.name === n) ||
          (ts.isGetAccessorDeclaration(p) && p.name === n) ||
          (ts.isSetAccessorDeclaration(p) && p.name === n) ||
          (ts.isPropertyDeclaration(p) && p.name === n));
      if (!isNonLexicalPropName) out.add(n.text);
    }
    ts.forEachChild(n, walk);
  };
  walk(node);
  return out;
}

interface ChunkCollectedItem {
  readonly start: number;
  readonly end: number;
  readonly value: string;
  readonly objValue?: unknown;
  readonly objKey?: string | undefined;
  readonly kind:
    | 'expr'
    | 'quasi'
    | 'obj'
    | 'obj-flat'
    | 'arr-flat'
    | 'obj-deep'
    | 'obj-spread'
    | 'tmpl'
    | 'obj-keys'
    | 'obj-keys-spread'
    | 'prop'
    | 'prop-opt'
    | 'prop-read'
    | 'tern-prim'
    | 'qq-prim'
    | 'eq-prim'
    | 'neq-prim'
    | 'chain-read'
    | 'opt-read'
    | 'method-call'
    | 'method-call-0'
    | 'prop-write'
    | 'prop-write-lit'
    | 'prop-eq'
    | 'prop-neq'
    | 'prop-qq'
    | 'chain-method'
    | 'chain-method-0';
  readonly spans?: readonly (readonly [number, number])[] | undefined;
  readonly bindingEvalPos?: number | undefined;
}

interface ChunkPropAccessItem {
  readonly start: number;
  readonly end: number;
  readonly name: string;
  readonly optional: boolean;
}

const PROP_ACCESS_SKIP_ROOTS = new Set([
  'Math',
  'Number',
  'Object',
  'Array',
  'JSON',
  'Symbol',
  'globalThis',
]);

const PROP_ACCESS_MIN_LEN = 5;
const PROP_ACCESS_SKIP_NAMES = new Set(['length']);

function isInAssignmentTarget(node: ts.Node): boolean {
  let cur: ts.Node = node;
  while (cur.parent !== undefined) {
    const p = cur.parent;
    if (
      ts.isParenthesizedExpression(p) ||
      ts.isArrayLiteralExpression(p) ||
      ts.isObjectLiteralExpression(p) ||
      ts.isPropertyAssignment(p) ||
      ts.isShorthandPropertyAssignment(p) ||
      ts.isSpreadElement(p) ||
      ts.isSpreadAssignment(p)
    ) {
      cur = p;
      continue;
    }
    if (
      ts.isBinaryExpression(p) &&
      p.left === cur &&
      p.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      p.operatorToken.kind <= ts.SyntaxKind.LastAssignment
    ) {
      return true;
    }
    if ((ts.isForOfStatement(p) || ts.isForInStatement(p)) && p.initializer === cur) {
      return true;
    }
    if (ts.isObjectBindingPattern(p) || ts.isArrayBindingPattern(p)) {
      return true;
    }
    return false;
  }
  return false;
}

function isPurePrimitiveAst(
  n: ts.Node,
  sjTNames: ReadonlySet<string>,
  sjSNames: ReadonlySet<string>,
  copyTable: readonly string[],
  shortCopyTable: readonly string[],
): boolean {
  if (
    ts.isStringLiteral(n) ||
    ts.isNoSubstitutionTemplateLiteral(n) ||
    ts.isNumericLiteral(n) ||
    n.kind === ts.SyntaxKind.TrueKeyword ||
    n.kind === ts.SyntaxKind.FalseKeyword ||
    n.kind === ts.SyntaxKind.NullKeyword
  ) {
    return true;
  }
  if (
    ts.isPrefixUnaryExpression(n) &&
    (n.operator === ts.SyntaxKind.MinusToken || n.operator === ts.SyntaxKind.ExclamationToken)
  ) {
    return isPurePrimitiveAst(n.operand, sjTNames, sjSNames, copyTable, shortCopyTable);
  }
  if (
    ts.isCallExpression(n) &&
    ts.isIdentifier(n.expression) &&
    n.arguments.length === 1 &&
    ts.isNumericLiteral(n.arguments[0]!)
  ) {
    const nm = n.expression.text;
    const idx = Number(n.arguments[0]!.text);
    return (
      (sjTNames.has(nm) && idx >= 0 && idx < copyTable.length) ||
      (sjSNames.has(nm) && idx >= 0 && idx < shortCopyTable.length)
    );
  }
  return false;
}

function collectPreHydrationNames(
  sf: ts.SourceFile,
  role: ChunkCopyRole,
): { readonly names: Set<string>; readonly methods: Set<string> } {
  if (role === 'occt') return { names: new Set(), methods: new Set() };
  const topDecls = new Map<string, ts.Node>();
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.name !== undefined) {
      topDecls.set(st.name.text, st);
    } else if (ts.isClassDeclaration(st) && st.name !== undefined) {
      topDecls.set(st.name.text, st);
    } else if (ts.isVariableStatement(st)) {
      for (const decl of st.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.initializer !== undefined) {
          topDecls.set(decl.name.text, decl.initializer);
        }
      }
    }
  }

  const called = new Set<string>();
  const calledMethods = new Set<string>();
  const visitedClassMethods = new Set<string>();
  const objMethodsByName = new Map<string, ts.MethodDeclaration[]>();
  const visitedObjMethods = new Set<ts.MethodDeclaration>();
  const queue: string[] = [];
  const enqueue = (name: string): void => {
    if (!called.has(name)) {
      called.add(name);
      queue.push(name);
    }
  };
  const scanClassMethod = (cname: string, m: ts.MethodDeclaration): void => {
    if (m.body === undefined || !ts.isIdentifier(m.name)) return;
    const key = `${cname}.${m.name.text}`;
    if (visitedClassMethods.has(key)) return;
    visitedClassMethods.add(key);
    ts.forEachChild(m.body, scanEagerCalls);
  };
  const scanObjMethod = (m: ts.MethodDeclaration): void => {
    if (m.body === undefined || visitedObjMethods.has(m)) return;
    visitedObjMethods.add(m);
    ts.forEachChild(m.body, scanEagerCalls);
  };
  const enqueueMethod = (mname: string): void => {
    if (calledMethods.has(mname)) return;
    calledMethods.add(mname);
    for (const cname of called) {
      const decl = topDecls.get(cname);
      if (decl !== undefined && ts.isClassDeclaration(decl)) {
        for (const m of decl.members) {
          if (ts.isMethodDeclaration(m) && ts.isIdentifier(m.name) && m.name.text === mname) {
            scanClassMethod(cname, m);
          }
        }
      }
    }
    for (const om of objMethodsByName.get(mname) ?? []) {
      scanObjMethod(om);
    }
  };

  const scanEagerCalls = (node: ts.Node): void => {
    if (
      ts.isMethodDeclaration(node) &&
      ts.isObjectLiteralExpression(node.parent) &&
      ts.isIdentifier(node.name) &&
      node.body !== undefined
    ) {
      let arr = objMethodsByName.get(node.name.text);
      if (arr === undefined) {
        arr = [];
        objMethodsByName.set(node.name.text, arr);
      }
      arr.push(node);
      if (calledMethods.has(node.name.text)) {
        scanObjMethod(node);
      }
      return;
    }
    if (isAstFunctionLike(node) && !isAstIife(node) && !isAstEagerTopLevelCallback(node)) {
      return;
    }
    if ((ts.isCallExpression(node) || ts.isNewExpression(node)) && ts.isIdentifier(node.expression)) {
      enqueue(node.expression.text);
    }
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      if (role === 'main' && ts.isIdentifier(node.expression.expression)) {
        enqueue(node.expression.expression.text);
      }
      if (ts.isIdentifier(node.expression.name)) {
        enqueueMethod(node.expression.name.text);
        if (EAGER_CALLBACK_METHODS.has(node.expression.name.text)) {
          for (const arg of node.arguments) {
            if (ts.isIdentifier(arg)) enqueue(arg.text);
          }
        }
      }
    }
    ts.forEachChild(node, scanEagerCalls);
  };

  for (const st of sf.statements) {
    // In `main` (`index`), top-level `await ensureMainCatalogsHydrated()` is the hydration barrier:
    // everything after that statement executes post-hydration.
    if (
      role === 'main' &&
      ts.isExpressionStatement(st) &&
      ts.isAwaitExpression(st.expression)
    ) {
      break;
    }
    scanEagerCalls(st);
  }

  while (queue.length > 0) {
    const name = queue.shift()!;
    const decl = topDecls.get(name);
    if (decl === undefined) continue;
    if (ts.isClassDeclaration(decl)) {
      if (decl.heritageClauses !== undefined) {
        for (const hc of decl.heritageClauses) {
          for (const t of hc.types) {
            if (ts.isIdentifier(t.expression)) enqueue(t.expression.text);
          }
        }
      }
      for (const m of decl.members) {
        if (ts.isConstructorDeclaration(m) && m.body !== undefined) {
          ts.forEachChild(m.body, scanEagerCalls);
        } else if (ts.isPropertyDeclaration(m) && m.initializer !== undefined) {
          scanEagerCalls(m.initializer);
        } else if (ts.isClassStaticBlockDeclaration(m)) {
          ts.forEachChild(m.body, scanEagerCalls);
        } else if ((ts.isGetAccessorDeclaration(m) || ts.isSetAccessorDeclaration(m)) && m.body !== undefined) {
          ts.forEachChild(m.body, scanEagerCalls);
        } else if (
          ts.isMethodDeclaration(m) &&
          ts.isIdentifier(m.name) &&
          calledMethods.has(m.name.text)
        ) {
          scanClassMethod(name, m);
        }
      }
    } else if (isAstFunctionLike(decl) && decl.body !== undefined) {
      if (ts.isBlock(decl.body)) {
        ts.forEachChild(decl.body, scanEagerCalls);
      } else {
        scanEagerCalls(decl.body);
      }
    } else {
      scanEagerCalls(decl);
    }
  }
  return { names: called, methods: calledMethods };
}

function evalPureJsonAst(
  n: ts.Node,
  sjTNames: ReadonlySet<string>,
  sjSNames: ReadonlySet<string>,
  copyTable: readonly string[],
  shortCopyTable: readonly string[],
): { readonly ok: true; readonly value: unknown } | { readonly ok: false } {
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
    return { ok: true, value: n.text };
  }
  if (ts.isNumericLiteral(n)) {
    return { ok: true, value: Number(n.text) };
  }
  if (n.kind === ts.SyntaxKind.TrueKeyword) return { ok: true, value: true };
  if (n.kind === ts.SyntaxKind.FalseKeyword) return { ok: true, value: false };
  if (n.kind === ts.SyntaxKind.NullKeyword) return { ok: true, value: null };
  if (ts.isPrefixUnaryExpression(n)) {
    const inner = evalPureJsonAst(n.operand, sjTNames, sjSNames, copyTable, shortCopyTable);
    if (!inner.ok) return { ok: false };
    if (n.operator === ts.SyntaxKind.MinusToken && typeof inner.value === 'number') {
      return { ok: true, value: -inner.value };
    }
    if (n.operator === ts.SyntaxKind.ExclamationToken) {
      return { ok: true, value: !inner.value };
    }
    return { ok: false };
  }
  if (
    ts.isCallExpression(n) &&
    ts.isIdentifier(n.expression) &&
    n.arguments.length === 1 &&
    ts.isNumericLiteral(n.arguments[0]!)
  ) {
    const nm = n.expression.text;
    const idx = Number(n.arguments[0]!.text);
    if (sjTNames.has(nm) && idx >= 0 && idx < copyTable.length) {
      return { ok: true, value: copyTable[idx]! };
    }
    if (sjSNames.has(nm) && idx >= 0 && idx < shortCopyTable.length) {
      return { ok: true, value: shortCopyTable[idx]! };
    }
    return { ok: false };
  }
  if (ts.isArrayLiteralExpression(n)) {
    const out: unknown[] = [];
    for (const el of n.elements) {
      const ev = evalPureJsonAst(el, sjTNames, sjSNames, copyTable, shortCopyTable);
      if (!ev.ok) return { ok: false };
      out.push(ev.value);
    }
    return { ok: true, value: out };
  }
  if (ts.isObjectLiteralExpression(n)) {
    const out: Record<string, unknown> = {};
    for (const prop of n.properties) {
      if (!ts.isPropertyAssignment(prop)) return { ok: false };
      let key: string;
      if (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) || ts.isNumericLiteral(prop.name)) {
        key = prop.name.text;
      } else {
        return { ok: false };
      }
      const ev = evalPureJsonAst(prop.initializer, sjTNames, sjSNames, copyTable, shortCopyTable);
      if (!ev.ok) return { ok: false };
      out[key] = ev.value;
    }
    return { ok: true, value: out };
  }
  return { ok: false };
}

interface ChunkStringPack {
  readonly copyTable: readonly string[];
  readonly shortCopyTable: readonly string[];
  readonly tinyCopyTable: readonly string[];
  readonly chunkCopyBlocksWorker?: ChunkCopyBlocksData | undefined;
  readonly chunkCopyBlocksMain?: ChunkCopyBlocksData | undefined;
  readonly chunkCopyBlocksOcct?: ChunkCopyBlocksData | undefined;
}

let cachedChunkPack: ChunkStringPack | null = null;

function getChunkStringPack(): ChunkStringPack {
  if (cachedChunkPack !== null) return cachedChunkPack;
  const raw = JSON.parse(readFileSync(SHOP_CATALOGS_JSON_PATH, 'utf8')) as Partial<ChunkStringPack>;
  cachedChunkPack = {
    copyTable: Array.isArray(raw.copyTable) ? raw.copyTable : [],
    shortCopyTable: Array.isArray(raw.shortCopyTable) ? raw.shortCopyTable : [],
    tinyCopyTable: Array.isArray(raw.tinyCopyTable) ? raw.tinyCopyTable : [],
    chunkCopyBlocksWorker: raw.chunkCopyBlocksWorker,
    chunkCopyBlocksMain: raw.chunkCopyBlocksMain,
    chunkCopyBlocksOcct: raw.chunkCopyBlocksOcct,
  };
  return cachedChunkPack;
}

function scanChunkCopyItems(
  fileName: string,
  code: string,
  role: ChunkCopyRole,
  copyTable: readonly string[],
  shortCopyTable: readonly string[],
): {
  readonly sf: ts.SourceFile;
  readonly fnGroups: ReadonlyMap<ts.Block, readonly ChunkCollectedItem[]>;
  readonly orphans: readonly ChunkCollectedItem[];
  readonly propAccesses: readonly ChunkPropAccessItem[];
  readonly preHydrationNames: ReadonlySet<string>;
  readonly sjTNames: ReadonlySet<string>;
  readonly sjSNames: ReadonlySet<string>;
} {
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const { names: preHydrationNames, methods: preHydrationMethods } = collectPreHydrationNames(sf, role);
  const sjTNames = new Set<string>();
  const sjSNames = new Set<string>();
  const safeObjFns = new Set<string>();
  const findHelpers = (n: ts.Node): void => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer !== undefined) {
      const txt = code.slice(n.initializer.getStart(sf), n.initializer.getEnd());
      if (txt.includes('globalThis.__sjT(')) sjTNames.add(n.name.text);
      if (txt.includes('globalThis.__sjS(')) sjSNames.add(n.name.text);
    }
    if (role !== 'occt' && ts.isFunctionDeclaration(n) && n.name !== undefined && n.body !== undefined) {
      const txt = code.slice(n.getStart(sf), n.getEnd());
      if (
        txt.includes('document.createElement(') ||
        (txt.includes('aria-label') && txt.includes('type:"number"')) ||
        (txt.includes('aria-label') && txt.includes('type:"text"')) ||
        txt.includes('catalogKey') ||
        txt.includes('studio-select') ||
        txt.includes('studio-status-line') ||
        txt.includes('studio-hint-text') ||
        txt.includes('studio-metric-cell') ||
        txt.includes('pm-pick-pill') ||
        txt.includes('pm-close-btn') ||
        txt.includes('pm-select') ||
        txt.includes('pm-field') ||
        (role === 'main' && (txt.includes('"thead"') || txt.includes("'thead'"))) ||
        (role === 'main' && (txt.includes('"details"') || txt.includes("'details'"))) ||
        txt.includes('role:"alert"') ||
        txt.includes('role:"tablist"')
      ) {
        safeObjFns.add(n.name.text);
      }
    }
    ts.forEachChild(n, findHelpers);
  };
  findHelpers(sf);

  const fnGroups = new Map<ts.Block, ChunkCollectedItem[]>();
  const orphans: ChunkCollectedItem[] = [];
  const propAccesses: ChunkPropAccessItem[] = [];

  const pushItem = (block: ts.Block | null, item: ChunkCollectedItem): void => {
    if (block !== null) {
      let arr = fnGroups.get(block);
      if (arr === undefined) {
        arr = [];
        fnGroups.set(block, arr);
      }
      arr.push(item);
    } else {
      orphans.push(item);
    }
  };

  const walk = (n: ts.Node, outerBlock: ts.Block | null, inSafeFn: boolean): void => {
    // Skip any class/function invoked eagerly at module evaluation before hydration completes!
    // In `main`, pre-hydration classes include Three.js hot math/geometry/raycast/WebGL classes
    // (Vector3, Matrix4, BufferAttribute, Mesh, Object3D, WebGLRenderer, Viewport); keeping their
    // methods free of `_B` computed-property lookups preserves Wave 23 `P-11` hover-pick latency.
    if (ts.isClassDeclaration(n) && n.name !== undefined && preHydrationNames.has(n.name.text)) {
      if (role !== 'main') {
        for (const member of n.members) {
          if (
            ts.isMethodDeclaration(member) &&
            ts.isIdentifier(member.name) &&
            !preHydrationMethods.has(member.name.text) &&
            member.body !== undefined
          ) {
            walk(member, outerBlock, inSafeFn);
          }
        }
      }
      return;
    }
    if (ts.isFunctionDeclaration(n) && n.name !== undefined && preHydrationNames.has(n.name.text)) {
      return;
    }
    if (
      ts.isVariableDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      preHydrationNames.has(n.name.text) &&
      n.initializer !== undefined &&
      isAstFunctionLike(n.initializer)
    ) {
      return;
    }

    let nextBlock = outerBlock;
    let nextSafe = inSafeFn;
    // W34-R4: Pack post-hydration object-literal method names (`>= PROP_ACCESS_MIN_LEN`) before descending.
    if (
      inSafeFn &&
      role !== 'occt' &&
      ts.isMethodDeclaration(n) &&
      n.parent !== undefined &&
      ts.isObjectLiteralExpression(n.parent) &&
      ts.isIdentifier(n.name) &&
      n.name.text.length >= PROP_ACCESS_MIN_LEN &&
      n.name.text !== '__proto__' &&
      !n.name.text.startsWith('__sj') &&
      !CHUNK_COPY_SKIP.has(n.name.text)
    ) {
      if (outerBlock !== null) {
        pushItem(outerBlock, {
          start: n.name.getStart(sf),
          end: n.name.getEnd(),
          value: n.name.text,
          kind: 'prop',
        });
      } else {
        propAccesses.push({
          start: n.name.getStart(sf),
          end: n.name.getEnd(),
          name: n.name.text,
          optional: false,
        });
      }
    }
    if (isAstFunctionLike(n)) {
      if (isAstIife(n) || (!inSafeFn && isAstEagerTopLevelCallback(n))) {
        return;
      }
      if (
        role === 'main' &&
        ((ts.isMethodDeclaration(n) && ts.isIdentifier(n.name) && HOT_RAYCAST_METHODS.has(n.name.text)) ||
          (ts.isFunctionDeclaration(n) &&
            n.body !== undefined &&
            code.slice(n.body.getStart(sf), n.body.getEnd()).includes('.intersectTriangle(')))
      ) {
        return;
      }
      if (hasBootstrapMarker(n, code, sf)) {
        if (role === 'occt' && outerBlock === null) {
          ts.forEachChild(n, (c) => walk(c, null, false));
        }
        return;
      }
      nextSafe = true;
      if (outerBlock === null && n.body !== undefined && ts.isBlock(n.body)) {
        nextBlock = n.body;
      }
      // Parameters (including default parameter initializers!) evaluate OUTSIDE `n.body`,
      // so they MUST NOT reference the block-local `const $=_B[bid]` declared inside `n.body`!
      for (const param of n.parameters) {
        walk(param, outerBlock, nextSafe);
      }
      if (n.body !== undefined) {
        walk(n.body, nextBlock, nextSafe);
      }
      return;
    }
    if (nextSafe) {
      // W34-R4: Zero-JSON cursor-fused property read (`q(base)` via bare string ID), multi-segment read chains,
      // and optional-tail reads — strictly preserving optional-chain short-circuiting and `W20-R4` `?.[_P[`.
      const isSafeReadOnlyPropNode = (pn: ts.PropertyAccessExpression): boolean => {
        let up: ts.Node = pn;
        while (up.parent !== undefined && ts.isParenthesizedExpression(up.parent)) up = up.parent;
        const p = up.parent;
        if (p === undefined) return false;
        if (ts.isCallExpression(p) && p.expression === up) return false;
        if (ts.isNewExpression(p) && p.expression === up) return false;
        if (ts.isTaggedTemplateExpression(p) && p.tag === up) return false;
        if (ts.isDeleteExpression(p)) return false;
        if (
          ts.isPrefixUnaryExpression(p) &&
          (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken)
        ) {
          return false;
        }
        if (ts.isPostfixUnaryExpression(p)) return false;
        if (isInAssignmentTarget(up)) return false;
        return true;
      };
      const isTailOfOptChain = (pn: ts.PropertyAccessExpression): boolean => {
        let up: ts.Node = pn;
        while (up.parent !== undefined && ts.isParenthesizedExpression(up.parent)) up = up.parent;
        const p = up.parent;
        if (p === undefined) return true;
        if (
          (ts.isPropertyAccessExpression(p) ||
            ts.isElementAccessExpression(p) ||
            ts.isCallExpression(p)) &&
          p.expression === up &&
          p.questionDotToken === undefined
        ) {
          return false;
        }
        return true;
      };
      const isPackablePropSeg = (pn: ts.PropertyAccessExpression): boolean =>
        ts.isIdentifier(pn.name) &&
        pn.name.text.length >= PROP_ACCESS_MIN_LEN &&
        !pn.name.text.startsWith('__sj') &&
        !CHUNK_COPY_SKIP.has(pn.name.text) &&
        !PROP_ACCESS_SKIP_NAMES.has(pn.name.text) &&
        pn.expression.kind !== ts.SyntaxKind.SuperKeyword &&
        !ts.isNumericLiteral(pn.expression) &&
        !(ts.isIdentifier(pn.expression) && PROP_ACCESS_SKIP_ROOTS.has(pn.expression.text));
      const isExactPrimForCall = (e: ts.Expression): { ok: true; value: unknown; packable: boolean } | null => {
        if (!isPurePrimitiveAst(e, sjTNames, sjSNames, copyTable, shortCopyTable)) return null;
        const ev = evalPureJsonAst(e, sjTNames, sjSNames, copyTable, shortCopyTable);
        if (!ev.ok) return null;
        const v = ev.value;
        if (typeof v === 'number') {
          if (!Number.isFinite(v) || Object.is(v, -0) || !Object.is(JSON.parse(JSON.stringify(v)), v)) return null;
          return { ok: true, value: v, packable: e.getEnd() - e.getStart(sf) >= 2 };
        }
        if (typeof v === 'string') {
          if (CHUNK_COPY_SKIP.has(v) || /^(?:\/|\.\.?\/)/.test(v)) return null;
          return { ok: true, value: v, packable: v.length >= 1 };
        }
        if (v === null || typeof v === 'boolean') return { ok: true, value: v, packable: false };
        return null;
      };
      // W35-R4a/b: Zero-JSON cursor-fused method calls `q(base, a1, ...)` (`>=1` non-spread arg)
      // and pre-wrapped zero-arg method calls `q(base)` (preserving `toFixed(0..6)` for `applySafeChunkAliases`).
      if (
        role !== 'occt' &&
        nextBlock !== null &&
        ts.isCallExpression(n) &&
        n.questionDotToken === undefined &&
        !ts.isOptionalChain(n) &&
        ts.isPropertyAccessExpression(n.expression) &&
        n.expression.questionDotToken === undefined &&
        !ts.isOptionalChain(n.expression) &&
        isPackablePropSeg(n.expression) &&
        !(
          n.expression.name.text === 'toFixed' &&
          n.arguments.length === 1 &&
          ts.isNumericLiteral(n.arguments[0]!) &&
          /^[0-6]$/.test(n.arguments[0]!.text)
        ) &&
        !(
          ts.isBinaryExpression(n.expression.expression) &&
          n.expression.expression.operatorToken.kind === ts.SyntaxKind.CommaToken
        )
      ) {
        const recv = n.expression.expression;
        // W35-R4d: Fused multi-segment `base.p1.p2.method(...)` -> single `q(base, ...)` call (preserves `this`).
        if (
          ts.isPropertyAccessExpression(recv) &&
          recv.questionDotToken === undefined &&
          !ts.isOptionalChain(recv) &&
          isPackablePropSeg(recv) &&
          !n.arguments.some(ts.isSpreadElement)
        ) {
          const segs: string[] = [recv.name.text];
          let base: ts.Expression = recv.expression;
          while (
            ts.isPropertyAccessExpression(base) &&
            base.questionDotToken === undefined &&
            !ts.isOptionalChain(base) &&
            isPackablePropSeg(base)
          ) {
            segs.unshift(base.name.text);
            base = base.expression;
          }
          if (
            base.kind !== ts.SyntaxKind.SuperKeyword &&
            !ts.isNumericLiteral(base) &&
            !(ts.isIdentifier(base) && PROP_ACCESS_SKIP_ROOTS.has(base.text)) &&
            !(ts.isBinaryExpression(base) && base.operatorToken.kind === ts.SyntaxKind.CommaToken)
          ) {
            const chainArr = [...segs, n.expression.name.text];
            if (n.arguments.length === 0) {
              pushItem(nextBlock, {
                start: n.getStart(sf),
                end: n.getEnd(),
                value: '',
                objValue: chainArr,
                objKey: JSON.stringify(chainArr),
                kind: 'chain-method-0',
                spans: [[base.getStart(sf), base.getEnd()] as const],
              });
              walk(base, nextBlock, nextSafe);
              return;
            }
            const openParen = code.indexOf('(', n.expression.getEnd());
            if (
              openParen !== -1 &&
              openParen < n.getEnd() &&
              code.slice(n.expression.getEnd(), openParen).trim() === ''
            ) {
              pushItem(nextBlock, {
                start: n.getStart(sf),
                end: n.getEnd(),
                value: '',
                objValue: chainArr,
                objKey: JSON.stringify(chainArr),
                kind: 'chain-method',
                spans: [
                  [base.getStart(sf), base.getEnd()] as const,
                  [n.expression.getEnd(), openParen + 1] as const,
                ],
              });
              walk(base, nextBlock, nextSafe);
              for (const arg of n.arguments) walk(arg, nextBlock, nextSafe);
              return;
            }
          }
        }
        if (n.arguments.length === 0) {
          const kArr = [n.expression.name.text];
          pushItem(nextBlock, {
            start: n.getStart(sf),
            end: n.getEnd(),
            value: '',
            objValue: kArr,
            objKey: JSON.stringify(kArr),
            kind: 'method-call-0',
            spans: [[recv.getStart(sf), recv.getEnd()] as const],
          });
          walk(recv, nextBlock, nextSafe);
          return;
        }
        if (n.arguments.some((a) => !ts.isSpreadElement(a))) {
          const openParen = code.indexOf('(', n.expression.getEnd());
          if (
            openParen !== -1 &&
            openParen < n.getEnd() &&
            code.slice(n.expression.getEnd(), openParen).trim() === ''
          ) {
            pushItem(nextBlock, {
              start: n.getStart(sf),
              end: n.getEnd(),
              value: n.expression.name.text,
              kind: 'method-call',
              spans: [
                [recv.getStart(sf), recv.getEnd()] as const,
                [n.expression.getEnd(), openParen + 1] as const,
              ],
            });
            walk(recv, nextBlock, nextSafe);
            for (const arg of n.arguments) walk(arg, nextBlock, nextSafe);
            return;
          }
        }
      }
      // W35-R4b: Pre-wrapped simple property write `q(base, val)` (`base.longProp = val`).
      if (
        role !== 'occt' &&
        nextBlock !== null &&
        ts.isBinaryExpression(n) &&
        n.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
        !isInAssignmentTarget(n) &&
        ts.isPropertyAccessExpression(n.left) &&
        n.left.questionDotToken === undefined &&
        !ts.isOptionalChain(n.left) &&
        isPackablePropSeg(n.left) &&
        !(
          ts.isBinaryExpression(n.left.expression) &&
          n.left.expression.operatorToken.kind === ts.SyntaxKind.CommaToken
        ) &&
        !(
          ts.isBinaryExpression(n.right) &&
          n.right.operatorToken.kind === ts.SyntaxKind.CommaToken
        )
      ) {
        const litR = isExactPrimForCall(n.right);
        if (litR !== null) {
          const pwArr = [n.left.name.text, litR.value];
          pushItem(nextBlock, {
            start: n.getStart(sf),
            end: n.getEnd(),
            value: '',
            objValue: pwArr,
            objKey: JSON.stringify(pwArr),
            kind: 'prop-write-lit',
            spans: [[n.left.expression.getStart(sf), n.left.expression.getEnd()] as const],
          });
          walk(n.left.expression, nextBlock, nextSafe);
          return;
        }
        const kArr = [n.left.name.text];
        pushItem(nextBlock, {
          start: n.getStart(sf),
          end: n.getEnd(),
          value: '',
          objValue: kArr,
          objKey: JSON.stringify(kArr),
          kind: 'prop-write',
          spans: [
            [n.left.expression.getStart(sf), n.left.expression.getEnd()] as const,
            [n.right.getStart(sf), n.right.getEnd()] as const,
          ],
        });
        walk(n.left.expression, nextBlock, nextSafe);
        walk(n.right, nextBlock, nextSafe);
        return;
      }
      if (
        role !== 'occt' &&
        nextBlock !== null &&
        ts.isPropertyAccessExpression(n) &&
        isPackablePropSeg(n) &&
        isSafeReadOnlyPropNode(n)
      ) {
        if (
          n.questionDotToken !== undefined &&
          isTailOfOptChain(n) &&
          (role === 'main' || (nextBlock.parent !== undefined && !ts.isMethodDeclaration(nextBlock.parent))) &&
          !(ts.isBinaryExpression(n.expression) && n.expression.operatorToken.kind === ts.SyntaxKind.CommaToken)
        ) {
          const kArr = [n.name.text];
          pushItem(nextBlock, {
            start: n.getStart(sf),
            end: n.getEnd(),
            value: '',
            objValue: kArr,
            objKey: JSON.stringify(kArr),
            kind: 'opt-read',
            spans: [[n.expression.getStart(sf), n.expression.getEnd()] as const],
          });
          walk(n.expression, nextBlock, nextSafe);
          return;
        }
        if (n.questionDotToken === undefined && !ts.isOptionalChain(n)) {
          const segs: string[] = [n.name.text];
          let base: ts.Expression = n.expression;
          while (
            ts.isPropertyAccessExpression(base) &&
            base.questionDotToken === undefined &&
            !ts.isOptionalChain(base) &&
            isPackablePropSeg(base)
          ) {
            segs.unshift(base.name.text);
            base = base.expression;
          }
          if (
            base.kind !== ts.SyntaxKind.SuperKeyword &&
            !ts.isNumericLiteral(base) &&
            !(ts.isIdentifier(base) && PROP_ACCESS_SKIP_ROOTS.has(base.text)) &&
            !(ts.isBinaryExpression(base) && base.operatorToken.kind === ts.SyntaxKind.CommaToken)
          ) {
            if (segs.length >= 2) {
              pushItem(nextBlock, {
                start: n.getStart(sf),
                end: n.getEnd(),
                value: '',
                objValue: segs,
                objKey: JSON.stringify(segs),
                kind: 'chain-read',
                spans: [[base.getStart(sf), base.getEnd()] as const],
              });
              walk(base, nextBlock, nextSafe);
              return;
            }
            pushItem(nextBlock, {
              start: n.getStart(sf),
              end: n.getEnd(),
              value: n.name.text,
              kind: 'prop-read',
              spans: [[n.expression.getStart(sf), n.expression.getEnd()] as const],
            });
            walk(n.expression, nextBlock, nextSafe);
            return;
          }
        }
      }
      if (
        role !== 'occt' &&
        ts.isPropertyAccessExpression(n) &&
        ts.isIdentifier(n.name) &&
        n.name.text.length >= PROP_ACCESS_MIN_LEN &&
        !n.name.text.startsWith('__sj') &&
        !CHUNK_COPY_SKIP.has(n.name.text) &&
        !PROP_ACCESS_SKIP_NAMES.has(n.name.text) &&
        !(
          n.name.text === 'toFixed' &&
          n.questionDotToken === undefined &&
          !ts.isOptionalChain(n) &&
          n.parent !== undefined &&
          ts.isCallExpression(n.parent) &&
          n.parent.expression === n &&
          n.parent.questionDotToken === undefined &&
          n.parent.arguments.length === 1 &&
          ts.isNumericLiteral(n.parent.arguments[0]!) &&
          /^[0-6]$/.test(n.parent.arguments[0]!.text)
        ) &&
        n.expression.kind !== ts.SyntaxKind.SuperKeyword &&
        !ts.isNumericLiteral(n.expression) &&
        !(ts.isIdentifier(n.expression) && PROP_ACCESS_SKIP_ROOTS.has(n.expression.text))
      ) {
        if (
          nextBlock !== null &&
          (n.questionDotToken === undefined ||
            role === 'main' ||
            (nextBlock.parent !== undefined && !ts.isMethodDeclaration(nextBlock.parent)))
        ) {
          pushItem(nextBlock, {
            start: n.expression.getEnd(),
            end: n.name.getEnd(),
            value: n.name.text,
            kind: n.questionDotToken !== undefined ? 'prop-opt' : 'prop',
          });
        } else {
          propAccesses.push({
            start: n.expression.getEnd(),
            end: n.name.getEnd(),
            name: n.name.text,
            optional: n.questionDotToken !== undefined,
          });
        }
      }
      if (
        role !== 'occt' &&
        ts.isPropertyAssignment(n) &&
        ts.isIdentifier(n.name) &&
        n.name.text.length >= PROP_ACCESS_MIN_LEN &&
        n.name.text !== '__proto__' &&
        !n.name.text.startsWith('__sj') &&
        !CHUNK_COPY_SKIP.has(n.name.text) &&
        !isInAssignmentTarget(n)
      ) {
        if (nextBlock !== null) {
          pushItem(nextBlock, {
            start: n.name.getStart(sf),
            end: n.name.getEnd(),
            value: n.name.text,
            kind: 'prop',
          });
        } else {
          propAccesses.push({
            start: n.name.getStart(sf),
            end: n.name.getEnd(),
            name: n.name.text,
            optional: false,
          });
        }
      }
      if (
        role !== 'occt' &&
        ts.isBindingElement(n) &&
        n.propertyName !== undefined &&
        ts.isIdentifier(n.propertyName) &&
        n.propertyName.text.length >= PROP_ACCESS_MIN_LEN &&
        n.propertyName.text !== '__proto__' &&
        !n.propertyName.text.startsWith('__sj') &&
        !CHUNK_COPY_SKIP.has(n.propertyName.text)
      ) {
        if (nextBlock !== null) {
          let bindingEvalPos: number | undefined;
          if (
            n.parent !== undefined &&
            ts.isObjectBindingPattern(n.parent) &&
            n.parent.parent !== undefined &&
            ts.isVariableDeclaration(n.parent.parent) &&
            n.parent.parent.name === n.parent &&
            n.parent.parent.initializer !== undefined &&
            n.parent.parent.parent !== undefined &&
            ts.isVariableDeclarationList(n.parent.parent.parent) &&
            n.parent.parent.parent.parent !== undefined &&
            ts.isVariableStatement(n.parent.parent.parent.parent)
          ) {
            bindingEvalPos = n.parent.parent.initializer.getEnd();
          }
          pushItem(nextBlock, {
            start: n.propertyName.getStart(sf),
            end: n.propertyName.getEnd(),
            value: n.propertyName.text,
            kind: 'prop',
            ...(bindingEvalPos !== undefined ? { bindingEvalPos } : {}),
          });
        } else {
          propAccesses.push({
            start: n.propertyName.getStart(sf),
            end: n.propertyName.getEnd(),
            name: n.propertyName.text,
            optional: false,
          });
        }
      }
      // Externalize pure-JSON read-only options objects & contiguous pure argument runs
      // (`createEl(..._[k], child)`, `el.setAttribute(..._[k])`, `new CustomError(..._[k])`).
      if (role !== 'occt' && (ts.isCallExpression(n) || ts.isNewExpression(n))) {
        const callee = n.expression;
        const args = n.arguments;
        const isSpecialCallee =
          callee.kind === ts.SyntaxKind.ImportKeyword ||
          callee.kind === ts.SyntaxKind.SuperKeyword ||
          (ts.isIdentifier(callee) &&
            (callee.text === 'eval' || sjTNames.has(callee.text) || sjSNames.has(callee.text)));
        const isSafeCall =
          ts.isCallExpression(n) &&
          ((ts.isIdentifier(callee) && safeObjFns.has(callee.text)) ||
            (ts.isPropertyAccessExpression(callee) &&
              ts.isIdentifier(callee.expression) &&
              callee.expression.text === 'Object' &&
              callee.name.text === 'freeze'));
        if (!isSpecialCallee && args !== undefined && args.length > 0) {
          const covered: boolean[] = new Array<boolean>(args.length).fill(false);
          let matchedAny = false;
          if (args.length >= 2) {
            let i = 0;
            while (i < args.length) {
              let j = i;
              const runVals: unknown[] = [];
              while (j < args.length) {
                const a = args[j]!;
                if (ts.isSpreadElement(a)) break;
                if (
                  !isSafeCall &&
                  !isPurePrimitiveAst(a, sjTNames, sjSNames, copyTable, shortCopyTable)
                ) {
                  break;
                }
                const ev = evalPureJsonAst(a, sjTNames, sjSNames, copyTable, shortCopyTable);
                if (!ev.ok) break;
                runVals.push(ev.value);
                j++;
              }
              if (j - i >= 2) {
                const start = args[i]!.getStart(sf);
                const end = args[j - 1]!.getEnd();
                if (end - start >= 6) {
                  pushItem(nextBlock, {
                    start,
                    end,
                    value: '',
                    objValue: runVals,
                    objKey: JSON.stringify(runVals),
                    kind: 'obj-spread',
                  });
                  for (let k = i; k < j; k++) covered[k] = true;
                  matchedAny = true;
                }
              }
              i = j > i ? j : i + 1;
            }
          }
          if (isSafeCall) {
            for (let k = 0; k < args.length; k++) {
              if (covered[k]) continue;
              const arg = args[k]!;
              if (
                (ts.isObjectLiteralExpression(arg) || ts.isArrayLiteralExpression(arg)) &&
                arg.getEnd() - arg.getStart(sf) >= 10
              ) {
                const ev = evalPureJsonAst(arg, sjTNames, sjSNames, copyTable, shortCopyTable);
                if (ev.ok) {
                  pushItem(nextBlock, {
                    start: arg.getStart(sf),
                    end: arg.getEnd(),
                    value: '',
                    objValue: ev.value,
                    objKey: JSON.stringify(ev.value),
                    kind: 'obj',
                  });
                  covered[k] = true;
                  matchedAny = true;
                }
              }
            }
          }
          if (matchedAny) {
            for (let k = 0; k < args.length; k++) {
              if (!covered[k]) walk(args[k]!, nextBlock, nextSafe);
            }
            walk(callee, nextBlock, nextSafe);
            return;
          }
        }
      }
      // Also externalize any other pure-JSON object/array literal inside function bodies using
      // mutation-safe shallow/deep clone wrappers (`{...$[k]}`, `[...$[k]]`, or `_c($[k])`).
      if (role !== 'occt' && (ts.isObjectLiteralExpression(n) || ts.isArrayLiteralExpression(n))) {
        const len = n.getEnd() - n.getStart(sf);
        if (len >= 7) {
          const ev = evalPureJsonAst(n, sjTNames, sjSNames, copyTable, shortCopyTable);
          if (ev.ok) {
            const isFlatObj =
              ts.isObjectLiteralExpression(n) &&
              n.properties.every(
                (p) =>
                  ts.isPropertyAssignment(p) &&
                  isPurePrimitiveAst(p.initializer, sjTNames, sjSNames, copyTable, shortCopyTable),
              );
            const isFlatArr =
              ts.isArrayLiteralExpression(n) &&
              n.elements.every((el) =>
                isPurePrimitiveAst(el, sjTNames, sjSNames, copyTable, shortCopyTable),
              );
            if (isFlatObj || isFlatArr || len >= (role === 'main' ? 14 : 16)) {
              const objKey = JSON.stringify(ev.value);
              pushItem(nextBlock, {
                start: n.getStart(sf),
                end: n.getEnd(),
                value: '',
                objValue: ev.value,
                objKey,
                kind: isFlatObj ? 'obj-flat' : isFlatArr ? 'arr-flat' : 'obj-deep',
              });
              return;
            }
          }
        }
      }
      // Externalize long property-key tuples on mixed object literals (`W18-R4`/`W19-R4`/`W29-R4`: `q(v0, v1, ...)` / `_o(_[slot], v0, v1, ...)`),
      // including single-property objects with key length >= PROP_ACCESS_MIN_LEN (reusing scalar string IDs with 0 B extra d.o/d.s),
      // preserving exact left-to-right value evaluation order and exact `Object.keys()` insertion order.
      if (
        role !== 'occt' &&
        ts.isObjectLiteralExpression(n) &&
        n.properties.length === 1 &&
        !isInAssignmentTarget(n)
      ) {
        const p = n.properties[0]!;
        if (
          ts.isPropertyAssignment(p) &&
          (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) || ts.isNumericLiteral(p.name)) &&
          !(ts.isBinaryExpression(p.initializer) && p.initializer.operatorToken.kind === ts.SyntaxKind.CommaToken)
        ) {
          const k = p.name.text;
          if (
            k.length >= 2 &&
            k !== '__proto__' &&
            !k.startsWith('__sj') &&
            !CHUNK_COPY_SKIP.has(k)
          ) {
            const objVal = k.length < 4 ? k : [k];
            pushItem(nextBlock, {
              start: n.getStart(sf),
              end: n.getEnd(),
              value: '',
              objValue: objVal,
              objKey: JSON.stringify(objVal),
              kind: 'obj-keys',
              spans: [[p.initializer.getStart(sf), p.initializer.getEnd()] as const],
            });
            walk(p.initializer, nextBlock, nextSafe);
            return;
          }
        }
      }
      if (
        role !== 'occt' &&
        ts.isObjectLiteralExpression(n) &&
        n.properties.length >= 2 &&
        !isInAssignmentTarget(n)
      ) {
        const isExactJsonVal = (v: unknown): boolean => {
          if (v === null || typeof v === 'boolean' || typeof v === 'string') return true;
          if (typeof v === 'number') {
            return Number.isFinite(v) && !Object.is(v, -0) && Object.is(JSON.parse(JSON.stringify(v)), v);
          }
          if (Array.isArray(v)) return v.every(isExactJsonVal);
          if (typeof v === 'object') {
            for (const [kk, vv] of Object.entries(v as Record<string, unknown>)) {
              if (kk === '__proto__' || !isExactJsonVal(vv)) return false;
            }
            return true;
          }
          return false;
        };
        const tryStaticPrim = (init: ts.Expression): { ok: true; value: unknown } | null => {
          const isPrim = isPurePrimitiveAst(init, sjTNames, sjSNames, copyTable, shortCopyTable);
          if (!isPrim && !ts.isArrayLiteralExpression(init) && !ts.isObjectLiteralExpression(init)) return null;
          const ev = evalPureJsonAst(init, sjTNames, sjSNames, copyTable, shortCopyTable);
          if (!ev.ok) return null;
          const v = ev.value;
          if (!isExactJsonVal(v)) return null;
          if (isPrim) {
            if (typeof v === 'string' && v.length > 80) return null;
            return { ok: true, value: v };
          }
          if (JSON.stringify(v).length <= 48) {
            return { ok: true, value: v };
          }
          return null;
        };
        const entries: (string | readonly [string, unknown])[] = [];
        const plainKeys: string[] = [];
        const allValNodes: ts.Node[] = [];
        const allValSpans: (readonly [number, number])[] = [];
        const valNodes: ts.Node[] = [];
        const valSpans: (readonly [number, number])[] = [];
        const seen = new Set<string>();
        let ok = true;
        let keyChars = 0;
        let staticCount = 0;
        for (const p of n.properties) {
          if (ts.isPropertyAssignment(p)) {
            if (
              (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) || ts.isNumericLiteral(p.name)) &&
              !(ts.isBinaryExpression(p.initializer) && p.initializer.operatorToken.kind === ts.SyntaxKind.CommaToken)
            ) {
              const k = p.name.text;
              if (k === '__proto__' || seen.has(k)) {
                ok = false;
                break;
              }
              seen.add(k);
              keyChars += k.length + 1;
              plainKeys.push(k);
              allValNodes.push(p.initializer);
              allValSpans.push([p.initializer.getStart(sf), p.initializer.getEnd()] as const);
              const stat = tryStaticPrim(p.initializer);
              if (stat !== null) {
                entries.push([k, stat.value] as const);
                staticCount++;
              } else {
                entries.push(k);
                valNodes.push(p.initializer);
                valSpans.push([p.initializer.getStart(sf), p.initializer.getEnd()] as const);
              }
            } else {
              ok = false;
              break;
            }
          } else if (ts.isShorthandPropertyAssignment(p) && p.objectAssignmentInitializer === undefined) {
            const k = p.name.text;
            if (k === '__proto__' || seen.has(k)) {
              ok = false;
              break;
            }
            seen.add(k);
            plainKeys.push(k);
            allValNodes.push(p.name);
            allValSpans.push([p.name.getStart(sf), p.name.getEnd()] as const);
            entries.push(k);
            valNodes.push(p.name);
            valSpans.push([p.name.getStart(sf), p.name.getEnd()] as const);
          } else {
            ok = false;
            break;
          }
        }
        if (ok && keyChars >= 4) {
          const useMixed = staticCount > 0 && valNodes.length >= 1;
          const objValue = useMixed ? [0, ...entries] : plainKeys;
          const chosenNodes = useMixed ? valNodes : allValNodes;
          const chosenSpans = useMixed ? valSpans : allValSpans;
          pushItem(nextBlock, {
            start: n.getStart(sf),
            end: n.getEnd(),
            value: '',
            objValue,
            objKey: JSON.stringify(objValue),
            kind: 'obj-keys',
            spans: chosenSpans,
          });
          for (const vn of chosenNodes) walk(vn, nextBlock, nextSafe);
          return;
        }
        // Contiguous non-spread property runs inside objects with spreads (`{ ...base, ..._o(_[slot], v0, v1) }`)
        const props = n.properties;
        const covered: boolean[] = new Array<boolean>(props.length).fill(false);
        const childWalkNodes: ts.Node[] = [];
        let spreadExtracted = false;
        let i = 0;
        while (i < props.length) {
          let j = i;
          const runEntries: (string | readonly [string, unknown])[] = [];
          const runPlainKeys: string[] = [];
          const runAllValNodes: ts.Node[] = [];
          const runAllValSpans: (readonly [number, number])[] = [];
          const runValNodes: ts.Node[] = [];
          const runValSpans: (readonly [number, number])[] = [];
          const runSeen = new Set<string>();
          let runKeyChars = 0;
          let runStaticCount = 0;
          while (j < props.length) {
            const p = props[j]!;
            if (
              ts.isPropertyAssignment(p) &&
              (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) || ts.isNumericLiteral(p.name)) &&
              !(ts.isBinaryExpression(p.initializer) && p.initializer.operatorToken.kind === ts.SyntaxKind.CommaToken)
            ) {
              const k = p.name.text;
              if (k === '__proto__' || runSeen.has(k)) break;
              runSeen.add(k);
              runKeyChars += k.length + 1;
              runPlainKeys.push(k);
              runAllValNodes.push(p.initializer);
              runAllValSpans.push([p.initializer.getStart(sf), p.initializer.getEnd()] as const);
              const stat = tryStaticPrim(p.initializer);
              if (stat !== null) {
                runEntries.push([k, stat.value] as const);
                runStaticCount++;
              } else {
                runEntries.push(k);
                runValNodes.push(p.initializer);
                runValSpans.push([p.initializer.getStart(sf), p.initializer.getEnd()] as const);
              }
              j++;
            } else if (ts.isShorthandPropertyAssignment(p) && p.objectAssignmentInitializer === undefined) {
              const k = p.name.text;
              if (k === '__proto__' || runSeen.has(k)) break;
              runSeen.add(k);
              runPlainKeys.push(k);
              runAllValNodes.push(p.name);
              runAllValSpans.push([p.name.getStart(sf), p.name.getEnd()] as const);
              runEntries.push(k);
              runValNodes.push(p.name);
              runValSpans.push([p.name.getStart(sf), p.name.getEnd()] as const);
              j++;
            } else {
              break;
            }
          }
          if (j - i >= 2 && !(i === 0 && j === props.length) && runKeyChars >= 4) {
            const useMixed = runStaticCount > 0 && runValNodes.length >= 1;
            const objValue = useMixed ? [0, ...runEntries] : runPlainKeys;
            const chosenNodes = useMixed ? runValNodes : runAllValNodes;
            const chosenSpans = useMixed ? runValSpans : runAllValSpans;
            pushItem(nextBlock, {
              start: props[i]!.getStart(sf),
              end: props[j - 1]!.getEnd(),
              value: '',
              objValue,
              objKey: JSON.stringify(objValue),
              kind: 'obj-keys-spread',
              spans: chosenSpans,
            });
            for (let k = i; k < j; k++) covered[k] = true;
            for (const vn of chosenNodes) childWalkNodes.push(vn);
            spreadExtracted = true;
          }
          i = j > i ? j : i + 1;
        }
        if (spreadExtracted) {
          for (const vn of childWalkNodes) walk(vn, nextBlock, nextSafe);
          for (let k = 0; k < props.length; k++) {
            if (!covered[k]) walk(props[k]!, nextBlock, nextSafe);
          }
          return;
        }
      }
      // Extract contiguous runs of pure-primitive (or read-only safe-call pure-JSON) properties
      // inside mixed object literals as `..._[slot]`, preserving exact property & evaluation order.
      if (
        role !== 'occt' &&
        ts.isObjectLiteralExpression(n) &&
        n.properties.length >= 2 &&
        !(ts.isBinaryExpression(n.parent) && n.parent.left === n)
      ) {
        const isSafeCallArg =
          ts.isCallExpression(n.parent) &&
          ((ts.isIdentifier(n.parent.expression) && safeObjFns.has(n.parent.expression.text)) ||
            (ts.isPropertyAccessExpression(n.parent.expression) &&
              ts.isIdentifier(n.parent.expression.expression) &&
              n.parent.expression.expression.text === 'Object' &&
              n.parent.expression.name.text === 'freeze'));
        const props = n.properties;
        const propKeyName = (p: ts.PropertyAssignment): string | null => {
          if (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) || ts.isNumericLiteral(p.name)) {
            return p.name.text;
          }
          return null;
        };
        let i = 0;
        let extractedAny = false;
        const covered: boolean[] = new Array<boolean>(props.length).fill(false);
        while (i < props.length) {
          let j = i;
          const runObj: Record<string, unknown> = {};
          const seenKeys = new Set<string>();
          while (j < props.length) {
            const p = props[j]!;
            if (!ts.isPropertyAssignment(p)) break;
            const k = propKeyName(p);
            if (k === null || k === '__proto__' || seenKeys.has(k)) break;
            if (
              !isSafeCallArg &&
              !isPurePrimitiveAst(p.initializer, sjTNames, sjSNames, copyTable, shortCopyTable)
            ) {
              break;
            }
            const ev = evalPureJsonAst(p.initializer, sjTNames, sjSNames, copyTable, shortCopyTable);
            if (!ev.ok) break;
            seenKeys.add(k);
            runObj[k] = ev.value;
            j++;
          }
          if (j - i >= 2 && !(i === 0 && j === props.length)) {
            const start = props[i]!.getStart(sf);
            const end = props[j - 1]!.getEnd();
            if (end - start >= 8) {
              pushItem(nextBlock, {
                start,
                end,
                value: '',
                objValue: runObj,
                objKey: JSON.stringify(runObj),
                kind: 'obj-spread',
              });
              for (let k = i; k < j; k++) covered[k] = true;
              extractedAny = true;
            }
          }
          i = j > i ? j : i + 1;
        }
        if (extractedAny) {
          for (let k = 0; k < props.length; k++) {
            if (!covered[k]) walk(props[k]!, nextBlock, nextSafe);
          }
          return;
        }
      }
      // Extract contiguous runs of pure-primitive elements inside mixed array literals as `..._[slot]`.
      if (
        role !== 'occt' &&
        ts.isArrayLiteralExpression(n) &&
        n.elements.length >= 2 &&
        !(ts.isBinaryExpression(n.parent) && n.parent.left === n)
      ) {
        const elems = n.elements;
        let i = 0;
        let extractedAny = false;
        const covered: boolean[] = new Array<boolean>(elems.length).fill(false);
        while (i < elems.length) {
          let j = i;
          const runVals: unknown[] = [];
          while (j < elems.length) {
            const el = elems[j]!;
            if (
              ts.isOmittedExpression(el) ||
              ts.isSpreadElement(el) ||
              !isPurePrimitiveAst(el, sjTNames, sjSNames, copyTable, shortCopyTable)
            ) {
              break;
            }
            const ev = evalPureJsonAst(el, sjTNames, sjSNames, copyTable, shortCopyTable);
            if (!ev.ok) break;
            runVals.push(ev.value);
            j++;
          }
          if (j - i >= 2 && !(i === 0 && j === elems.length)) {
            const start = elems[i]!.getStart(sf);
            const end = elems[j - 1]!.getEnd();
            if (end - start >= 8) {
              pushItem(nextBlock, {
                start,
                end,
                value: '',
                objValue: runVals,
                objKey: JSON.stringify(runVals),
                kind: 'obj-spread',
              });
              for (let k = i; k < j; k++) covered[k] = true;
              extractedAny = true;
            }
          }
          i = j > i ? j : i + 1;
        }
        if (extractedAny) {
          for (let k = 0; k < elems.length; k++) {
            if (!covered[k]) walk(elems[k]!, nextBlock, nextSafe);
          }
          return;
        }
      }
      if (
        ts.isCallExpression(n) &&
        ts.isIdentifier(n.expression) &&
        n.arguments.length === 1 &&
        ts.isNumericLiteral(n.arguments[0]!)
      ) {
        const nm = n.expression.text;
        const idx = Number(n.arguments[0]!.text);
        if (sjTNames.has(nm) && idx >= 0 && idx < copyTable.length) {
          pushItem(nextBlock, { start: n.getStart(sf), end: n.getEnd(), value: copyTable[idx]!, kind: 'expr' });
          return;
        }
        if (sjSNames.has(nm) && idx >= 0 && idx < shortCopyTable.length) {
          pushItem(nextBlock, { start: n.getStart(sf), end: n.getEnd(), value: shortCopyTable[idx]!, kind: 'expr' });
          return;
        }
      }
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
        const p = n.parent;
        const isDirective =
          ts.isExpressionStatement(p) &&
          (n.text === 'use strict' || n.text === 'use asm');
        const isDynamicImport =
          ts.isCallExpression(p) && p.expression.kind === ts.SyntaxKind.ImportKeyword;
        const isOcctBracketKey =
          role === 'occt' && ts.isElementAccessExpression(p) && p.argumentExpression === n;
        const skipParent =
          isDirective ||
          isDynamicImport ||
          isOcctBracketKey ||
          (ts.isPropertyAssignment(p) && p.name === n) ||
          (ts.isMethodDeclaration(p) && p.name === n) ||
          (ts.isPropertyDeclaration(p) && p.name === n) ||
          (ts.isGetAccessorDeclaration(p) && p.name === n) ||
          (ts.isSetAccessorDeclaration(p) && p.name === n) ||
          ts.isImportDeclaration(p) ||
          ts.isExportDeclaration(p) ||
          ts.isImportSpecifier(p) ||
          ts.isExportSpecifier(p) ||
          (ts.isTaggedTemplateExpression(p) && p.template === n);
        if (!skipParent && isChunkCopyStringEligible(n.text, role)) {
          pushItem(nextBlock, { start: n.getStart(sf), end: n.getEnd(), value: n.text, kind: 'expr' });
          return;
        }
        if (
          !skipParent &&
          role !== 'occt' &&
          n.text.length >= 1 &&
          n.text.length <= 3 &&
          !CHUNK_COPY_SKIP.has(n.text) &&
          !/^(?:\/|\.\.?\/)/.test(n.text)
        ) {
          pushItem(nextBlock, {
            start: n.getStart(sf),
            end: n.getEnd(),
            value: '',
            objValue: n.text,
            objKey: JSON.stringify(n.text),
            kind: 'expr',
          });
          return;
        }
      }
      if (
        role !== 'occt' &&
        ts.isPrefixUnaryExpression(n) &&
        n.operator === ts.SyntaxKind.MinusToken &&
        ts.isNumericLiteral(n.operand)
      ) {
        const st = n.getStart(sf);
        const ed = n.getEnd();
        if (ed - st >= 3) {
          const val = -Number(n.operand.text);
          if (Number.isFinite(val) && !Object.is(val, -0) && Object.is(JSON.parse(JSON.stringify(val)), val)) {
            pushItem(nextBlock, {
              start: st,
              end: ed,
              value: '',
              objValue: val,
              objKey: JSON.stringify(val),
              kind: 'expr',
            });
            return;
          }
        }
      }
      if (role !== 'occt' && ts.isNumericLiteral(n)) {
        const st = n.getStart(sf);
        const ed = n.getEnd();
        if (ed - st >= 2) {
          const p = n.parent;
          const isUnsafeParent =
            (ts.isPropertyAssignment(p) && p.name === n) ||
            (ts.isPropertyDeclaration(p) && p.name === n) ||
            (ts.isMethodDeclaration(p) && p.name === n) ||
            (ts.isGetAccessorDeclaration(p) && p.name === n) ||
            (ts.isSetAccessorDeclaration(p) && p.name === n) ||
            (ts.isPropertyAccessExpression(p) && p.expression === n) ||
            (ts.isElementAccessExpression(p) && p.argumentExpression === n) ||
            (ts.isCallExpression(p) &&
              ts.isIdentifier(p.expression) &&
              (sjTNames.has(p.expression.text) || sjSNames.has(p.expression.text)));
          if (!isUnsafeParent) {
            const val = Number(n.text);
            if (Number.isFinite(val) && Object.is(JSON.parse(JSON.stringify(val)), val)) {
              pushItem(nextBlock, {
                start: st,
                end: ed,
                value: '',
                objValue: val,
                objKey: JSON.stringify(val),
                kind: 'expr',
              });
              return;
            }
          }
        }
      }
      // W34-R4: Pre-wrapped pure-primitive ternary (`q(cond)`), nullish default (`q(expr)`), and strict equality (`q(expr)` / `!q(expr)`).
      if (
        role !== 'occt' &&
        ts.isConditionalExpression(n) &&
        !(ts.isBinaryExpression(n.condition) && n.condition.operatorToken.kind === ts.SyntaxKind.CommaToken)
      ) {
        const tVal = isExactPrimForCall(n.whenTrue);
        const fVal = isExactPrimForCall(n.whenFalse);
        if (tVal !== null && fVal !== null && (tVal.packable || fVal.packable)) {
          const pair = [tVal.value, fVal.value];
          pushItem(nextBlock, {
            start: n.getStart(sf),
            end: n.getEnd(),
            value: '',
            objValue: pair,
            objKey: JSON.stringify(pair),
            kind: 'tern-prim',
            spans: [[n.condition.getStart(sf), n.condition.getEnd()] as const],
          });
          walk(n.condition, nextBlock, nextSafe);
          return;
        }
      }
      if (
        role !== 'occt' &&
        ts.isBinaryExpression(n) &&
        n.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken &&
        !(ts.isBinaryExpression(n.left) && n.left.operatorToken.kind === ts.SyntaxKind.CommaToken)
      ) {
        const rVal = isExactPrimForCall(n.right);
        if (rVal !== null) {
          if (
            nextBlock !== null &&
            ts.isPropertyAccessExpression(n.left) &&
            n.left.questionDotToken === undefined &&
            !ts.isOptionalChain(n.left) &&
            isPackablePropSeg(n.left) &&
            !(
              ts.isBinaryExpression(n.left.expression) &&
              n.left.expression.operatorToken.kind === ts.SyntaxKind.CommaToken
            )
          ) {
            const pqArr = [n.left.name.text, rVal.value];
            pushItem(nextBlock, {
              start: n.getStart(sf),
              end: n.getEnd(),
              value: '',
              objValue: pqArr,
              objKey: JSON.stringify(pqArr),
              kind: 'prop-qq',
              spans: [[n.left.expression.getStart(sf), n.left.expression.getEnd()] as const],
            });
            walk(n.left.expression, nextBlock, nextSafe);
            return;
          }
          if (rVal.packable) {
            pushItem(nextBlock, {
              start: n.getStart(sf),
              end: n.getEnd(),
              value: '',
              objValue: rVal.value,
              objKey: JSON.stringify(rVal.value),
              kind: 'qq-prim',
              spans: [[n.left.getStart(sf), n.left.getEnd()] as const],
            });
            walk(n.left, nextBlock, nextSafe);
            return;
          }
        }
      }
      if (
        role !== 'occt' &&
        ts.isBinaryExpression(n) &&
        (n.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
          n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken)
      ) {
        const isNeg = n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken;
        let dyn: ts.Expression | null = null;
        let prim: { ok: true; value: unknown; packable: boolean } | null = null;
        const rP = isExactPrimForCall(n.right);
        if (rP !== null) {
          dyn = n.left;
          prim = rP;
        } else {
          const lP = isExactPrimForCall(n.left);
          if (lP !== null) {
            dyn = n.right;
            prim = lP;
          }
        }
        if (
          dyn !== null &&
          prim !== null &&
          !ts.isTypeOfExpression(dyn) &&
          !(ts.isBinaryExpression(dyn) && dyn.operatorToken.kind === ts.SyntaxKind.CommaToken)
        ) {
          if (
            nextBlock !== null &&
            ts.isPropertyAccessExpression(dyn) &&
            dyn.questionDotToken === undefined &&
            !ts.isOptionalChain(dyn) &&
            isPackablePropSeg(dyn) &&
            !(
              ts.isBinaryExpression(dyn.expression) &&
              dyn.expression.operatorToken.kind === ts.SyntaxKind.CommaToken
            )
          ) {
            const peArr = [dyn.name.text, prim.value];
            pushItem(nextBlock, {
              start: n.getStart(sf),
              end: n.getEnd(),
              value: '',
              objValue: peArr,
              objKey: JSON.stringify(peArr),
              kind: isNeg ? 'prop-neq' : 'prop-eq',
              spans: [[dyn.expression.getStart(sf), dyn.expression.getEnd()] as const],
            });
            walk(dyn.expression, nextBlock, nextSafe);
            return;
          }
          if (prim.packable) {
            pushItem(nextBlock, {
              start: n.getStart(sf),
              end: n.getEnd(),
              value: '',
              objValue: prim.value,
              objKey: JSON.stringify(prim.value),
              kind: isNeg ? 'neq-prim' : 'eq-prim',
              spans: [[dyn.getStart(sf), dyn.getEnd()] as const],
            });
            walk(dyn, nextBlock, nextSafe);
            return;
          }
        }
      }
      if (role !== 'occt' && ts.isTemplateExpression(n)) {
        const p = n.parent;
        const isTagged = ts.isTaggedTemplateExpression(p) && p.template === n;
        if (!isTagged) {
          const isBindingNameMatch = (bn: ts.BindingName, target: string): boolean => {
            if (ts.isIdentifier(bn)) return bn.text === target;
            for (const el of bn.elements) {
              if (ts.isBindingElement(el) && isBindingNameMatch(el.name, target)) return true;
            }
            return false;
          };
          const isIdentShadowedAt = (node: ts.Node, target: string): boolean => {
            let cur: ts.Node | undefined = node.parent;
            while (cur !== undefined) {
              if (isAstFunctionLike(cur)) {
                for (const param of cur.parameters) {
                  if (isBindingNameMatch(param.name, target)) return true;
                }
                if (
                  (ts.isFunctionExpression(cur) || ts.isFunctionDeclaration(cur)) &&
                  cur.name !== undefined &&
                  cur.name.text === target
                ) {
                  return true;
                }
              } else if (ts.isCatchClause(cur) && cur.variableDeclaration !== undefined) {
                if (isBindingNameMatch(cur.variableDeclaration.name, target)) return true;
              } else if (
                (ts.isClassDeclaration(cur) || ts.isClassExpression(cur)) &&
                cur.name !== undefined &&
                cur.name.text === target
              ) {
                return true;
              } else if (
                (ts.isForStatement(cur) || ts.isForInStatement(cur) || ts.isForOfStatement(cur)) &&
                cur.initializer !== undefined &&
                ts.isVariableDeclarationList(cur.initializer)
              ) {
                for (const d of cur.initializer.declarations) {
                  if (isBindingNameMatch(d.name, target)) return true;
                }
              } else if (
                ts.isBlock(cur) ||
                ts.isSourceFile(cur) ||
                ts.isCaseClause(cur) ||
                ts.isDefaultClause(cur)
              ) {
                for (const st of cur.statements) {
                  if (ts.isVariableStatement(st)) {
                    for (const d of st.declarationList.declarations) {
                      if (isBindingNameMatch(d.name, target)) return true;
                    }
                  } else if (
                    (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) &&
                    st.name !== undefined &&
                    st.name.text === target
                  ) {
                    return true;
                  }
                }
              }
              cur = cur.parent;
            }
            return false;
          };
          const quasis: string[] = [n.head.text];
          const dynExprs: ts.Expression[] = [];
          let canPack = true;
          for (const sp of n.templateSpans) {
            let e: ts.Expression = sp.expression;
            let constStr: string | null = null;
            // W32-R4a: Unwrap unshadowed String(arg) inside packed templates (fmtSym coerces via String(v[i]))
            while (
              ts.isCallExpression(e) &&
              ts.isIdentifier(e.expression) &&
              e.expression.text === 'String' &&
              !isIdentShadowedAt(e, 'String')
            ) {
              if (e.arguments.length === 0) {
                constStr = '';
                break;
              }
              if (e.arguments.length === 1 && !ts.isSpreadElement(e.arguments[0]!)) {
                e = e.arguments[0]!;
                continue;
              }
              break;
            }
            if (constStr === null && (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e))) {
              constStr = e.text;
            } else if (
              constStr === null &&
              ts.isCallExpression(e) &&
              ts.isIdentifier(e.expression) &&
              e.arguments.length === 1 &&
              ts.isNumericLiteral(e.arguments[0]!)
            ) {
              const nm = e.expression.text;
              const idx = Number(e.arguments[0]!.text);
              if (sjTNames.has(nm) && idx >= 0 && idx < copyTable.length) {
                constStr = copyTable[idx]!;
              } else if (sjSNames.has(nm) && idx >= 0 && idx < shortCopyTable.length) {
                constStr = shortCopyTable[idx]!;
              }
            }
            if (constStr !== null) {
              quasis[quasis.length - 1] += constStr + sp.literal.text;
            } else if (
              ts.isBinaryExpression(e) &&
              e.operatorToken.kind === ts.SyntaxKind.CommaToken
            ) {
              canPack = false;
              break;
            } else {
              dynExprs.push(e);
              quasis.push(sp.literal.text);
            }
          }
          if (canPack) {
            if (dynExprs.length === 0) {
              const folded = quasis[0]!;
              if (isChunkCopyStringEligible(folded, role)) {
                pushItem(nextBlock, {
                  start: n.getStart(sf),
                  end: n.getEnd(),
                  value: folded,
                  kind: 'expr',
                });
                return;
              }
            } else {
              const totalQuasiChars = quasis.reduce((acc, q) => acc + q.length, 0);
              const rawLen = n.getEnd() - n.getStart(sf);
              const dynLen = dynExprs.reduce((acc, e) => acc + (e.getEnd() - e.getStart(sf)) + 1, 0);
              const estPackedLen = 5 + dynLen;
              if (totalQuasiChars >= 1 && rawLen >= estPackedLen + 1) {
                const objKey = JSON.stringify(quasis);
                pushItem(nextBlock, {
                  start: n.getStart(sf),
                  end: n.getEnd(),
                  value: '',
                  objValue: quasis,
                  objKey,
                  kind: 'tmpl',
                  spans: dynExprs.map((e) => [e.getStart(sf), e.getEnd()] as const),
                });
                for (const e of dynExprs) walk(e, nextBlock, nextSafe);
                return;
              }
            }
          }
        }
      }
      if (ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
        let p: ts.Node | undefined = n.parent;
        while (p !== undefined && !ts.isTemplateExpression(p)) p = p.parent;
        const isTagged =
          p !== undefined &&
          p.parent !== undefined &&
          ts.isTaggedTemplateExpression(p.parent) &&
          p.parent.template === p;
        if (!isTagged && isChunkCopyStringEligible(n.text, role)) {
          const rawStart = n.getStart(sf) + 1;
          const rawEnd = ts.isTemplateTail(n) ? n.getEnd() - 1 : n.getEnd() - 2;
          if (rawEnd > rawStart) {
            pushItem(nextBlock, { start: rawStart, end: rawEnd, value: n.text, kind: 'quasi' });
          }
          return;
        }
      }
    }
    ts.forEachChild(n, (c) => walk(c, nextBlock, nextSafe));
  };
  let passedMainHydrationBarrier = false;
  for (const st of sf.statements) {
    if (
      role === 'main' &&
      !passedMainHydrationBarrier &&
      ts.isExpressionStatement(st) &&
      ts.isAwaitExpression(st.expression)
    ) {
      passedMainHydrationBarrier = true;
      continue;
    }
    walk(st, null, passedMainHydrationBarrier);
  }
  return { sf, fnGroups, orphans, propAccesses, preHydrationNames, sjTNames, sjSNames };
}

function getBlockInsertOffset(blk: ts.Block, sf: ts.SourceFile): number {
  const first = blk.statements[0];
  if (
    first !== undefined &&
    ts.isExpressionStatement(first) &&
    ts.isStringLiteral(first.expression) &&
    (first.expression.text === 'use strict' || first.expression.text === 'use asm')
  ) {
    return first.getEnd();
  }
  return blk.getStart(sf) + 1;
}

type SeqWrapMode = 'block' | 'braces' | 'arrow-expr' | 'case-braces' | 'expr-iife';

interface SequentialBlockPlan {
  readonly block: ts.Node;
  readonly wrapMode: SeqWrapMode;
  readonly items: readonly ChunkCollectedItem[];
  readonly startOffset: number;
}

interface BlockSlotLayout {
  readonly row: readonly number[];
  readonly indexedMap: ReadonlyMap<number, number>;
  readonly seqPlans: readonly SequentialBlockPlan[];
  readonly seqItemToBlock: ReadonlyMap<ChunkCollectedItem, ts.Node>;
}

function isSimpleWrapStmt(n: ts.Node): boolean {
  return (
    ts.isReturnStatement(n) ||
    ts.isThrowStatement(n) ||
    ts.isExpressionStatement(n) ||
    ts.isIfStatement(n) ||
    ts.isForStatement(n) ||
    ts.isForInStatement(n) ||
    ts.isForOfStatement(n) ||
    ts.isWhileStatement(n) ||
    ts.isDoStatement(n) ||
    ts.isSwitchStatement(n) ||
    ts.isTryStatement(n)
  );
}

function canWrapExprAsArrowIife(expr: ts.Expression): boolean {
  const p = expr.parent;
  if (p !== undefined) {
    let up: ts.Node = p;
    while (ts.isParenthesizedExpression(up) && up.parent !== undefined) up = up.parent;
    const upParent = up.parent;
    if (
      upParent !== undefined &&
      ((ts.isCallExpression(upParent) && upParent.expression === up) ||
        (ts.isTaggedTemplateExpression(upParent) && upParent.tag === up) ||
        ts.isDeleteExpression(upParent))
    ) {
      return false;
    }
  }
  let unsafe = false;
  const walk = (n: ts.Node): void => {
    if (unsafe) return;
    if (n !== expr && isAstFunctionLike(n)) return;
    if (
      ts.isAwaitExpression(n) ||
      ts.isYieldExpression(n) ||
      n.kind === ts.SyntaxKind.SuperKeyword
    ) {
      unsafe = true;
      return;
    }
    ts.forEachChild(n, walk);
  };
  walk(expr);
  return !unsafe;
}

function isTerminatingCaseClause(n: ts.CaseClause | ts.DefaultClause): boolean {
  if (n.statements.length === 0) return false;
  if (n.statements.length === 1 && ts.isBlock(n.statements[0]!)) return false;
  const last = n.statements[n.statements.length - 1]!;
  if (
    ts.isReturnStatement(last) ||
    ts.isThrowStatement(last) ||
    ts.isBreakStatement(last) ||
    ts.isContinueStatement(last)
  ) {
    return true;
  }
  const cb = n.parent;
  if (cb !== undefined && ts.isCaseBlock(cb) && cb.clauses[cb.clauses.length - 1] === n) {
    return true;
  }
  return false;
}

function isSeqControlBarrier(n: ts.Node): boolean {
  return (
    ts.isIfStatement(n) ||
    ts.isSwitchStatement(n) ||
    ts.isTryStatement(n) ||
    ts.isForStatement(n) ||
    ts.isForInStatement(n) ||
    ts.isForOfStatement(n) ||
    ts.isWhileStatement(n) ||
    ts.isDoStatement(n) ||
    ts.isWithStatement(n) ||
    ts.isConditionalExpression(n) ||
    isAstFunctionLike(n) ||
    ts.isClassLike(n) ||
    ts.isBindingElement(n) ||
    isInAssignmentTarget(n) ||
    ts.isCaseClause(n) ||
    ts.isDefaultClause(n)
  );
}

function isShortCircuitOp(kind: ts.SyntaxKind): boolean {
  return (
    kind === ts.SyntaxKind.AmpersandAmpersandToken ||
    kind === ts.SyntaxKind.BarBarToken ||
    kind === ts.SyntaxKind.QuestionQuestionToken ||
    kind === ts.SyntaxKind.AmpersandAmpersandEqualsToken ||
    kind === ts.SyntaxKind.BarBarEqualsToken ||
    kind === ts.SyntaxKind.QuestionQuestionEqualsToken
  );
}

function findEnclosingStraightBlock(
  blk: ts.Block,
  sf: ts.SourceFile,
  start: number,
  end: number,
): { readonly node: ts.Node; readonly wrapMode: SeqWrapMode } | null {
  // Locate deepest AST node inside `blk` enclosing `[start, end]`.
  let deepest: ts.Node = blk;
  const descend = (n: ts.Node): void => {
    const ns = n.getStart(sf);
    const ne = n.getEnd();
    if (ns <= start && ne >= end) {
      deepest = n;
      ts.forEachChild(n, descend);
    }
  };
  ts.forEachChild(blk, descend);
  if (deepest === blk) return null;

  let cur: ts.Node = deepest;
  let allowBarrier = false;
  while (cur !== blk) {
    if (ts.isBlock(cur)) return { node: cur, wrapMode: 'block' };
    // W27-R4: Direct non-destructuring member assignment LHS (`obj.prop = rhs`, `obj[k] += rhs`, `obj.prop ??= rhs`)
    // evaluates strictly once left-to-right before `rhs` (ECMA-262 §13.15.2). Stepping to the enclosing
    // `BinaryExpression` without `allowBarrier` still blocks destructuring defaults (`[obj.p = 1] = a`)
    // and short-circuit/conditional contexts on the next iteration.
    const isDirectMemberAssignLhs =
      (ts.isPropertyAccessExpression(cur) || ts.isElementAccessExpression(cur)) &&
      cur.parent !== undefined &&
      ts.isBinaryExpression(cur.parent) &&
      cur.parent.left === cur &&
      cur.parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      cur.parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
    const isFlatBindingPropKey =
      cur.parent !== undefined &&
      ts.isBindingElement(cur.parent) &&
      cur.parent.propertyName === cur &&
      cur.parent.parent !== undefined &&
      ts.isObjectBindingPattern(cur.parent.parent) &&
      cur.parent.parent.parent !== undefined &&
      ts.isVariableDeclaration(cur.parent.parent.parent) &&
      cur.parent.parent.parent.name === cur.parent.parent &&
      cur.parent.parent.parent.initializer !== undefined &&
      cur.parent.parent.parent.parent !== undefined &&
      ts.isVariableDeclarationList(cur.parent.parent.parent.parent) &&
      cur.parent.parent.parent.parent.parent !== undefined &&
      ts.isVariableStatement(cur.parent.parent.parent.parent.parent);
    if (!allowBarrier && !isDirectMemberAssignLhs && !isFlatBindingPropKey && isSeqControlBarrier(cur)) return null;
    allowBarrier = isFlatBindingPropKey;
    if (
      ts.isOptionalChain(cur) ||
      ((ts.isCallExpression(cur) ||
        ts.isPropertyAccessExpression(cur) ||
        ts.isElementAccessExpression(cur)) &&
        cur.questionDotToken !== undefined)
    ) {
      return null;
    }
    // W30-R4: Unconditional base expression of an optional chain (`base?.prop`, `base?.[k]`, `base?.()`):
    // `base` always evaluates strictly once before nullish short-circuiting (ECMA-262 §13.3.9),
    // so step up to the outermost optional-chain node anchored by `base`.
    while (
      cur.parent !== undefined &&
      (ts.isOptionalChain(cur.parent) ||
        ((ts.isCallExpression(cur.parent) ||
          ts.isPropertyAccessExpression(cur.parent) ||
          ts.isElementAccessExpression(cur.parent)) &&
          cur.parent.questionDotToken !== undefined)) &&
      (ts.isCallExpression(cur.parent) ||
        ts.isPropertyAccessExpression(cur.parent) ||
        ts.isElementAccessExpression(cur.parent)) &&
      cur.parent.expression === cur
    ) {
      cur = cur.parent;
    }
    const parent = cur.parent;
    if (parent === undefined) return null;
    if (
      ts.isOptionalChain(parent) ||
      ((ts.isCallExpression(parent) ||
        ts.isPropertyAccessExpression(parent) ||
        ts.isElementAccessExpression(parent)) &&
        parent.questionDotToken !== undefined)
    ) {
      return null;
    }
    if (ts.isBinaryExpression(parent) && isShortCircuitOp(parent.operatorToken.kind) && parent.right === cur) {
      return ts.isExpression(cur) && canWrapExprAsArrowIife(cur)
        ? { node: cur, wrapMode: 'expr-iife' }
        : null;
    }
    if (ts.isArrowFunction(parent) && parent.body === cur && !ts.isBlock(cur)) {
      return { node: cur, wrapMode: 'arrow-expr' };
    }
    if ((ts.isCaseClause(parent) || ts.isDefaultClause(parent)) && parent.statements.includes(cur as ts.Statement)) {
      return isTerminatingCaseClause(parent) ? { node: parent, wrapMode: 'case-braces' } : null;
    }
    // W25-R4: Unconditional header/condition expressions execute strictly once in the enclosing context.
    // Step to `parent` with `allowBarrier = true` so `parent` is still validated against its own parent
    // (e.g., short-circuit RHS `a ??= (cond ? 1 : 2)`, outer ternary branch, or non-wrapping `if`).
    if (ts.isIfStatement(parent)) {
      if (parent.expression === cur) {
        cur = parent;
        allowBarrier = true;
        continue;
      }
      if ((parent.thenStatement === cur || parent.elseStatement === cur) && isSimpleWrapStmt(cur)) {
        return { node: cur, wrapMode: 'braces' };
      }
      return null;
    }
    if (ts.isConditionalExpression(parent)) {
      if (parent.condition === cur) {
        cur = parent;
        allowBarrier = true;
        continue;
      }
      return ts.isExpression(cur) && canWrapExprAsArrowIife(cur)
        ? { node: cur, wrapMode: 'expr-iife' }
        : null;
    }
    if (ts.isSwitchStatement(parent)) {
      if (parent.expression === cur) {
        cur = parent;
        allowBarrier = true;
        continue;
      }
      return null;
    }
    if (ts.isForStatement(parent)) {
      if (parent.initializer === cur) {
        cur = parent;
        allowBarrier = true;
        continue;
      }
      if ((parent.condition === cur || parent.incrementor === cur) && ts.isExpression(cur) && canWrapExprAsArrowIife(cur)) {
        return { node: cur, wrapMode: 'expr-iife' };
      }
      if (parent.statement === cur && isSimpleWrapStmt(cur)) {
        return { node: cur, wrapMode: 'braces' };
      }
      return null;
    }
    if (ts.isForOfStatement(parent) || ts.isForInStatement(parent)) {
      if (parent.expression === cur) {
        cur = parent;
        allowBarrier = true;
        continue;
      }
      if (parent.statement === cur && isSimpleWrapStmt(cur)) {
        return { node: cur, wrapMode: 'braces' };
      }
      return null;
    }
    if (ts.isWhileStatement(parent) || ts.isDoStatement(parent)) {
      if (parent.expression === cur && ts.isExpression(cur) && canWrapExprAsArrowIife(cur)) {
        return { node: cur, wrapMode: 'expr-iife' };
      }
      if (parent.statement === cur && isSimpleWrapStmt(cur)) {
        return { node: cur, wrapMode: 'braces' };
      }
      return null;
    }
    cur = parent;
  }
  return { node: blk, wrapMode: 'block' };
}

function isCursorFusedItem(it: ChunkCollectedItem, role: ChunkCopyRole): boolean {
  if (role === 'occt' || it.spans === undefined || it.spans.length === 0) return false;
  if (
    it.kind === 'obj-keys' ||
    it.kind === 'obj-keys-spread' ||
    it.kind === 'tmpl' ||
    it.kind === 'prop-read' ||
    it.kind === 'tern-prim' ||
    it.kind === 'qq-prim' ||
    it.kind === 'eq-prim' ||
    it.kind === 'neq-prim' ||
    it.kind === 'chain-read' ||
    it.kind === 'opt-read' ||
    it.kind === 'method-call' ||
    it.kind === 'method-call-0' ||
    it.kind === 'prop-write' ||
    it.kind === 'prop-write-lit' ||
    it.kind === 'prop-eq' ||
    it.kind === 'prop-neq' ||
    it.kind === 'prop-qq' ||
    it.kind === 'chain-method' ||
    it.kind === 'chain-method-0'
  ) {
    return true;
  }
  return false;
}

/**
 * Deterministic block slot planner (`W18-R4` / `W25-R4` / `W26-R4` / `W29-R4`):
 * Packs AST-proven strictly straight-line per-block runs into zero-entropy sub-array cursors
 * (`_i(_)` when the entire block is a single straight-line run, or `_i(_[0])`, `_i(_[1])`, ...
 * at the front of `row`), ordered in exact ECMA-262 evaluation order (post-order `end` for
 * cursor-fused `q(...v)`/`q.t(...v)` calls, pre-order `start` for direct `q()` reads),
 * with frequency-ordered non-straight-line indexed items right after.
 */
function planBlockSlotLayout(
  blk: ts.Block,
  items: readonly ChunkCollectedItem[],
  itemIds: readonly number[],
  sf: ts.SourceFile,
  role: ChunkCopyRole,
  resolveSubArrayId?: (ids: readonly number[]) => number | undefined,
  outerTail = false,
): BlockSlotLayout {
  const minSeqSub = 3;
  const byBlock = new Map<ts.Node, { wrapMode: SeqWrapMode; entries: { item: ChunkCollectedItem; id: number }[] }>();
  const nonSeq: { item: ChunkCollectedItem; id: number }[] = [];

  if (role !== 'occt') {
    for (let i = 0; i < items.length; i++) {
      const it = items[i]!;
      const id = itemIds[i]!;
      const target = findEnclosingStraightBlock(blk, sf, it.start, it.end);
      if (target !== null) {
        let bucket = byBlock.get(target.node);
        if (bucket === undefined) {
          bucket = { wrapMode: target.wrapMode, entries: [] };
          byBlock.set(target.node, bucket);
        }
        bucket.entries.push({ item: it, id });
      } else {
        nonSeq.push({ item: it, id });
      }
    }
  } else {
    for (let i = 0; i < items.length; i++) {
      nonSeq.push({ item: items[i]!, id: itemIds[i]! });
    }
  }

  const qualBlocks: { block: ts.Node; wrapMode: SeqWrapMode; entries: { item: ChunkCollectedItem; id: number }[] }[] = [];
  for (const [b, bucket] of byBlock.entries()) {
    bucket.entries.sort((a, c) => {
      const aBind = a.item.bindingEvalPos;
      const cBind = c.item.bindingEvalPos;
      const aFused = aBind === undefined && isCursorFusedItem(a.item, role);
      const cFused = cBind === undefined && isCursorFusedItem(c.item, role);
      const aPos = aBind !== undefined ? aBind : aFused ? a.item.end : a.item.start;
      const cPos = cBind !== undefined ? cBind : cFused ? c.item.end : c.item.start;
      if (aPos !== cPos) return aPos - cPos;
      // Exact ECMA-262 phase ordering at identical byte offset `P`:
      //   phase 0: cursor-fused call ending at `P` (finishes evaluating expression ending at `P`)
      //   phase 1: flat `const { [q()]: x } = init` binding keys (evaluate right after `init` ends at `P`)
      //   phase 2: non-fused expression starting at `P` (e.g. `q(...)[q()]` or next statement)
      const aPhase = aFused ? 0 : aBind !== undefined ? 1 : 2;
      const cPhase = cFused ? 0 : cBind !== undefined ? 1 : 2;
      if (aPhase !== cPhase) return aPhase - cPhase;
      if (aFused) return c.item.start - a.item.start;
      return a.item.start - c.item.start || a.item.end - c.item.end;
    });
    const needed =
      b === blk
        ? items.length === 1
          ? 1
          : 2
        : 2;
    if (bucket.entries.length >= needed) {
      qualBlocks.push({ block: b, wrapMode: bucket.wrapMode, entries: bucket.entries });
    } else {
      for (const e of bucket.entries) nonSeq.push(e);
    }
  }
  qualBlocks.sort((a, b) => a.block.getStart(sf) - b.block.getStart(sf));

  const seqPlans: SequentialBlockPlan[] = [];
  const seqItemToBlock = new Map<ChunkCollectedItem, ts.Node>();

  // Fast path: entire block is a single straight-line sequential run (`let p = _i(_)`).
  if (qualBlocks.length === 1 && nonSeq.length === 0 && qualBlocks[0]!.block === blk) {
    const qb = qualBlocks[0]!;
    const row: number[] = [];
    const seqItems: ChunkCollectedItem[] = [];
    for (const e of qb.entries) {
      row.push(e.id);
      seqItems.push(e.item);
      seqItemToBlock.set(e.item, qb.block);
    }
    seqPlans.push({
      block: qb.block,
      wrapMode: qb.wrapMode,
      items: seqItems,
      startOffset: -1,
    });
    return { row, indexedMap: new Map(), seqPlans, seqItemToBlock };
  }

  // Sub-array cursor path (`W30-R4` frequency-prioritized layout):
  // Keep `outerSp` (`qb.block === blk`) at slot 0 so `useBothCursor` (`_y`) elides `_.a` entirely,
  // then place high-frequency (`count >= 2`) non-seq items right after so hot repeated lookups use
  // single-char Huffman-dominant `_.a`/`_.b`/`_.c` and never spill past slot 54, followed by
  // once-referenced sub-arrays and single-use non-seq items.
  const row: number[] = [];
  const pendingSubs: {
    readonly qb: (typeof qualBlocks)[number];
    readonly subId: number;
  }[] = [];
  let outerSub: { readonly qb: (typeof qualBlocks)[number]; readonly subId: number } | null = null;
  for (const qb of qualBlocks) {
    const subId = resolveSubArrayId?.(qb.entries.map((e) => e.id));
    if (subId !== undefined) {
      if (qb.block === blk && outerSub === null) {
        outerSub = { qb, subId };
      } else {
        pendingSubs.push({ qb, subId });
      }
    } else {
      for (const e of qb.entries) nonSeq.push(e);
    }
  }
  const emitSeqSub = (entry: { readonly qb: (typeof qualBlocks)[number]; readonly subId: number }): void => {
    const slot = row.length;
    row.push(entry.subId);
    const seqItems: ChunkCollectedItem[] = [];
    for (const e of entry.qb.entries) {
      seqItems.push(e.item);
      seqItemToBlock.set(e.item, entry.qb.block);
    }
    seqPlans.push({
      block: entry.qb.block,
      wrapMode: entry.qb.wrapMode,
      items: seqItems,
      startOffset: slot,
    });
  };
  if (outerSub !== null && !outerTail) emitSeqSub(outerSub);

  const freq = new Map<number, number>();
  const firstPos = new Map<number, number>();
  for (const e of nonSeq) {
    freq.set(e.id, (freq.get(e.id) ?? 0) + 1);
    if (!firstPos.has(e.id)) firstPos.set(e.id, e.item.start);
  }
  const indexedMap = new Map<number, number>();
  const hotCut = role === 'main' ? 2 : Number.MAX_SAFE_INTEGER;
  const sortedHot = [...freq.entries()]
    .filter(([, count]) => count >= hotCut)
    .sort((a, b) => b[1] - a[1]);
  for (const [id] of sortedHot) {
    indexedMap.set(id, row.length);
    row.push(id);
  }
  // W34-R4: Source-order monotonic interleaving of sub-array slots and remaining non-seq slots
  // reduces Brotli context-model entropy (`_.d, _.e, _.f, ...`) with 0 B JSON growth and 0 runtime cost.
  const tailMerged: (
    | { readonly kind: 'sub'; readonly pos: number; readonly ps: (typeof pendingSubs)[number] }
    | { readonly kind: 'id'; readonly pos: number; readonly id: number }
  )[] = [
    ...pendingSubs.map((ps) => ({ kind: 'sub' as const, pos: ps.qb.block.getStart(sf), ps })),
    ...[...firstPos.entries()]
      .filter(([id]) => !indexedMap.has(id))
      .map(([id, pos]) => ({ kind: 'id' as const, pos, id })),
  ];
  tailMerged.sort((a, b) => a.pos - b.pos);
  for (const entry of tailMerged) {
    if (entry.kind === 'sub') {
      emitSeqSub(entry.ps);
    } else {
      indexedMap.set(entry.id, row.length);
      row.push(entry.id);
    }
  }
  // Place `outerSub` at the tail (`a.at(-1)`) for `_Y`-eligible top-level functions so slot 0 (`_.a`)
  // is freed for the highest-frequency body slot, while keeping `_.a` for class/direct blocks (`W33-R4g`).
  if (outerSub !== null && outerTail) emitSeqSub(outerSub);

  return { row, indexedMap, seqPlans, seqItemToBlock };
}

interface WrappedFnUnit {
  readonly kind: 'fn';
  readonly stmt: ts.FunctionDeclaration;
  readonly name: string;
  readonly block: ts.Block;
  readonly canArrow: boolean;
  readonly isAsync: boolean;
  readonly isGen: boolean;
}

interface WrappedVarArrowUnit {
  readonly kind: 'var-arrow';
  readonly arrow: ts.ArrowFunction;
  readonly name: string;
  readonly block: ts.Block;
  readonly isAsync: boolean;
}

interface WrappedClsUnit {
  readonly kind: 'cls';
  readonly stmt: ts.ClassDeclaration;
  readonly name: string;
  readonly blocks: readonly ts.Block[];
}

interface PlainArrowUnit {
  readonly stmt: ts.FunctionDeclaration;
  readonly name: string;
  readonly isAsync: boolean;
}

const SINGLE_CHAR_V_POOL: readonly string[] = [
  '_', 'J', 'K', 'X', 'W', 'Y', 'G', 'Z', 'U', 'V', 'H', 'B', 'Q', '$', 'q',
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm',
  'n', 'o', 'p', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  'A', 'C', 'D', 'E', 'F', 'I', 'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T',
];

const SINGLE_CHAR_P_POOL: readonly string[] = [
  'q', 'j', 'z', 'Q', 'Z', 'J', 'K', 'X', 'W', 'Y', 'G', 'U', 'V', 'H', 'B', '$',
  'v', 'w', 'p', 'y', 'x', 'g', 'h', 'k', 'm', 'n', 'r', 's',
  'a', 'b', 'c', 'd', 'e', 'f', 'i', 'l', 'o', 't', 'u',
  'A', 'C', 'D', 'E', 'F', 'I', 'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T', '_', '$p', '_p',
];

function usesFunctionSpecialBindings(
  fn: ts.FunctionDeclaration | ts.FunctionExpression | ts.ArrowFunction,
): boolean {
  if (fn.body === undefined) return true;
  let found = false;
  const walk = (n: ts.Node): void => {
    if (found) return;
    if (
      n !== fn &&
      (ts.isFunctionDeclaration(n) ||
        ts.isFunctionExpression(n) ||
        ts.isMethodDeclaration(n) ||
        ts.isConstructorDeclaration(n) ||
        ts.isGetAccessorDeclaration(n) ||
        ts.isSetAccessorDeclaration(n))
    ) {
      return;
    }
    if (n.kind === ts.SyntaxKind.ThisKeyword || n.kind === ts.SyntaxKind.SuperKeyword) {
      found = true;
      return;
    }
    if (ts.isMetaProperty(n) && n.keywordToken === ts.SyntaxKind.NewKeyword) {
      found = true;
      return;
    }
    if (ts.isIdentifier(n) && n.text === 'arguments') {
      const p = n.parent;
      const isPropName =
        (ts.isPropertyAccessExpression(p) && p.name === n) ||
        (ts.isPropertyAssignment(p) && p.name === n);
      if (!isPropName) {
        found = true;
        return;
      }
    }
    ts.forEachChild(n, walk);
  };
  for (const p of fn.parameters) {
    walk(p);
  }
  walk(fn.body);
  return found;
}

/**
 * Deterministic cold-only zero-entropy block-wrapping planner (`W26-R4`):
 * Shared identically by Pass 1 (`collectChunkCopyBlocks`) and Pass 2 (`optimizeChunkWithCopyBlocks`)
 * so top-level non-exported, hoist-safe functions (`_v`) and classes (`_w`) bind their block rows
 * sequentially without 3–4 digit `_B[bid]` integer entropy while preserving exact JS semantics,
 * hoisting safety, `this`/`arguments`/`new`/`extends` fidelity, and all `e8c435e` hot-path guards.
 */
function planChunkBlockWrapping(
  sf: ts.SourceFile,
  code: string,
  role: ChunkCopyRole,
  qualifyingBlocks: ReadonlySet<ts.Block>,
  preHydrationNames: ReadonlySet<string>,
  singleItemBlocks?: ReadonlySet<ts.Block>,
): {
  readonly wrappedUnits: readonly (WrappedFnUnit | WrappedVarArrowUnit | WrappedClsUnit)[];
  readonly wrappedBlockSet: ReadonlySet<ts.Block>;
  readonly plainArrows: readonly PlainArrowUnit[];
} {
  if (role === 'occt') {
    return { wrappedUnits: [], wrappedBlockSet: new Set(), plainArrows: [] };
  }
  const newOrProtoTargets = new Set<string>();
  const walkTargets = (n: ts.Node): void => {
    if (ts.isNewExpression(n) && ts.isIdentifier(n.expression)) {
      newOrProtoTargets.add(n.expression.text);
    } else if (
      ts.isPropertyAccessExpression(n) &&
      ts.isIdentifier(n.expression) &&
      n.name.text === 'prototype'
    ) {
      newOrProtoTargets.add(n.expression.text);
    } else if (ts.isHeritageClause(n) && n.token === ts.SyntaxKind.ExtendsKeyword) {
      for (const t of n.types) {
        if (ts.isIdentifier(t.expression)) {
          newOrProtoTargets.add(t.expression.text);
        }
      }
    }
    ts.forEachChild(n, walkTargets);
  };
  walkTargets(sf);

  // Pre-map all top-level Function/Class/Variable declarations so eager references propagate via
  // transitive BFS closure (`a() -> b()`, `[1].map(x => A(x)) -> B`, `[1].map(A) -> B`, post-await `boot() -> helper()`).
  const topDecls = new Map<string, ts.Node>();
  for (const st of sf.statements) {
    if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name !== undefined) {
      topDecls.set(st.name.text, st);
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (ts.isIdentifier(d.name)) topDecls.set(d.name.text, d);
      }
    }
  }
  const declRefsCache = new Map<string, readonly string[]>();
  const getDeclRefs = (name: string): readonly string[] => {
    const cached = declRefsCache.get(name);
    if (cached !== undefined) return cached;
    const decl = topDecls.get(name);
    if (decl === undefined) {
      declRefsCache.set(name, []);
      return [];
    }
    const refs = new Set<string>();
    const scanDecl = (n: ts.Node): void => {
      if (ts.isIdentifier(n)) {
        const p = n.parent;
        const isNonRef =
          (ts.isPropertyAccessExpression(p) && p.name === n) ||
          (ts.isPropertyAssignment(p) && p.name === n) ||
          (ts.isVariableDeclaration(p) && p.name === n) ||
          (ts.isFunctionDeclaration(p) && p.name === n) ||
          (ts.isClassDeclaration(p) && p.name === n) ||
          (ts.isMethodDeclaration(p) && p.name === n) ||
          (ts.isParameter(p) && p.name === n);
        if (!isNonRef && topDecls.has(n.text)) refs.add(n.text);
      }
      ts.forEachChild(n, scanDecl);
    };
    scanDecl(decl);
    const arr = [...refs];
    declRefsCache.set(name, arr);
    return arr;
  };

  const collectEagerRefs = (n: ts.Node, out: Set<string>): void => {
    if (isAstFunctionLike(n)) {
      if (isAstIife(n) || isAstEagerTopLevelCallback(n)) {
        ts.forEachChild(n, (c) => collectEagerRefs(c, out));
      }
      return;
    }
    if (ts.isClassLike(n)) {
      if (n.heritageClauses !== undefined) {
        for (const hc of n.heritageClauses) collectEagerRefs(hc, out);
      }
      for (const m of n.members) {
        if (ts.isClassStaticBlockDeclaration(m)) {
          collectEagerRefs(m, out);
        } else if (
          ts.isPropertyDeclaration(m) &&
          m.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.StaticKeyword) === true &&
          m.initializer !== undefined
        ) {
          collectEagerRefs(m.initializer, out);
        }
      }
      return;
    }
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isNonRef =
        (ts.isPropertyAccessExpression(p) && p.name === n) ||
        (ts.isPropertyAssignment(p) && p.name === n) ||
        (ts.isVariableDeclaration(p) && p.name === n) ||
        (ts.isFunctionDeclaration(p) && p.name === n) ||
        (ts.isClassDeclaration(p) && p.name === n);
      if (!isNonRef) out.add(n.text);
    }
    ts.forEachChild(n, (c) => collectEagerRefs(c, out));
  };

  const propagateEagerRefs = (st: ts.Node, eagerRefsBefore: Set<string>): void => {
    const seeds = new Set<string>();
    collectEagerRefs(st, seeds);
    const bfs: string[] = [];
    for (const s of seeds) {
      if (!eagerRefsBefore.has(s)) {
        eagerRefsBefore.add(s);
        bfs.push(s);
      }
    }
    while (bfs.length > 0) {
      const cur = bfs.shift()!;
      for (const next of getDeclRefs(cur)) {
        if (!eagerRefsBefore.has(next)) {
          eagerRefsBefore.add(next);
          bfs.push(next);
        }
      }
    }
  };

  const eagerRefsBefore = new Set<string>();
  const wrappedUnits: (WrappedFnUnit | WrappedVarArrowUnit | WrappedClsUnit)[] = [];
  const wrappedBlockSet = new Set<ts.Block>();
  const plainArrows: PlainArrowUnit[] = [];

  for (const st of sf.statements) {
    const isExported =
      ts.canHaveModifiers(st) &&
      ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true;
    if (ts.isFunctionDeclaration(st) && st.name !== undefined && st.body !== undefined && !isExported) {
      const name = st.name.text;
      const isHoistUnsafe = eagerRefsBefore.has(name) || preHydrationNames.has(name);
      if (!isHoistUnsafe) {
        const isAsync =
          ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) === true;
        const isGen = st.asteriskToken !== undefined;
        const canArrow = !isGen && !newOrProtoTargets.has(name) && !usesFunctionSpecialBindings(st);
        if (qualifyingBlocks.has(st.body) && (canArrow || singleItemBlocks?.has(st.body) !== true)) {
          wrappedUnits.push({ kind: 'fn', stmt: st, name, block: st.body, canArrow, isAsync, isGen });
          wrappedBlockSet.add(st.body);
          continue;
        }
        if (
          canArrow &&
          !hasBootstrapMarker(st, code, sf) &&
          !(role === 'main' && code.slice(st.body.getStart(sf), st.body.getEnd()).includes('.intersectTriangle('))
        ) {
          plainArrows.push({ stmt: st, name, isAsync });
          continue;
        }
      }
    } else if (ts.isClassDeclaration(st) && st.name !== undefined && !isExported) {
      const name = st.name.text;
      if (!preHydrationNames.has(name) && !eagerRefsBefore.has(name)) {
        const clsBlocks: ts.Block[] = [];
        const walkCls = (n: ts.Node): void => {
          if (ts.isBlock(n) && qualifyingBlocks.has(n)) {
            clsBlocks.push(n);
            return;
          }
          ts.forEachChild(n, walkCls);
        };
        walkCls(st);
        if (clsBlocks.length >= 1) {
          wrappedUnits.push({ kind: 'cls', stmt: st, name, blocks: clsBlocks });
          for (const b of clsBlocks) wrappedBlockSet.add(b);
        }
      }
      propagateEagerRefs(st, eagerRefsBefore);
      continue;
    } else if (ts.isVariableStatement(st) && !isExported) {
      for (const decl of st.declarationList.declarations) {
        if (
          ts.isIdentifier(decl.name) &&
          decl.initializer !== undefined &&
          ts.isArrowFunction(decl.initializer) &&
          ts.isBlock(decl.initializer.body) &&
          qualifyingBlocks.has(decl.initializer.body)
        ) {
          const name = decl.name.text;
          if (!eagerRefsBefore.has(name) && !preHydrationNames.has(name) && !usesFunctionSpecialBindings(decl.initializer)) {
            const isAsync =
              ts.getModifiers(decl.initializer)?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) === true;
            wrappedUnits.push({
              kind: 'var-arrow',
              arrow: decl.initializer,
              name,
              block: decl.initializer.body,
              isAsync,
            });
            wrappedBlockSet.add(decl.initializer.body);
          }
        }
      }
    }
    propagateEagerRefs(st, eagerRefsBefore);
  }
  return { wrappedUnits, wrappedBlockSet, plainArrows };
}

/**
 * Collect deterministic per-function `chunkCopyBlocks` and any newly captured strings (`>= 4` chars)
 * from a minified Vite chunk (`W15-R1`).
 */
export function collectChunkCopyBlocks(
  fileName: string,
  code: string,
  role: ChunkCopyRole,
  tables: {
    readonly copyTable: readonly string[];
    readonly shortCopyTable: readonly string[];
    readonly tinyCopyTable: readonly string[];
  },
): {
  readonly copyTable: string[];
  readonly shortCopyTable: string[];
  readonly tinyCopyTable: string[];
  readonly data: ChunkCopyBlocksData;
} {
  const copyTable = [...tables.copyTable];
  const shortCopyTable = [...tables.shortCopyTable];
  const tinyCopyTable = [...tables.tinyCopyTable];
  const copySet = new Set(copyTable);
  const shortSet = new Set(shortCopyTable);
  const tinySet = new Set(tinyCopyTable);

  const { sf, fnGroups, orphans, propAccesses, preHydrationNames, sjTNames, sjSNames } = scanChunkCopyItems(
    fileName,
    code,
    role,
    copyTable,
    shortCopyTable,
  );
  const objs: unknown[] = [];
  type ObjPoolTag = 'd' | 'f' | 'o' | 't' | 'n' | 'e' | 'c' | 'q' | 'w' | 'm' | 'pe' | 'pq' | 'pw' | 'cm';
  const objPools: ObjPoolTag[] = [];
  const objKeyToNegId = new Map<string, number>();
  const itemPool = (it: ChunkCollectedItem): ObjPoolTag =>
    role === 'occt'
      ? 'd'
      : it.kind === 'tmpl'
        ? 'f'
        : it.kind === 'obj-keys' || it.kind === 'obj-keys-spread'
          ? 'o'
          : it.kind === 'tern-prim'
            ? 't'
            : it.kind === 'qq-prim'
              ? 'n'
              : it.kind === 'eq-prim' || it.kind === 'neq-prim'
                ? 'e'
                : it.kind === 'chain-read'
                  ? 'c'
                  : it.kind === 'opt-read'
                    ? 'q'
                    : it.kind === 'prop-write'
                      ? 'w'
                      : it.kind === 'method-call-0'
                        ? 'm'
                        : it.kind === 'prop-eq' || it.kind === 'prop-neq'
                          ? 'pe'
                          : it.kind === 'prop-qq'
                            ? 'pq'
                            : it.kind === 'prop-write-lit'
                              ? 'pw'
                              : it.kind === 'chain-method' || it.kind === 'chain-method-0'
                                ? 'cm'
                                : 'd';
  const itemObjLookupKey = (it: ChunkCollectedItem): string =>
    role === 'occt' ? it.objKey! : `${itemPool(it)}:${it.objKey!}`;
  const ensureString = (s: string): void => {
    if (s.length >= 12) {
      if (!copySet.has(s)) {
        copySet.add(s);
        copyTable.push(s);
      }
    } else if (s.length >= 6) {
      if (!shortSet.has(s)) {
        shortSet.add(s);
        shortCopyTable.push(s);
      }
    } else if (s.length >= 4) {
      if (!tinySet.has(s)) {
        tinySet.add(s);
        tinyCopyTable.push(s);
      }
    }
  };
  const ensureItem = (it: ChunkCollectedItem): void => {
    if (it.objKey !== undefined) {
      if (
        (it.kind === 'qq-prim' || it.kind === 'eq-prim' || it.kind === 'neq-prim') &&
        typeof it.objValue === 'string' &&
        it.objValue.length >= 4
      ) {
        ensureString(it.objValue);
      } else if (
        (it.kind === 'tern-prim' ||
          it.kind === 'chain-read' ||
          it.kind === 'opt-read' ||
          it.kind === 'prop-write' ||
          it.kind === 'method-call-0' ||
          it.kind === 'prop-write-lit' ||
          it.kind === 'prop-eq' ||
          it.kind === 'prop-neq' ||
          it.kind === 'prop-qq' ||
          it.kind === 'chain-method' ||
          it.kind === 'chain-method-0' ||
          it.kind === 'obj-keys') &&
        Array.isArray(it.objValue)
      ) {
        for (const el of it.objValue) {
          if (typeof el === 'string' && el.length >= 4) ensureString(el);
        }
      }
      const pk = itemObjLookupKey(it);
      if (!objKeyToNegId.has(pk)) {
        const negId = -(objs.length + 1);
        objKeyToNegId.set(pk, negId);
        objs.push(it.objValue);
        objPools.push(itemPool(it));
      }
      return;
    }
    ensureString(it.value);
  };
  for (const items of fnGroups.values()) {
    for (const it of items) ensureItem(it);
  }
  for (const it of orphans) ensureItem(it);
  for (const pa of propAccesses) ensureString(pa.name);

  const allStrings: string[] = [...copyTable, ...shortCopyTable, ...tinyCopyTable];
  const allMap = new Map<string, number>();
  for (let i = 0; i < allStrings.length; i++) allMap.set(allStrings[i]!, i);

  const rawObjCount = objs.length;
  const rawSubs: number[][] = [];
  const subKeyToTempId = new Map<string, number>();

  const itemToId = (it: ChunkCollectedItem): number | undefined =>
    it.objKey !== undefined ? objKeyToNegId.get(itemObjLookupKey(it)) : allMap.get(it.value);
  const resolveSubArrayId = (ids: readonly number[]): number => {
    const k = ids.join(',');
    let neg = subKeyToTempId.get(k);
    if (neg === undefined) {
      neg = -(rawObjCount + rawSubs.length + 1);
      subKeyToTempId.set(k, neg);
      rawSubs.push([...ids]);
    }
    return neg;
  };

  const minCount = 2;
  const blocks: number[][] = [];
  const blockSigSet = new Set<string>();
  const singleFreq = new Map<number, number>();
  const layoutByBlock = new Map<ts.Block, BlockSlotLayout>();

  const isTopLevelNonExportedFnBlock = (blk: ts.Block): boolean => {
    if (role === 'occt' || blk.parent === undefined) return false;
    if (
      ts.isFunctionDeclaration(blk.parent) &&
      blk.parent.parent === sf &&
      blk.parent.name !== undefined &&
      blk.parent.asteriskToken === undefined &&
      !(ts.getModifiers(blk.parent)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true) &&
      !usesFunctionSpecialBindings(blk.parent)
    ) {
      return true;
    }
    if (
      ts.isArrowFunction(blk.parent) &&
      blk.parent.parent !== undefined &&
      ts.isVariableDeclaration(blk.parent.parent) &&
      ts.isIdentifier(blk.parent.parent.name) &&
      blk.parent.parent.initializer === blk.parent &&
      blk.parent.parent.parent !== undefined &&
      ts.isVariableDeclarationList(blk.parent.parent.parent) &&
      blk.parent.parent.parent.parent !== undefined &&
      ts.isVariableStatement(blk.parent.parent.parent.parent) &&
      blk.parent.parent.parent.parent.parent === sf &&
      !(
        ts.getModifiers(blk.parent.parent.parent.parent)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true
      ) &&
      !usesFunctionSpecialBindings(blk.parent)
    ) {
      return true;
    }
    return false;
  };

  const isSingleMixedObjTopFn = (blk: ts.Block, items: readonly ChunkCollectedItem[]): boolean =>
    role !== 'occt' &&
    items.length === 1 &&
    items[0]!.kind === 'obj-keys' &&
    blk.parent !== undefined &&
    ts.isFunctionDeclaration(blk.parent) &&
    blk.parent.parent === sf &&
    blk.parent.name !== undefined &&
    blk.parent.asteriskToken === undefined &&
    !(ts.getModifiers(blk.parent)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true) &&
    usesFunctionSpecialBindings(blk.parent);

  for (const [blk, items] of fnGroups.entries()) {
    if (
      items.length >= minCount ||
      (items.length === 1 && (isTopLevelNonExportedFnBlock(blk) || isSingleMixedObjTopFn(blk, items)))
    ) {
      const mappedIds: number[] = [];
      let allMapped = true;
      for (const it of items) {
        const id = itemToId(it);
        if (id === undefined) {
          allMapped = false;
          break;
        }
        mappedIds.push(id);
      }
      if (allMapped) {
        const layout = planBlockSlotLayout(
          blk,
          items,
          mappedIds,
          sf,
          role,
          resolveSubArrayId,
          isTopLevelNonExportedFnBlock(blk),
        );
        if (layout.row.length > 0) {
          layoutByBlock.set(blk, layout);
          continue;
        }
      }
    }
    for (const it of items) {
      const id = itemToId(it);
      if (id !== undefined) singleFreq.set(id, (singleFreq.get(id) ?? 0) + 1);
    }
  }

  const qualifyingSet = new Set(layoutByBlock.keys());
  const singleItemBlocks = new Set<ts.Block>();
  for (const blk of qualifyingSet) {
    const grp = fnGroups.get(blk);
    if ((grp?.length ?? 0) < minCount && !(grp !== undefined && isSingleMixedObjTopFn(blk, grp))) {
      singleItemBlocks.add(blk);
    }
  }
  const { wrappedUnits, wrappedBlockSet } = planChunkBlockWrapping(
    sf,
    code,
    role,
    qualifyingSet,
    preHydrationNames,
    singleItemBlocks,
  );
  // 1. Emit sequential `_v`/`_w` block rows in exact module-evaluation source order (`0 .. seqCount-1`).
  for (const unit of wrappedUnits) {
    const blks = unit.kind === 'cls' ? unit.blocks : [unit.block];
    for (const blk of blks) {
      const layout = layoutByBlock.get(blk)!;
      blocks.push([...layout.row]);
      blockSigSet.add(layout.row.join(','));
    }
  }
  // 2. Append deduplicated rows for any remaining direct `_B[bid]` blocks (excluding unwrapped 1-item blocks).
  for (const [blk, layout] of layoutByBlock.entries()) {
    if (wrappedBlockSet.has(blk)) continue;
    const blkItems = fnGroups.get(blk)!;
    if (blkItems.length < minCount) {
      for (const it of blkItems) {
        const id = itemToId(it);
        if (id !== undefined) singleFreq.set(id, (singleFreq.get(id) ?? 0) + 1);
      }
      continue;
    }
    const sig = layout.row.join(',');
    if (!blockSigSet.has(sig)) {
      blockSigSet.add(sig);
      blocks.push([...layout.row]);
    }
  }
  for (const it of orphans) {
    const id = itemToId(it);
    if (id !== undefined) singleFreq.set(id, (singleFreq.get(id) ?? 0) + 1);
  }
  const singles = [...singleFreq.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const propFreq = new Map<number, number>();
  for (const pa of propAccesses) {
    const id = allMap.get(pa.name);
    if (id !== undefined) propFreq.set(id, (propFreq.get(id) ?? 0) + 1);
  }
  const props = [...propFreq.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);

  // W27-R4: Prune dead unreferenced `.o` / `.s` entries and emit topologically ordered `d.s: number[][]`.
  const reachableObjIdx = new Set<number>();
  const reachableSubIdx = new Set<number>();
  const markReachable = (id: number): void => {
    if (id >= 0) return;
    const pos = -id - 1;
    if (pos < rawObjCount) {
      reachableObjIdx.add(pos);
      return;
    }
    const sIdx = pos - rawObjCount;
    if (reachableSubIdx.has(sIdx)) return;
    reachableSubIdx.add(sIdx);
    for (const childId of rawSubs[sIdx]!) markReachable(childId);
  };
  for (const row of blocks) {
    for (const id of row) markReachable(id);
  }
  for (const id of singles) markReachable(id);

  const oldIdToNewId = new Map<number, number>();
  const rawObjsBucket: { readonly oldId: number; readonly val: unknown }[] = [];
  const tmplObjsBucket: { readonly oldId: number; readonly val: unknown }[] = [];
  const objkObjsBucket: { readonly oldId: number; readonly val: unknown }[] = [];
  const ternObjsBucket: { readonly oldId: number; readonly val: unknown }[] = [];
  const qqObjsBucket: { readonly oldId: number; readonly val: unknown }[] = [];
  const eqObjsBucket: { readonly oldId: number; readonly val: unknown }[] = [];
  const peObjsBucket: { readonly oldId: number; readonly val: unknown }[] = [];
  const pqObjsBucket: { readonly oldId: number; readonly val: unknown }[] = [];
  const pwObjsBucket: { readonly oldId: number; readonly val: unknown }[] = [];
  const rawPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const tmplPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const objkPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const ternPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const qqPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const eqPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const chainPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const optPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const writePromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const mc0PromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const pePromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const pqPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const pwPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  const cmPromSubs: { readonly oldId: number; readonly ids: number[] }[] = [];
  for (let i = 0; i < rawObjCount; i++) {
    if (!reachableObjIdx.has(i)) continue;
    const val = objs[i];
    const pool = objPools[i]!;
    if ((pool === 'n' || pool === 'e') && typeof val === 'string' && allMap.has(val)) {
      const entry = { oldId: -(i + 1), ids: [allMap.get(val)!] };
      if (pool === 'n') qqPromSubs.push(entry);
      else eqPromSubs.push(entry);
      continue;
    }
    if (
      Array.isArray(val) &&
      val.length > 0 &&
      val.every((el): el is string => typeof el === 'string' && allMap.has(el))
    ) {
      const entry = { oldId: -(i + 1), ids: val.map((el) => allMap.get(el)!) };
      if (pool === 'f') tmplPromSubs.push(entry);
      else if (pool === 'o') objkPromSubs.push(entry);
      else if (pool === 't') ternPromSubs.push(entry);
      else if (pool === 'c') chainPromSubs.push(entry);
      else if (pool === 'q') optPromSubs.push(entry);
      else if (pool === 'w') writePromSubs.push(entry);
      else if (pool === 'm') mc0PromSubs.push(entry);
      else if (pool === 'pe') pePromSubs.push(entry);
      else if (pool === 'pq') pqPromSubs.push(entry);
      else if (pool === 'pw') pwPromSubs.push(entry);
      else if (pool === 'cm') cmPromSubs.push(entry);
      else rawPromSubs.push(entry);
      continue;
    }
    const entry = { oldId: -(i + 1), val };
    if (pool === 'f') tmplObjsBucket.push(entry);
    else if (pool === 'o') objkObjsBucket.push(entry);
    else if (pool === 't') ternObjsBucket.push(entry);
    else if (pool === 'n') qqObjsBucket.push(entry);
    else if (pool === 'e') eqObjsBucket.push(entry);
    else if (pool === 'pe') peObjsBucket.push(entry);
    else if (pool === 'pq') pqObjsBucket.push(entry);
    else if (pool === 'pw') pwObjsBucket.push(entry);
    else rawObjsBucket.push(entry);
  }
  const prunedObjs: unknown[] = [];
  const pushObjBucket = (bucket: readonly { readonly oldId: number; readonly val: unknown }[]): void => {
    for (const e of bucket) {
      oldIdToNewId.set(e.oldId, -(prunedObjs.length + 1));
      prunedObjs.push(e.val);
    }
  };
  pushObjBucket(rawObjsBucket);
  const oRawEnd = prunedObjs.length;
  pushObjBucket(tmplObjsBucket);
  const oTmplEnd = prunedObjs.length;
  pushObjBucket(objkObjsBucket);
  const oObjEnd = prunedObjs.length;
  pushObjBucket(ternObjsBucket);
  const oTernEnd = prunedObjs.length;
  pushObjBucket(qqObjsBucket);
  const oQqEnd = prunedObjs.length;
  pushObjBucket(eqObjsBucket);
  const oEqEnd = prunedObjs.length;
  pushObjBucket(peObjsBucket);
  const oPeEnd = prunedObjs.length;
  pushObjBucket(pqObjsBucket);
  const oPqEnd = prunedObjs.length;
  pushObjBucket(pwObjsBucket);

  const prunedSubs: number[][] = [];
  const pushSubRow = (mappedRow: number[], dedupMap: Map<string, number>): number => {
    const key = mappedRow.join(',');
    let negId = dedupMap.get(key);
    if (negId === undefined) {
      negId = -(prunedObjs.length + prunedSubs.length + 1);
      dedupMap.set(key, negId);
      prunedSubs.push(mappedRow);
    }
    return negId;
  };
  // 1. Emit promoted string-only arrays grouped by pool, disjoint from cursors.
  const rawSubDedup = new Map<string, number>();
  for (const p of rawPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, rawSubDedup));
  const sRawEnd = prunedSubs.length;
  const tmplSubDedup = new Map<string, number>();
  for (const p of tmplPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, tmplSubDedup));
  const sTmplEnd = prunedSubs.length;
  const objkSubDedup = new Map<string, number>();
  for (const p of objkPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, objkSubDedup));
  const sObjEnd = prunedSubs.length;
  const ternSubDedup = new Map<string, number>();
  for (const p of ternPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, ternSubDedup));
  const sTernEnd = prunedSubs.length;
  const qqSubDedup = new Map<string, number>();
  for (const p of qqPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, qqSubDedup));
  const sQqEnd = prunedSubs.length;
  const eqSubDedup = new Map<string, number>();
  for (const p of eqPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, eqSubDedup));
  const sEqEnd = prunedSubs.length;
  const chainSubDedup = new Map<string, number>();
  for (const p of chainPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, chainSubDedup));
  const sChainEnd = prunedSubs.length;
  const optSubDedup = new Map<string, number>();
  for (const p of optPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, optSubDedup));
  const sOptEnd = prunedSubs.length;
  const writeSubDedup = new Map<string, number>();
  for (const p of writePromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, writeSubDedup));
  const sWriteEnd = prunedSubs.length;
  const mc0SubDedup = new Map<string, number>();
  for (const p of mc0PromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, mc0SubDedup));
  const sMc0End = prunedSubs.length;
  const peSubDedup = new Map<string, number>();
  for (const p of pePromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, peSubDedup));
  const sPeEnd = prunedSubs.length;
  const pqSubDedup = new Map<string, number>();
  for (const p of pqPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, pqSubDedup));
  const sPqEnd = prunedSubs.length;
  const pwSubDedup = new Map<string, number>();
  for (const p of pwPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, pwSubDedup));
  const sPwEnd = prunedSubs.length;
  const cmSubDedup = new Map<string, number>();
  for (const p of cmPromSubs) oldIdToNewId.set(p.oldId, pushSubRow(p.ids, cmSubDedup));
  const dataSubCount = prunedSubs.length;
  const w35TailBounds: readonly number[] | undefined =
    role !== 'occt' && (oEqEnd < prunedObjs.length || dataSubCount > sOptEnd)
      ? [oEqEnd, oPeEnd, oPqEnd, sOptEnd, sWriteEnd, sMc0End, sPeEnd, sPqEnd, sPwEnd]
      : undefined;
  // 2. Emit reachable `resolveSubArrayId` cursor rows (`dataSubCount .. prunedSubs.length-1`), disjoint from data/callable arrays.
  const prunedCursorSubKeyToId = new Map<string, number>();
  for (let j = 0; j < rawSubs.length; j++) {
    if (!reachableSubIdx.has(j)) continue;
    const mappedRow = rawSubs[j]!.map((id) => (id < 0 ? oldIdToNewId.get(id)! : id));
    oldIdToNewId.set(-(rawObjCount + j + 1), pushSubRow(mappedRow, prunedCursorSubKeyToId));
  }
  const hasCallablePartitions =
    role !== 'occt' && (oRawEnd < prunedObjs.length || sRawEnd < dataSubCount);
  const hasExtendedPools = oObjEnd < prunedObjs.length || sObjEnd < dataSubCount;
  const callableBounds: readonly number[] | undefined = hasCallablePartitions
    ? hasExtendedPools
      ? [oRawEnd, oTmplEnd, sRawEnd, sTmplEnd, oObjEnd, oTernEnd, oQqEnd, sObjEnd, sTernEnd, sQqEnd, sEqEnd, sChainEnd]
      : [oRawEnd, oTmplEnd, sRawEnd, sTmplEnd]
    : undefined;
  const remapId = (id: number): number => (id < 0 ? oldIdToNewId.get(id)! : id);
  const remappedBlocks = blocks.map((row) => row.map(remapId));
  const remappedSingles = singles.map(remapId);

  // W33-R4 Option 2: Record sorted unique flat `__sjA` indices of EVERY direct `__sjT(N)` / `__sjS(N)` call
  // (including conditional/ternary branches observed in Pass 1 BEFORE `d.o` folding) not already covered by `b`/`k`/`s`/`p`.
  const coveredFlatIds = new Set<number>();
  for (const row of remappedBlocks) {
    for (const id of row) {
      if (id >= 0) coveredFlatIds.add(id);
    }
  }
  for (const id of remappedSingles) {
    if (id >= 0) coveredFlatIds.add(id);
  }
  for (const row of prunedSubs) {
    for (const id of row) {
      if (id >= 0) coveredFlatIds.add(id);
    }
  }
  for (const id of props) {
    if (id >= 0) coveredFlatIds.add(id);
  }
  const directFlatRefs = new Set<number>();
  const copyLen = copyTable.length;
  const shortLen = shortCopyTable.length;
  const recordDirectIndexExpr = (expr: ts.Expression, isShort: boolean): void => {
    if (ts.isNumericLiteral(expr)) {
      const idx = Number(expr.text);
      if (Number.isInteger(idx) && idx >= 0) {
        if (!isShort && idx < copyLen) directFlatRefs.add(idx);
        else if (isShort && idx < shortLen) directFlatRefs.add(copyLen + idx);
      }
      return;
    }
    if (ts.isParenthesizedExpression(expr)) {
      recordDirectIndexExpr(expr.expression, isShort);
      return;
    }
    if (ts.isConditionalExpression(expr)) {
      recordDirectIndexExpr(expr.whenTrue, isShort);
      recordDirectIndexExpr(expr.whenFalse, isShort);
      return;
    }
    if (ts.isBinaryExpression(expr)) {
      const op = expr.operatorToken.kind;
      if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken) {
        recordDirectIndexExpr(expr.left, isShort);
        recordDirectIndexExpr(expr.right, isShort);
      } else if (op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.CommaToken) {
        recordDirectIndexExpr(expr.right, isShort);
      }
    }
  };
  const watchedSjHelpers = new Set<string>([...sjTNames, ...sjSNames]);
  const addSjShadow = (
    bn: ts.BindingName,
    base: ReadonlySet<string>,
    cur: Set<string> | null,
  ): Set<string> | null => {
    if (ts.isIdentifier(bn)) {
      if (watchedSjHelpers.has(bn.text)) {
        const out = cur ?? new Set(base);
        out.add(bn.text);
        return out;
      }
      return cur;
    }
    let out = cur;
    for (const el of bn.elements) {
      if (ts.isBindingElement(el)) out = addSjShadow(el.name, base, out);
    }
    return out;
  };
  // Exclude Pass-1 pure-JSON `d.o`-folded subtrees (`obj`/`obj-flat`/`arr-flat`/`obj-deep`/`obj-spread`)
  // whose inner `__sjT`/`__sjS` calls are evaluated into static JSON strings in `d.o` and removed in Pass 2.
  const foldedPureObjSpans: (readonly [number, number])[] = [];
  const collectFoldedSpan = (it: ChunkCollectedItem): void => {
    if (
      it.objKey !== undefined &&
      (it.kind === 'obj' ||
        it.kind === 'obj-flat' ||
        it.kind === 'arr-flat' ||
        it.kind === 'obj-deep' ||
        it.kind === 'obj-spread')
    ) {
      foldedPureObjSpans.push([it.start, it.end] as const);
    }
  };
  for (const items of fnGroups.values()) {
    for (const it of items) collectFoldedSpan(it);
  }
  for (const it of orphans) collectFoldedSpan(it);
  const isInsideFoldedPureObj = (start: number, end: number): boolean => {
    for (const [fs, fe] of foldedPureObjSpans) {
      if (start >= fs && end <= fe) return true;
    }
    return false;
  };
  const scanDirectCalls = (node: ts.Node, shadowed: ReadonlySet<string>): void => {
    let nextShadowed = shadowed;
    if (isAstFunctionLike(node)) {
      let added: Set<string> | null = null;
      for (const p of node.parameters) added = addSjShadow(p.name, shadowed, added);
      if (
        (ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)) &&
        node.name !== undefined &&
        watchedSjHelpers.has(node.name.text)
      ) {
        added ??= new Set(shadowed);
        added.add(node.name.text);
      }
      if (added !== null) nextShadowed = added;
    } else if (ts.isCatchClause(node) && node.variableDeclaration !== undefined) {
      const added = addSjShadow(node.variableDeclaration.name, shadowed, null);
      if (added !== null) nextShadowed = added;
    } else if (ts.isBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node)) {
      let added: Set<string> | null = null;
      for (const st of node.statements) {
        if (ts.isVariableStatement(st)) {
          for (const d of st.declarationList.declarations) added = addSjShadow(d.name, shadowed, added);
        } else if (
          (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) &&
          st.name !== undefined &&
          watchedSjHelpers.has(st.name.text)
        ) {
          added ??= new Set(shadowed);
          added.add(st.name.text);
        }
      }
      if (added !== null) nextShadowed = added;
    } else if (
      (ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node)) &&
      node.initializer !== undefined &&
      ts.isVariableDeclarationList(node.initializer)
    ) {
      let added: Set<string> | null = null;
      for (const d of node.initializer.declarations) added = addSjShadow(d.name, shadowed, added);
      if (added !== null) nextShadowed = added;
    }
    if (ts.isCallExpression(node) && node.arguments.length >= 1) {
      let kind: 'T' | 'S' | null = null;
      if (ts.isIdentifier(node.expression) && !nextShadowed.has(node.expression.text)) {
        if (sjTNames.has(node.expression.text)) kind = 'T';
        else if (sjSNames.has(node.expression.text)) kind = 'S';
      } else if (ts.isPropertyAccessExpression(node.expression)) {
        if (node.expression.name.text === '__sjT') kind = 'T';
        else if (node.expression.name.text === '__sjS') kind = 'S';
      }
      if (kind !== null && !isInsideFoldedPureObj(node.getStart(sf), node.getEnd())) {
        recordDirectIndexExpr(node.arguments[0]!, kind === 'S');
      }
    }
    ts.forEachChild(node, (c) => scanDirectCalls(c, nextShadowed));
  };
  scanDirectCalls(sf, new Set());
  const residualDirectRefs: number[] = [];
  for (const id of directFlatRefs) {
    if (!coveredFlatIds.has(id)) residualDirectRefs.push(id);
  }
  residualDirectRefs.sort((a, b) => a - b);

  const data: ChunkCopyBlocksData = {
    b: remappedBlocks,
    k: remappedSingles,
    ...(prunedObjs.length > 0 ? { o: prunedObjs } : {}),
    ...(prunedSubs.length > 0 ? { s: prunedSubs } : {}),
    ...(dataSubCount > 0 ? { c: dataSubCount } : {}),
    ...(callableBounds !== undefined ? { f: callableBounds } : {}),
    ...(w35TailBounds !== undefined ? { g: w35TailBounds } : {}),
    ...(props.length > 0 ? { p: props } : {}),
    r: residualDirectRefs,
  };
  return { copyTable, shortCopyTable, tinyCopyTable, data };
}

/**
 * Mandatory two-pass unified `chunkCopyBlocks` collector (`ADR 028` `W16-R1`):
 *  - Pass 1 collects finalized unified `copyTable`, `shortCopyTable`, and `tinyCopyTable`
 *    across ALL input chunks (`worker` + `main`).
 *  - Pass 2 encodes every chunk's `ChunkCopyBlocksData` against those finalized unified tables
 *    so `main` appending to `copyTable` never shifts `shortCopyTable`/`tinyCopyTable` indices
 *    inside `worker` (preventing the single-pass `+2,859 B` index-shift regression).
 */
export function collectUnifiedChunkCopyBlocks(
  chunks: readonly {
    readonly fileName: string;
    readonly code: string;
    readonly role: ChunkCopyRole;
  }[],
  tables: {
    readonly copyTable: readonly string[];
    readonly shortCopyTable: readonly string[];
    readonly tinyCopyTable: readonly string[];
  },
): {
  readonly copyTable: string[];
  readonly shortCopyTable: string[];
  readonly tinyCopyTable: string[];
  readonly byRole: Partial<Record<ChunkCopyRole, ChunkCopyBlocksData>>;
} {
  let unified = {
    copyTable: [...tables.copyTable],
    shortCopyTable: [...tables.shortCopyTable],
    tinyCopyTable: [...tables.tinyCopyTable],
  };
  for (const chunk of chunks) {
    const pass1 = collectChunkCopyBlocks(chunk.fileName, chunk.code, chunk.role, unified);
    unified = {
      copyTable: pass1.copyTable,
      shortCopyTable: pass1.shortCopyTable,
      tinyCopyTable: pass1.tinyCopyTable,
    };
  }
  const byRole: Partial<Record<ChunkCopyRole, ChunkCopyBlocksData>> = {};
  for (const chunk of chunks) {
    const pass2 = collectChunkCopyBlocks(chunk.fileName, chunk.code, chunk.role, unified);
    byRole[chunk.role] = pass2.data;
  }
  return {
    copyTable: unified.copyTable,
    shortCopyTable: unified.shortCopyTable,
    tinyCopyTable: unified.tinyCopyTable,
    byRole,
  };
}

function applySafeChunkAliases(fileName: string, code: string, role: ChunkCopyRole): string {
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const usedIdents = collectAstIdentifiers(sf);

  const extraPool: string[] = [];
  for (const p of ['$', '_']) {
    for (const c of '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      extraPool.push(`${p}${c}`);
    }
  }
  for (const c of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    extraPool.push(`${c}$`, `${c}_`);
  }
  const JS_TWO_CHAR_RESERVED = new Set(['do', 'if', 'in', 'of']);
  for (const a of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    for (const b of '0123456789') extraPool.push(`${a}${b}`);
  }
  for (const a of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    for (const b of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const pair = `${a}${b}`;
      if (!JS_TWO_CHAR_RESERVED.has(pair)) extraPool.push(pair);
    }
  }
  for (const c of '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    extraPool.push(`$${c}_`, `_${c}$`);
  }
  const pickSym = (...candidates: readonly string[]): string | null => {
    for (const c of candidates) {
      if (!usedIdents.has(c)) {
        usedIdents.add(c);
        return c;
      }
    }
    for (const c of extraPool) {
      if (!usedIdents.has(c)) {
        usedIdents.add(c);
        return c;
      }
    }
    return null;
  };

  const memberAliases: readonly (readonly [string, string, readonly string[]])[] =
    role === 'worker'
      ? [
          ['Number', 'isFinite', ['_F', '$F', '_1']],
          ['Number', 'isNaN', ['_Z', '$Z', '$a']],
          ['Number', 'isInteger', []],
          ['Number', 'isSafeInteger', []],
          ['Number', 'POSITIVE_INFINITY', []],
          ['Number', 'NEGATIVE_INFINITY', []],
          ['Number', 'MAX_SAFE_INTEGER', []],
          ['Number', 'MIN_SAFE_INTEGER', []],
          ['Number', 'MAX_VALUE', []],
          ['Object', 'freeze', ['_O', '$O', '_2']],
          ['Object', 'keys', ['$K', '$b']],
          ['Object', 'entries', ['_G', '$G', '$c']],
          ['Object', 'values', []],
          ['Object', 'fromEntries', []],
          ['Object', 'assign', ['_W', '$W', '$d']],
          ['Object', 'prototype', []],
          ['Object', 'defineProperty', []],
          ['Math', 'abs', ['_A', '$A', '_3']],
          ['Math', 'max', ['_X', '$X', '_4']],
          ['Math', 'min', ['_N', '$N', '_5']],
          ['Math', 'hypot', ['_H', '$H', '_6']],
          ['Math', 'sqrt', ['_Q', '$Q', '_7']],
          ['Math', 'sin', ['_S', '$S', '_8']],
          ['Math', 'cos', ['_C', '$C', '_9']],
          ['Math', 'tan', []],
          ['Math', 'asin', []],
          ['Math', 'atan', []],
          ['Math', 'exp', []],
          ['Math', 'log', []],
          ['Math', 'PI', ['_P', '$P', '_0']],
          ['Math', 'floor', ['_U', '$U', '$e']],
          ['Math', 'ceil', ['_V', '$V', '$f']],
          ['Math', 'round', ['_M', '$M', '$g']],
          ['Math', 'trunc', []],
          ['Math', 'atan2', ['_T', '$T', '$h']],
          ['Math', 'acos', []],
          ['Math', 'pow', ['_J', '$J', '$j']],
          ['Math', 'SQRT1_2', []],
          ['Math', 'imul', []],
          ['JSON', 'stringify', []],
          ['JSON', 'parse', []],
          ['Object', 'is', []],
          ['Number', 'parseInt', []],
          ['Number', 'parseFloat', []],
          ['Array', 'isArray', ['_Y', '$Y', '$1']],
          ['Array', 'from', ['$k', '$m']],
          ['Symbol', 'for', []],
          ['Date', 'now', []],
        ]
      : [
          ['Number', 'isFinite', ['_F', '$F', '_1']],
          ['Number', 'isNaN', ['_Z', '$Z', '$a']],
          ['Number', 'isInteger', []],
          ['Number', 'POSITIVE_INFINITY', []],
          ['Number', 'NEGATIVE_INFINITY', []],
          ['Math', 'abs', ['_A', '$A', '_3']],
          ['Math', 'max', ['_X', '$X', '_4']],
          ['Math', 'min', ['_N', '$N', '_5']],
          ['Math', 'hypot', ['_H', '$H', '_6']],
          ['Math', 'sqrt', ['_Q', '$Q', '_7']],
          ['Math', 'PI', ['_P', '$P', '_0']],
          ['Math', 'round', ['_M', '$M', '$g']],
          ['Math', 'floor', ['_U', '$U', '$e']],
          ['Math', 'ceil', ['_V', '$V', '$f']],
          ['Math', 'cos', ['_C', '$C', '_9']],
          ['Math', 'sin', ['_S', '$S', '_8']],
          ['Math', 'atan2', ['_T', '$T', '$h']],
          ['Math', 'acos', []],
          ['Math', 'pow', ['_J', '$J', '$j']],
          ['Math', 'random', []],
          ['Array', 'isArray', ['_Y', '$Y', '$1']],
          ['Array', 'from', ['$k', '$m']],
          ['Object', 'assign', ['_W', '$W', '$d']],
          ['Object', 'keys', ['$K', '$b']],
          ['Object', 'entries', ['_G', '$G', '$c']],
          ['Object', 'values', []],
          ['Object', 'freeze', ['_O', '$O', '_2']],
          ['Object', 'is', []],
          ['Object', 'defineProperty', []],
          ['Object', 'prototype', []],
          ['JSON', 'stringify', []],
          ['Symbol', 'for', []],
          ['Symbol', 'iterator', []],
        ];
  const globalAliases: readonly (readonly [string, readonly string[]])[] = [
    ['Float64Array', ['_D', '$D', '$2']],
    ['Float32Array', ['_L', '$L', '$3']],
    ['Int32Array', ['_I', '$I', '$4']],
    ['Uint32Array', ['$u', '$7']],
    ['Uint8Array', ['$v', '$8']],
    ...(role === 'worker' ? ([['BigInt', []]] as const) : []),
  ];

  const preferredSyms = new Map<string, readonly string[]>();
  const declRhsMap = new Map<string, string>();
  const memberSet = new Set<string>();
  for (const [obj, prop, syms] of memberAliases) {
    const k = `${obj}.${prop}`;
    memberSet.add(k);
    preferredSyms.set(k, syms);
    declRhsMap.set(k, k);
  }
  const globalSet = new Set<string>();
  for (const [name, syms] of globalAliases) {
    globalSet.add(name);
    preferredSyms.set(name, syms);
    declRhsMap.set(name, name);
  }
  preferredSyms.set('CALL_String', ['$g', '_g', '$w']);
  declRhsMap.set('CALL_String', 'String');
  preferredSyms.set('CALL_Number', ['$n', '_n', '$x']);
  declRhsMap.set('CALL_Number', 'Number');
  const newFactoryCtors = new Map<string, readonly [string, readonly string[]]>([
    ['Map', ['NEW_Map', ['$m', '_m', '$y']]],
    ['Set', ['NEW_Set', ['$s', '_s', '$z']]],
    ['Float64Array', ['NEW_Float64Array', ['_D', '$D', '$2']]],
    ['Float32Array', ['NEW_Float32Array', ['_L', '$L', '$3']]],
    ['Int32Array', ['NEW_Int32Array', ['_I', '$I', '$4']]],
    ['Uint32Array', ['NEW_Uint32Array', ['$u', '$7']]],
    ['Uint8Array', ['NEW_Uint8Array', ['$v', '$8']]],
    ['Array', ['NEW_Array', []]],
  ]);
  const newFactoryCtorByKey = new Map<string, string>();
  for (const [ctor, [nKey, syms]] of newFactoryCtors.entries()) {
    preferredSyms.set(nKey, syms);
    if (ctor === 'Array') {
      declRhsMap.set(nKey, 'Array');
    } else {
      newFactoryCtorByKey.set(nKey, ctor);
      declRhsMap.set(nKey, `(...a)=>new ${ctor}(...a)`);
    }
  }
  preferredSyms.set('VOID_0', ['_u', '$u', '$0', '_0']);
  declRhsMap.set('VOID_0', 'void 0');
  preferredSyms.set('HYDRATOR_REG', []);
  declRhsMap.set(
    'HYDRATOR_REG',
    `globalThis[Symbol.for(${JSON.stringify(KNOWLEDGE_HYDRATOR_SYMBOL_KEY)})]??={}`,
  );
  preferredSyms.set('THROW_RangeError', ['_R', '$R', '$5']);
  declRhsMap.set('THROW_RangeError', '(...a)=>{throw new RangeError(...a)}');
  preferredSyms.set('THROW_Error', ['_E', '$E', '$6']);
  declRhsMap.set('THROW_Error', '(...a)=>{throw new Error(...a)}');
  preferredSyms.set('THROW_TypeError', []);
  declRhsMap.set('THROW_TypeError', '(...a)=>{throw new TypeError(...a)}');
  preferredSyms.set('NULL_VAL', ['$N', '_N', '$n', '_n']);
  declRhsMap.set('NULL_VAL', 'null');

  // W27-R4 / W30-R4: Exact IEEE-754 tolerance/precision numeric constant aliases & safe typeof predicate aliases
  const numConstSpecs: readonly (readonly [string, number, string])[] = [
    ['NUM_1E6', 1e-6, '1e-6'],
    ['NUM_1E12', 1e-12, '1e-12'],
    ['NUM_1E9', 1e-9, '1e-9'],
    ['NUM_1E4', 1e-4, '1e-4'],
    ['NUM_1E3', 1e-3, '1e-3'],
    ['NUM_1E5', 1e-5, '1e-5'],
    ['NUM_1E7', 1e-7, '1e-7'],
    ['NUM_1E15', 1e-15, '1e-15'],
    ['NUM_1E10', 1e-10, '1e-10'],
    ['NUM_1E14', 1e-14, '1e-14'],
    ['NUM_1E18', 1e-18, '1e-18'],
    ['NUM_254', 25.4, '25.4'],
  ];
  const numConstByVal = new Map<number, string>();
  for (const [key, val, lit] of numConstSpecs) {
    numConstByVal.set(val, key);
    preferredSyms.set(key, []);
    declRhsMap.set(key, lit);
  }
  preferredSyms.set('PI_DIV_180', []);
  declRhsMap.set('PI_DIV_180', 'Math.PI/180');
  preferredSyms.set('DEG_PER_RAD', []);
  declRhsMap.set('DEG_PER_RAD', '180/Math.PI');
  preferredSyms.set('TWO_PI', []);
  declRhsMap.set('TWO_PI', '2*Math.PI');
  const typeofSpecs: readonly (readonly [string, string])[] = [
    ['TYPEOF_string', 'string'],
    ['TYPEOF_number', 'number'],
    ['TYPEOF_boolean', 'boolean'],
    ['TYPEOF_function', 'function'],
    ['TYPEOF_object', 'object'],
  ];
  // W34-R4: Zero-JSON composable method & length-zero predicate aliases (`toFixed(0..6)`, `trim()`, `.length === 0`, `.length > 0`)
  for (let d = 0; d <= 6; d++) {
    const k = `TOFIXED_${String(d)}`;
    preferredSyms.set(k, []);
    declRhsMap.set(k, `v=>v.toFixed(${String(d)})`);
  }
  preferredSyms.set('LEN_EQ0', []);
  declRhsMap.set('LEN_EQ0', 'v=>v.length===0');
  preferredSyms.set('LEN_GT0', []);
  declRhsMap.set('LEN_GT0', 'v=>v.length>0');
  preferredSyms.set('TRIM_0', []);
  declRhsMap.set('TRIM_0', 'v=>v.trim()');
  // W35-R4c: Zero-JSON composable method & read-only property helpers (`HOT_RAYCAST_METHODS` skipped in walk!)
  preferredSyms.set('PUSH_M', []);
  declRhsMap.set('PUSH_M', '(a,...b)=>a.push(...b)');
  preferredSyms.set('LEN_PROP', []);
  declRhsMap.set('LEN_PROP', 'v=>v.length');
  preferredSyms.set('MAP_GET', []);
  declRhsMap.set('MAP_GET', '(a,k)=>a.get(k)');
  preferredSyms.set('MAP_HAS', []);
  declRhsMap.set('MAP_HAS', '(a,k)=>a.has(k)');
  preferredSyms.set('MAP_SET', []);
  declRhsMap.set('MAP_SET', '(a,k,v)=>a.set(k,v)');
  if (role === 'worker') {
    preferredSyms.set('NEQ_NULL', []);
    declRhsMap.set('NEQ_NULL', 'v=>v!==null');
    preferredSyms.set('PROP_KIND', []);
    declRhsMap.set('PROP_KIND', 'v=>v.kind');
    preferredSyms.set('JOIN_M', []);
    declRhsMap.set('JOIN_M', '(a,s)=>a.join(s)');
    preferredSyms.set('SORT_M', []);
    declRhsMap.set('SORT_M', '(a,f)=>a.sort(f)');
    preferredSyms.set('PAIR_M', []);
    declRhsMap.set('PAIR_M', '(a,b,c)=>a.pair(b,c)');
  } else if (role === 'main') {
    preferredSyms.set('MAP_M', []);
    declRhsMap.set('MAP_M', '(a,f)=>a.map(f)');
  }
  const typeofByTag = new Map<string, string>();
  for (const [key, tag] of typeofSpecs) {
    typeofByTag.set(tag, key);
    preferredSyms.set(key, []);
    declRhsMap.set(key, `v=>typeof v==${JSON.stringify(tag)}`);
  }
  const unsafeTypeofBareIdents = new Set([
    'window', 'document', 'self', 'globalThis', 'process', 'module', 'exports', 'require', 'Worker', 'fetch',
  ]);

  // Detect top-level custom Error class declarations (including W26-R4 `_w(...)`-wrapped classes) for safe throw helpers
  const topClassNames = new Set<string>();
  const isWrappedClassInit = (expr: ts.Expression | undefined): boolean => {
    if (expr === undefined) return false;
    if (ts.isClassExpression(expr)) return true;
    if (ts.isCallExpression(expr) && expr.arguments.length >= 1) {
      const last = expr.arguments[expr.arguments.length - 1]!;
      if (ts.isArrowFunction(last) && ts.isClassExpression(last.body)) return true;
    }
    return false;
  };
  for (const st of sf.statements) {
    if (ts.isClassDeclaration(st) && st.name !== undefined) {
      topClassNames.add(st.name.text);
    } else if (ts.isVariableStatement(st)) {
      for (const decl of st.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && isWrappedClassInit(decl.initializer)) {
          topClassNames.add(decl.name.text);
        }
      }
    }
  }
  const throwCtorByKey = new Map<string, string>([
    ['THROW_RangeError', 'RangeError'],
    ['THROW_Error', 'Error'],
    ['THROW_TypeError', 'TypeError'],
  ]);

  const hits = new Map<
    string,
    { readonly edits: readonly { start: number; end: number; makeRep: (sym: string) => string; order?: number }[] }[]
  >();
  const recordHit = (key: string, start: number, end: number, makeRep: (sym: string) => string): void => {
    let list = hits.get(key);
    if (list === undefined) {
      list = [];
      hits.set(key, list);
    }
    list.push({ edits: [{ start, end, makeRep }] });
  };
  const recordSplitHit = (
    key: string,
    parts: readonly { start: number; end: number; makeRep: (sym: string) => string; order?: number }[],
  ): void => {
    let list = hits.get(key);
    if (list === undefined) {
      list = [];
      hits.set(key, list);
    }
    list.push({ edits: parts });
  };

  const watchedRoots = new Set([
    'Math', 'Number', 'Object', 'Array', 'String', 'BigInt', 'Map', 'Set', 'JSON', 'Date', 'Symbol',
    'Float64Array', 'Float32Array', 'Int32Array', 'Uint32Array', 'Uint8Array',
    'RangeError', 'Error', 'TypeError',
  ]);
  const walk = (n: ts.Node, shadowed: ReadonlySet<string>): void => {
    if (
      role === 'main' &&
      ts.isMethodDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      HOT_RAYCAST_METHODS.has(n.name.text)
    ) {
      return;
    }
    const addShadowBinding = (bn: ts.BindingName, base: ReadonlySet<string>, cur: Set<string> | null): Set<string> | null => {
      if (ts.isIdentifier(bn)) {
        if (watchedRoots.has(bn.text) || topClassNames.has(bn.text)) {
          const out = cur ?? new Set(base);
          out.add(bn.text);
          return out;
        }
        return cur;
      }
      let out = cur;
      for (const el of bn.elements) {
        if (ts.isBindingElement(el)) out = addShadowBinding(el.name, base, out);
      }
      return out;
    };
    let nextShadowed = shadowed;
    if (isAstFunctionLike(n)) {
      let added: Set<string> | null = null;
      for (const param of n.parameters) {
        added = addShadowBinding(param.name, shadowed, added);
      }
      if (added !== null) nextShadowed = added;
    } else if (ts.isCatchClause(n) && n.variableDeclaration !== undefined) {
      const added = addShadowBinding(n.variableDeclaration.name, shadowed, null);
      if (added !== null) nextShadowed = added;
    } else if (ts.isBlock(n) || ts.isCaseClause(n) || ts.isDefaultClause(n)) {
      let added: Set<string> | null = null;
      for (const st of n.statements) {
        if (ts.isVariableStatement(st)) {
          for (const d of st.declarationList.declarations) {
            added = addShadowBinding(d.name, shadowed, added);
          }
        } else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name !== undefined) {
          if (watchedRoots.has(st.name.text) || topClassNames.has(st.name.text)) {
            added ??= new Set(shadowed);
            added.add(st.name.text);
          }
        }
      }
      if (added !== null) nextShadowed = added;
    }
    const isHydratorAssign = (bin: ts.Node): boolean =>
      ts.isBinaryExpression(bin) &&
      bin.operatorToken.kind === ts.SyntaxKind.QuestionQuestionEqualsToken &&
      ts.isObjectLiteralExpression(bin.right) &&
      bin.right.properties.length === 0 &&
      ts.isElementAccessExpression(bin.left) &&
      ts.isIdentifier(bin.left.expression) &&
      bin.left.expression.text === 'globalThis' &&
      ts.isCallExpression(bin.left.argumentExpression) &&
      ts.isPropertyAccessExpression(bin.left.argumentExpression.expression) &&
      ts.isIdentifier(bin.left.argumentExpression.expression.expression) &&
      bin.left.argumentExpression.expression.expression.text === 'Symbol' &&
      bin.left.argumentExpression.expression.name.text === 'for' &&
      bin.left.argumentExpression.arguments.length === 1 &&
      ts.isStringLiteral(bin.left.argumentExpression.arguments[0]!) &&
      bin.left.argumentExpression.arguments[0]!.text === KNOWLEDGE_HYDRATOR_SYMBOL_KEY;
    if (
      (ts.isParenthesizedExpression(n) && isHydratorAssign(n.expression)) ||
      isHydratorAssign(n)
    ) {
      recordHit('HYDRATOR_REG', n.getStart(sf), n.getEnd(), (s) => s);
      return;
    }
    if (
      ts.isVoidExpression(n) &&
      ts.isNumericLiteral(n.expression) &&
      n.expression.text === '0'
    ) {
      const st = n.getStart(sf);
      const prev = st > 0 ? code[st - 1]! : '';
      const needLead = /[A-Za-z0-9_$]/.test(prev);
      recordHit('VOID_0', st, n.getEnd(), (s) => (needLead ? ` ${s}` : s));
      return;
    }
    if (n.kind === ts.SyntaxKind.NullKeyword) {
      const st = n.getStart(sf);
      const ed = n.getEnd();
      const prev = st > 0 ? code[st - 1]! : '';
      const nxt = ed < code.length ? code[ed]! : '';
      const lead = /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
      const trail = /[A-Za-z0-9_$]/.test(nxt) ? ' ' : '';
      recordHit('NULL_VAL', st, ed, (s) => `${lead}${s}${trail}`);
      return;
    }
    if (ts.isNumericLiteral(n)) {
      const st = n.getStart(sf);
      const ed = n.getEnd();
      if (ed - st >= 4) {
        const p = n.parent;
        const isPropKey =
          (ts.isPropertyAssignment(p) && p.name === n) ||
          (ts.isPropertyDeclaration(p) && p.name === n) ||
          (ts.isMethodDeclaration(p) && p.name === n) ||
          (ts.isGetAccessorDeclaration(p) && p.name === n) ||
          (ts.isSetAccessorDeclaration(p) && p.name === n);
        if (!isPropKey) {
          const numKey = numConstByVal.get(Number(n.text));
          if (numKey !== undefined) {
            const prev = st > 0 ? code[st - 1]! : '';
            const nxt = ed < code.length ? code[ed]! : '';
            const lead = /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
            const trail = /[A-Za-z0-9_$]/.test(nxt) ? ' ' : '';
            recordHit(numKey, st, ed, (s) => `${lead}${s}${trail}`);
            return;
          }
        }
      }
    }
    if (
      ts.isBinaryExpression(n) &&
      !nextShadowed.has('Math') &&
      (n.operatorToken.kind === ts.SyntaxKind.SlashToken ||
        n.operatorToken.kind === ts.SyntaxKind.AsteriskToken)
    ) {
      const isMathPi = (e: ts.Expression): boolean =>
        ts.isPropertyAccessExpression(e) &&
        ts.isIdentifier(e.expression) &&
        e.expression.text === 'Math' &&
        ts.isIdentifier(e.name) &&
        e.name.text === 'PI';
      const isNum = (e: ts.Expression, v: number): boolean =>
        ts.isNumericLiteral(e) && Number(e.text) === v;
      let piKey: string | null = null;
      if (n.operatorToken.kind === ts.SyntaxKind.SlashToken) {
        if (isMathPi(n.left) && isNum(n.right, 180)) piKey = 'PI_DIV_180';
        else if (isNum(n.left, 180) && isMathPi(n.right)) piKey = 'DEG_PER_RAD';
      } else if (
        (isNum(n.left, 2) && isMathPi(n.right)) ||
        (isMathPi(n.left) && isNum(n.right, 2))
      ) {
        piKey = 'TWO_PI';
      }
      if (piKey !== null) {
        const st = n.getStart(sf);
        const ed = n.getEnd();
        const prev = st > 0 ? code[st - 1]! : '';
        const nxt = ed < code.length ? code[ed]! : '';
        const lead = /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
        const trail = /[A-Za-z0-9_$]/.test(nxt) ? ' ' : '';
        recordHit(piKey, st, ed, (s) => `${lead}${s}${trail}`);
        return;
      }
    }
    if (
      ts.isBinaryExpression(n) &&
      (n.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
        n.operatorToken.kind === ts.SyntaxKind.EqualsEqualsToken ||
        n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
        n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsToken)
    ) {
      const isNeg =
        n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
        n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsToken;
      let typeOfNode: ts.TypeOfExpression | null = null;
      let strNode: ts.StringLiteral | null = null;
      if (ts.isTypeOfExpression(n.left) && ts.isStringLiteral(n.right)) {
        typeOfNode = n.left;
        strNode = n.right;
      } else if (ts.isStringLiteral(n.left) && ts.isTypeOfExpression(n.right)) {
        typeOfNode = n.right;
        strNode = n.left;
      }
      if (typeOfNode !== null && strNode !== null) {
        const tagKey = typeofByTag.get(strNode.text);
        const argExpr = typeOfNode.expression;
        const isUnsafeBare = ts.isIdentifier(argExpr) && unsafeTypeofBareIdents.has(argExpr.text);
        if (tagKey !== undefined && !isUnsafeBare) {
          const st = n.getStart(sf);
          const ed = n.getEnd();
          const argTxt = code.slice(argExpr.getStart(sf), argExpr.getEnd());
          const prev = st > 0 ? code[st - 1]! : '';
          const lead = !isNeg && /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
          if (lead.length + (isNeg ? 1 : 0) + 2 + 2 + argTxt.length < ed - st) {
            recordHit(tagKey, st, ed, (s) => `${lead}${isNeg ? '!' : ''}${s}(${argTxt})`);
            return;
          }
        }
      }
    }
    if (
      ts.isThrowStatement(n) &&
      n.expression !== undefined &&
      ts.isNewExpression(n.expression) &&
      ts.isIdentifier(n.expression.expression) &&
      n.expression.arguments !== undefined
    ) {
      const ctor = n.expression.expression.text;
      if (!nextShadowed.has(ctor)) {
        const isBuiltin = ctor === 'RangeError' || ctor === 'Error' || ctor === 'TypeError';
        if (isBuiltin || topClassNames.has(ctor)) {
          const tKey = `THROW_${ctor}`;
          if (!isBuiltin && !declRhsMap.has(tKey)) {
            preferredSyms.set(tKey, [
              '_a', '_b', '_d', '_e', '_h', '_i', '_j', '_l', '_o', '_p', '_q',
              '$a', '$b', '$d', '$e', '$h', '$i', '$j', '$l', '$o', '$p', '$q',
            ]);
            declRhsMap.set(tKey, `(...a)=>{throw new ${ctor}(...a)}`);
          }
          const openParen = code.indexOf('(', n.expression.expression.getEnd());
          if (openParen !== -1 && openParen < n.getEnd()) {
            const st = n.getStart(sf);
            const prev = st > 0 ? code[st - 1]! : '';
            const needLead = /[A-Za-z0-9_$]/.test(prev);
            recordHit(tKey, st, openParen, (s) => (needLead ? ` ${s}` : s));
            for (const arg of n.expression.arguments) walk(arg, nextShadowed);
            return;
          }
        }
      }
    }
    if (
      ts.isCallExpression(n) &&
      n.questionDotToken === undefined &&
      !ts.isOptionalChain(n) &&
      ts.isPropertyAccessExpression(n.expression) &&
      n.expression.questionDotToken === undefined &&
      !ts.isOptionalChain(n.expression) &&
      ts.isIdentifier(n.expression.name) &&
      !(
        ts.isBinaryExpression(n.expression.expression) &&
        n.expression.expression.operatorToken.kind === ts.SyntaxKind.CommaToken
      )
    ) {
      const mn = n.expression.name.text;
      const recv = n.expression.expression;
      const st = n.getStart(sf);
      const ed = n.getEnd();
      const prev = st > 0 ? code[st - 1]! : '';
      const lead = /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
      const span = ed - st;
      if (
        mn === 'toFixed' &&
        n.arguments.length === 1 &&
        ts.isNumericLiteral(n.arguments[0]!) &&
        /^[0-6]$/.test(n.arguments[0]!.text)
      ) {
        recordSplitHit(`TOFIXED_${n.arguments[0]!.text}`, [
          { start: st, end: st, makeRep: (s) => `${lead}${s}(`, order: -1_000_000 - span },
          { start: recv.getEnd(), end: ed, makeRep: () => ')', order: 1_000_000 + span },
        ]);
        walk(recv, nextShadowed);
        return;
      }
      if (mn === 'trim' && n.arguments.length === 0) {
        recordSplitHit('TRIM_0', [
          { start: st, end: st, makeRep: (s) => `${lead}${s}(`, order: -1_000_000 - span },
          { start: recv.getEnd(), end: ed, makeRep: () => ')', order: 1_000_000 + span },
        ]);
        walk(recv, nextShadowed);
        return;
      }
      if (
        recv.kind !== ts.SyntaxKind.SuperKeyword &&
        n.arguments.length >= 1 &&
        !n.arguments.some(ts.isSpreadElement) &&
        (mn === 'push' ||
          (mn === 'get' && n.arguments.length === 1) ||
          (mn === 'has' && n.arguments.length === 1) ||
          (mn === 'set' && n.arguments.length === 2) ||
          (role === 'worker' &&
            ((mn === 'join' && n.arguments.length === 1) ||
              (mn === 'sort' && n.arguments.length === 1) ||
              (mn === 'pair' && n.arguments.length === 2))) ||
          (role === 'main' && mn === 'map' && n.arguments.length === 1))
      ) {
        const openParen = code.indexOf('(', n.expression.getEnd());
        if (openParen !== -1 && openParen < ed && code.slice(n.expression.getEnd(), openParen).trim() === '') {
          const mKey =
            mn === 'push'
              ? 'PUSH_M'
              : mn === 'get'
                ? 'MAP_GET'
                : mn === 'has'
                  ? 'MAP_HAS'
                  : mn === 'set'
                    ? 'MAP_SET'
                    : mn === 'join'
                      ? 'JOIN_M'
                      : mn === 'sort'
                        ? 'SORT_M'
                        : mn === 'pair'
                          ? 'PAIR_M'
                          : 'MAP_M';
          recordSplitHit(mKey, [
            { start: st, end: st, makeRep: (s) => `${lead}${s}(`, order: -1_000_000 - span },
            { start: recv.getEnd(), end: openParen + 1, makeRep: () => ',', order: 0 },
          ]);
          walk(recv, nextShadowed);
          for (const arg of n.arguments) walk(arg, nextShadowed);
          return;
        }
      }
    }
    if (
      role === 'worker' &&
      ts.isBinaryExpression(n) &&
      (n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
        n.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken) &&
      n.right.kind === ts.SyntaxKind.NullKeyword &&
      !(
        ts.isBinaryExpression(n.left) &&
        n.left.operatorToken.kind === ts.SyntaxKind.CommaToken
      )
    ) {
      const isEq = n.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken;
      const st = n.getStart(sf);
      const ed = n.getEnd();
      const prev = st > 0 ? code[st - 1]! : '';
      const lead = !isEq && /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
      const span = ed - st;
      recordSplitHit('NEQ_NULL', [
        { start: st, end: st, makeRep: (s) => `${lead}${isEq ? '!' : ''}${s}(`, order: -1_000_000 - span },
        { start: n.left.getEnd(), end: ed, makeRep: () => ')', order: 1_000_000 + span },
      ]);
      walk(n.left, nextShadowed);
      return;
    }
    if (
      ts.isBinaryExpression(n) &&
      (n.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
        n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
        n.operatorToken.kind === ts.SyntaxKind.GreaterThanToken) &&
      ts.isPropertyAccessExpression(n.left) &&
      n.left.questionDotToken === undefined &&
      !ts.isOptionalChain(n.left) &&
      ts.isIdentifier(n.left.name) &&
      n.left.name.text === 'length' &&
      ts.isNumericLiteral(n.right) &&
      n.right.text === '0' &&
      !(
        ts.isBinaryExpression(n.left.expression) &&
        n.left.expression.operatorToken.kind === ts.SyntaxKind.CommaToken
      )
    ) {
      const recv = n.left.expression;
      const st = n.getStart(sf);
      const ed = n.getEnd();
      const prev = st > 0 ? code[st - 1]! : '';
      const isNeq = n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken;
      const key = n.operatorToken.kind === ts.SyntaxKind.GreaterThanToken ? 'LEN_GT0' : 'LEN_EQ0';
      const lead = !isNeq && /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
      const span = ed - st;
      recordSplitHit(key, [
        { start: st, end: st, makeRep: (s) => `${lead}${isNeq ? '!' : ''}${s}(`, order: -1_000_000 - span },
        { start: recv.getEnd(), end: ed, makeRep: () => ')', order: 1_000_000 + span },
      ]);
      walk(recv, nextShadowed);
      return;
    }
    if (
      ts.isPropertyAccessExpression(n) &&
      n.questionDotToken === undefined &&
      !ts.isOptionalChain(n) &&
      ts.isIdentifier(n.name) &&
      (n.name.text === 'length' || (role === 'worker' && n.name.text === 'kind')) &&
      n.expression.kind !== ts.SyntaxKind.SuperKeyword &&
      !(
        ts.isBinaryExpression(n.expression) &&
        n.expression.operatorToken.kind === ts.SyntaxKind.CommaToken
      )
    ) {
      let up: ts.Node = n;
      while (up.parent !== undefined && ts.isParenthesizedExpression(up.parent)) up = up.parent;
      const p = up.parent;
      const isReadOnly =
        p !== undefined &&
        !(ts.isCallExpression(p) && p.expression === up) &&
        !(ts.isNewExpression(p) && p.expression === up) &&
        !(ts.isTaggedTemplateExpression(p) && p.tag === up) &&
        !ts.isDeleteExpression(p) &&
        !ts.isPostfixUnaryExpression(p) &&
        !(
          ts.isPrefixUnaryExpression(p) &&
          (p.operator === ts.SyntaxKind.PlusPlusToken || p.operator === ts.SyntaxKind.MinusMinusToken)
        ) &&
        !isInAssignmentTarget(up);
      if (isReadOnly) {
        const recv = n.expression;
        const st = n.getStart(sf);
        const ed = n.getEnd();
        const prev = st > 0 ? code[st - 1]! : '';
        const lead = /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
        const span = ed - st;
        recordSplitHit(n.name.text === 'length' ? 'LEN_PROP' : 'PROP_KIND', [
          { start: st, end: st, makeRep: (s) => `${lead}${s}(`, order: -1_000_000 - span },
          { start: recv.getEnd(), end: ed, makeRep: () => ')', order: 1_000_000 + span },
        ]);
        walk(recv, nextShadowed);
        return;
      }
    }
    if (
      ts.isPropertyAccessExpression(n) &&
      ts.isIdentifier(n.expression) &&
      ts.isIdentifier(n.name) &&
      !nextShadowed.has(n.expression.text)
    ) {
      const key = `${n.expression.text}.${n.name.text}`;
      if (memberSet.has(key)) {
        recordHit(key, n.getStart(sf), n.getEnd(), (s) => s);
        return;
      }
    }
    if (
      ts.isNewExpression(n) &&
      ts.isIdentifier(n.expression) &&
      !nextShadowed.has(n.expression.text)
    ) {
      const ctorName = n.expression.text;
      const ctorSpec = newFactoryCtors.get(ctorName);
      let hitKey: string | null = ctorSpec !== undefined ? ctorSpec[0] : null;
      if (hitKey === null && topClassNames.has(ctorName)) {
        // W32-R4b: Lazy new-factory for frequent top-level classes (zero TDZ; HOT_RAYCAST_METHODS skipped above)
        hitKey = `NEWCLS_${ctorName}`;
        if (!declRhsMap.has(hitKey)) {
          preferredSyms.set(hitKey, []);
          declRhsMap.set(hitKey, `(...a)=>new ${ctorName}(...a)`);
        }
      }
      if (hitKey !== null) {
        const st = n.getStart(sf);
        const prev = st > 0 ? code[st - 1]! : '';
        const needLead = /[A-Za-z0-9_$]/.test(prev);
        if (n.arguments !== undefined) {
          const openParen = code.indexOf('(', n.expression.getEnd());
          if (openParen !== -1 && openParen < n.getEnd()) {
            recordHit(hitKey, st, openParen, (s) => (needLead ? ` ${s}` : s));
            for (const arg of n.arguments) walk(arg, nextShadowed);
            return;
          }
        } else {
          recordHit(hitKey, st, n.getEnd(), (s) => (needLead ? ` ${s}()` : `${s}()`));
          return;
        }
      }
    }
    if (ts.isIdentifier(n) && !nextShadowed.has(n.text)) {
      const p = n.parent;
      if (n.text === 'String' && ts.isCallExpression(p) && p.expression === n) {
        recordHit('CALL_String', n.getStart(sf), n.getEnd(), (s) => s);
        return;
      }
      if (n.text === 'Number' && ts.isCallExpression(p) && p.expression === n) {
        recordHit('CALL_Number', n.getStart(sf), n.getEnd(), (s) => s);
        return;
      }
      if (globalSet.has(n.text)) {
        const isPropOrDecl =
          (ts.isPropertyAccessExpression(p) && p.name === n) ||
          (ts.isPropertyAssignment(p) && p.name === n) ||
          (ts.isVariableDeclaration(p) && p.name === n) ||
          (ts.isParameter(p) && p.name === n) ||
          (ts.isFunctionDeclaration(p) && p.name === n) ||
          (ts.isClassDeclaration(p) && p.name === n);
        if (!isPropOrDecl) {
          recordHit(n.text, n.getStart(sf), n.getEnd(), (s) => s);
          return;
        }
      }
    }
    ts.forEachChild(n, (c) => walk(c, nextShadowed));
  };
  walk(sf, new Set());

  const edits: { start: number; end: number; rep: string; order?: number }[] = [];
  const decls: string[] = [];
  const minThreshold = 10;

  const winners: {
    readonly key: string;
    readonly list: readonly {
      readonly edits: readonly { start: number; end: number; makeRep: (sym: string) => string; order?: number }[];
    }[];
  }[] = [];
  for (const [key, list] of hits.entries()) {
    const rhs = declRhsMap.get(key);
    if (rhs === undefined) continue;
    let threshold: number;
    if (key === 'HYDRATOR_REG') {
      threshold = 3;
    } else if (key.startsWith('THROW_')) {
      threshold = 3;
    } else if (key.startsWith('NEWCLS_')) {
      const ctorLen = key.length - 7;
      threshold = Math.max(4, Math.ceil((14 + ctorLen) / (ctorLen + 2)));
    } else if (key.startsWith('NEW_')) {
      threshold = 4;
    } else if (key.startsWith('NUM_')) {
      threshold = 16;
    } else if (key.startsWith('TYPEOF_')) {
      threshold = 8;
    } else if (
      key.startsWith('TOFIXED_') ||
      key === 'LEN_EQ0' ||
      key === 'LEN_GT0' ||
      key === 'TRIM_0' ||
      key === 'PUSH_M' ||
      key === 'LEN_PROP' ||
      key === 'MAP_GET' ||
      key === 'MAP_HAS' ||
      key === 'MAP_SET' ||
      key === 'NEQ_NULL' ||
      key === 'PROP_KIND' ||
      key === 'JOIN_M' ||
      key === 'SORT_M' ||
      key === 'PAIR_M' ||
      key === 'MAP_M'
    ) {
      threshold = key === 'PUSH_M' || key === 'LEN_PROP' || key === 'NEQ_NULL' || key === 'PROP_KIND' ? 24 : 4;
    } else if (key === 'VOID_0' || key === 'NULL_VAL') {
      threshold = 50;
    } else if (memberSet.has(key) || globalSet.has(key)) {
      const origLen = key.length;
      threshold = Math.max(3, Math.min(minThreshold, Math.ceil((origLen + 10) / Math.max(1, origLen - 2))));
    } else {
      threshold = minThreshold;
    }
    if (list.length < threshold) continue;
    winners.push({ key, list });
  }
  if (winners.length === 0) return code;
  winners.sort((a, b) => b.list.length - a.list.length);

  const throwWinnerCount = winners.filter((w) => throwCtorByKey.has(w.key)).length;
  const throwFactorySym = throwWinnerCount >= 3 ? pickSym() : null;
  if (throwFactorySym !== null) {
    decls.push(`${throwFactorySym}=c=>(...a)=>{throw new c(...a)}`);
  }
  const lazyThrowWinnerCount = winners.filter((w) => w.key.startsWith('THROW_') && !throwCtorByKey.has(w.key)).length;
  const lazyThrowFactorySym = lazyThrowWinnerCount >= 4 ? pickSym() : null;
  if (lazyThrowFactorySym !== null) {
    decls.push(`${lazyThrowFactorySym}=g=>(...a)=>{throw new(g())(...a)}`);
  }
  const newWinnerCount = winners.filter((w) => newFactoryCtorByKey.has(w.key)).length;
  const newFactorySym = newWinnerCount >= 3 ? pickSym() : null;
  if (newFactorySym !== null) {
    decls.push(`${newFactorySym}=c=>(...a)=>new c(...a)`);
  }
  const lazyNewWinnerCount = winners.filter((w) => w.key.startsWith('NEWCLS_')).length;
  const lazyNewFactorySym = lazyNewWinnerCount >= 4 ? pickSym() : null;
  if (lazyNewFactorySym !== null) {
    decls.push(`${lazyNewFactorySym}=g=>(...a)=>new(g())(...a)`);
  }

  for (const { key, list } of winners) {
    const sym = pickSym(...(preferredSyms.get(key) ?? []));
    if (sym === null) continue;
    const throwCtor = throwFactorySym !== null ? throwCtorByKey.get(key) : undefined;
    const newCtor = newFactorySym !== null ? newFactoryCtorByKey.get(key) : undefined;
    const rhs =
      throwCtor !== undefined
        ? `${throwFactorySym}(${throwCtor})`
        : lazyThrowFactorySym !== null && key.startsWith('THROW_') && !throwCtorByKey.has(key)
          ? `${lazyThrowFactorySym}(()=>${key.slice(6)})`
          : newCtor !== undefined
            ? `${newFactorySym}(${newCtor})`
            : lazyNewFactorySym !== null && key.startsWith('NEWCLS_')
              ? `${lazyNewFactorySym}(()=>${key.slice(7)})`
              : declRhsMap.get(key)!;
    decls.push(`${sym}=${rhs}`);
    for (const item of list) {
      for (const e of item.edits) {
        edits.push({
          start: e.start,
          end: e.end,
          rep: e.makeRep(sym),
          ...(e.order !== undefined ? { order: e.order } : {}),
        });
      }
    }
  }
  if (edits.length === 0) return code;
  edits.sort((a, b) => a.start - b.start || (a.order ?? 0) - (b.order ?? 0) || a.end - b.end);
  const parts: string[] = [`const ${decls.join(',')};`];
  let cur = 0;
  for (const e of edits) {
    if (e.start < cur) continue;
    parts.push(code.slice(cur, e.start), e.rep);
    cur = e.end;
  }
  parts.push(code.slice(cur));
  return parts.join('');
}

/**
 * Lossless ES6+ variable-declaration unification (`W25-R4`):
 * Converts non-exported `const` declarations to `let` (identical block scoping, TDZ, and
 * V8 single-assignment SSA semantics) and merges adjacent sibling `let` statements inside
 * blocks/source-files/switch-clauses (including merging `let _=_B[bid];` with the immediately
 * following declaration) to eliminate `const`/`let` Huffman entropy and redundant `;let ` tokens.
 */
function unifyConstAndMergeAdjacentLets(fileName: string, code: string, role: ChunkCopyRole): string {
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const isPureBlockVarList = (dl: ts.VariableDeclarationList): 'const' | 'let' | null => {
    const scoped = dl.flags & ts.NodeFlags.BlockScoped;
    if (scoped === ts.NodeFlags.Const) return 'const';
    if (scoped === ts.NodeFlags.Let) return 'let';
    return null;
  };
  const isMergeableVarStmt = (st: ts.Statement): 'const' | 'let' | null => {
    if (!ts.isVariableStatement(st)) return null;
    if (st.modifiers !== undefined && st.modifiers.length > 0) return null;
    return isPureBlockVarList(st.declarationList);
  };
  const isProvablyNumericExpr = (expr: ts.Expression): boolean => {
    if (ts.isParenthesizedExpression(expr)) return isProvablyNumericExpr(expr.expression);
    if (ts.isNumericLiteral(expr)) return true;
    if (ts.isPrefixUnaryExpression(expr)) {
      return (
        (expr.operator === ts.SyntaxKind.MinusToken ||
          expr.operator === ts.SyntaxKind.PlusToken ||
          expr.operator === ts.SyntaxKind.TildeToken) &&
        isProvablyNumericExpr(expr.operand)
      );
    }
    if (ts.isBinaryExpression(expr)) {
      const op = expr.operatorToken.kind;
      if (
        op === ts.SyntaxKind.MinusToken ||
        op === ts.SyntaxKind.AsteriskToken ||
        op === ts.SyntaxKind.SlashToken ||
        op === ts.SyntaxKind.PercentToken ||
        op === ts.SyntaxKind.AsteriskAsteriskToken ||
        op === ts.SyntaxKind.LessThanLessThanToken ||
        op === ts.SyntaxKind.GreaterThanGreaterThanToken ||
        op === ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken ||
        op === ts.SyntaxKind.AmpersandToken ||
        op === ts.SyntaxKind.BarToken ||
        op === ts.SyntaxKind.CaretToken
      ) {
        return true;
      }
      if (op === ts.SyntaxKind.PlusToken) {
        return isProvablyNumericExpr(expr.left) && isProvablyNumericExpr(expr.right);
      }
    }
    return false;
  };
  const isNumericForInit = (init: ts.ForInitializer | undefined, varName: string): boolean => {
    if (init === undefined) return false;
    if (ts.isVariableDeclarationList(init)) {
      for (const d of init.declarations) {
        if (ts.isIdentifier(d.name) && d.name.text === varName && d.initializer !== undefined) {
          return isProvablyNumericExpr(d.initializer);
        }
      }
    }
    return false;
  };

  const isProvablyBooleanExpr = (expr: ts.Expression): boolean => {
    if (ts.isParenthesizedExpression(expr)) return isProvablyBooleanExpr(expr.expression);
    if (expr.kind === ts.SyntaxKind.TrueKeyword || expr.kind === ts.SyntaxKind.FalseKeyword) return true;
    if (ts.isPrefixUnaryExpression(expr) && expr.operator === ts.SyntaxKind.ExclamationToken) return true;
    if (ts.isBinaryExpression(expr)) {
      const op = expr.operatorToken.kind;
      return (
        op === ts.SyntaxKind.LessThanToken ||
        op === ts.SyntaxKind.LessThanEqualsToken ||
        op === ts.SyntaxKind.GreaterThanToken ||
        op === ts.SyntaxKind.GreaterThanEqualsToken ||
        op === ts.SyntaxKind.EqualsEqualsToken ||
        op === ts.SyntaxKind.ExclamationEqualsToken ||
        op === ts.SyntaxKind.EqualsEqualsEqualsToken ||
        op === ts.SyntaxKind.ExclamationEqualsEqualsToken ||
        op === ts.SyntaxKind.InstanceOfKeyword ||
        op === ts.SyntaxKind.InKeyword
      );
    }
    return false;
  };
  const isProvablyStringExpr = (expr: ts.Expression): boolean => {
    if (ts.isParenthesizedExpression(expr)) return isProvablyStringExpr(expr.expression);
    if (
      ts.isStringLiteral(expr) ||
      ts.isNoSubstitutionTemplateLiteral(expr) ||
      ts.isTemplateExpression(expr) ||
      ts.isTypeOfExpression(expr)
    ) {
      return true;
    }
    if (ts.isCallExpression(expr)) {
      if (ts.isIdentifier(expr.expression) && expr.expression.text === 'String') return true;
      if (
        ts.isPropertyAccessExpression(expr.expression) &&
        ts.isIdentifier(expr.expression.name) &&
        (expr.expression.name.text === 'trim' ||
          expr.expression.name.text === 'toLowerCase' ||
          expr.expression.name.text === 'toUpperCase' ||
          expr.expression.name.text === 'join')
      ) {
        return true;
      }
    }
    return false;
  };
  const mergeEdits: { start: number; end: number; rep: string }[] = [];
  const constEdits: { start: number; end: number; rep: string }[] = [];
  const mergedCurStarts = new Set<number>();
  const collapsedReturnBlocks = new Set<ts.Block>();

  const visit = (n: ts.Node): void => {
    if (
      role === 'main' &&
      ts.isMethodDeclaration(n) &&
      ts.isIdentifier(n.name) &&
      HOT_RAYCAST_METHODS.has(n.name.text)
    ) {
      return;
    }
    if (
      (role === 'worker' || role === 'main') &&
      ts.isArrowFunction(n) &&
      ts.isBlock(n.body) &&
      n.body.statements.length === 1 &&
      ts.isReturnStatement(n.body.statements[0]!) &&
      n.body.statements[0]!.expression !== undefined
    ) {
      // W32-R4d: Collapse single-return arrow block x=>{return expr} -> x=>expr (skip object/comma/brace-leading expr)
      const retExpr = n.body.statements[0]!.expression;
      const rStart = retExpr.getStart(sf);
      const rEnd = retExpr.getEnd();
      const bStart = n.body.getStart(sf);
      const bEnd = n.body.getEnd();
      const isComma =
        ts.isBinaryExpression(retExpr) && retExpr.operatorToken.kind === ts.SyntaxKind.CommaToken;
      if (
        !isComma &&
        !ts.isObjectLiteralExpression(retExpr) &&
        code[rStart] !== '{' &&
        code[bStart] === '{' &&
        code[bEnd - 1] === '}'
      ) {
        constEdits.push({ start: bStart, end: rStart, rep: '' });
        constEdits.push({ start: rEnd, end: bEnd, rep: '' });
        collapsedReturnBlocks.add(n.body);
      }
    }
    if (
      (role === 'worker' || role === 'main') &&
      ts.isBlock(n) &&
      !collapsedReturnBlocks.has(n) &&
      n.statements.length > 0
    ) {
      const lastStmt = n.statements[n.statements.length - 1]!;
      const lastEnd = lastStmt.getEnd();
      if (
        !ts.isEmptyStatement(lastStmt) &&
        lastEnd > 0 &&
        code[lastEnd - 1] === ';' &&
        code[lastEnd] === '}'
      ) {
        constEdits.push({ start: lastEnd - 1, end: lastEnd, rep: '' });
      }
    }
    if (
      (role === 'worker' || role === 'main') &&
      ts.isArrowFunction(n) &&
      ts.isParenthesizedExpression(n.body)
    ) {
      const inner = n.body.expression;
      const bStart = n.body.getStart(sf);
      const bEnd = n.body.getEnd();
      const iStart = inner.getStart(sf);
      const startsWithBrace = code[iStart] === '{';
      const isComma =
        ts.isBinaryExpression(inner) && inner.operatorToken.kind === ts.SyntaxKind.CommaToken;
      if (
        !startsWithBrace &&
        !ts.isObjectLiteralExpression(inner) &&
        !isComma &&
        code[bStart] === '(' &&
        code[bEnd - 1] === ')'
      ) {
        constEdits.push({ start: bStart, end: bStart + 1, rep: '' });
        constEdits.push({ start: bEnd - 1, end: bEnd, rep: '' });
      }
    }
    if (
      (role === 'worker' || role === 'main') &&
      ts.isArrowFunction(n) &&
      n.parameters.length === 1 &&
      n.parameters[0]!.dotDotDotToken === undefined &&
      n.parameters[0]!.initializer === undefined &&
      ts.isIdentifier(n.parameters[0]!.name)
    ) {
      const pStart = n.parameters[0]!.getStart(sf);
      const pEnd = n.parameters[0]!.getEnd();
      if (pStart > 0 && code[pStart - 1] === '(' && code[pEnd] === ')') {
        const beforeParen = pStart - 2 >= 0 ? code[pStart - 2]! : '';
        constEdits.push({ start: pStart - 1, end: pStart, rep: /[A-Za-z0-9_$]/.test(beforeParen) ? ' ' : '' });
        constEdits.push({ start: pEnd, end: pEnd + 1, rep: '' });
      }
    }
    if (
      (role === 'worker' || role === 'main') &&
      ts.isFunctionExpression(n) &&
      n.name === undefined &&
      n.asteriskToken === undefined &&
      !usesFunctionSpecialBindings(n)
    ) {
      const p = n.parent;
      const safeParent =
        (ts.isCallExpression(p) && p.expression !== n) ||
        (ts.isPropertyAssignment(p) && p.initializer === n) ||
        (ts.isVariableDeclaration(p) && p.initializer === n) ||
        (ts.isReturnStatement(p) && p.expression === n) ||
        ts.isArrayLiteralExpression(p) ||
        ts.isParenthesizedExpression(p);
      if (safeParent) {
        const fnStart = n.getStart(sf);
        const paramsStart = code.indexOf('(', fnStart);
        const bodyStart = n.body.getStart(sf);
        if (paramsStart !== -1 && paramsStart < bodyStart) {
          const isAsync = ts.getModifiers(n)?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) === true;
          const prev = fnStart > 0 ? code[fnStart - 1]! : '';
          const lead = isAsync && /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
          constEdits.push({ start: fnStart, end: paramsStart, rep: `${lead}${isAsync ? 'async ' : ''}` });
          constEdits.push({ start: bodyStart, end: bodyStart, rep: '=>' });
        }
      }
    }
    if (
      (role === 'worker' || role === 'main') &&
      ts.isBinaryExpression(n) &&
      (n.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ||
        n.operatorToken.kind === ts.SyntaxKind.ExclamationEqualsEqualsToken) &&
      ((isProvablyNumericExpr(n.left) && isProvablyNumericExpr(n.right)) ||
        (isProvablyBooleanExpr(n.left) && isProvablyBooleanExpr(n.right)) ||
        (isProvablyStringExpr(n.left) && isProvablyStringExpr(n.right)))
    ) {
      const opStart = n.operatorToken.getStart(sf);
      const opEnd = n.operatorToken.getEnd();
      constEdits.push({
        start: opStart,
        end: opEnd,
        rep: n.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken ? '==' : '!=',
      });
    }
    if (
      (role === 'worker' || role === 'main') &&
      ts.isForStatement(n) &&
      n.incrementor !== undefined &&
      ts.isBinaryExpression(n.incrementor) &&
      (n.incrementor.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken ||
        n.incrementor.operatorToken.kind === ts.SyntaxKind.MinusEqualsToken) &&
      ts.isIdentifier(n.incrementor.left) &&
      ts.isNumericLiteral(n.incrementor.right) &&
      n.incrementor.right.text === '1' &&
      isNumericForInit(n.initializer, n.incrementor.left.text)
    ) {
      const op = n.incrementor.operatorToken.kind === ts.SyntaxKind.PlusEqualsToken ? '++' : '--';
      mergeEdits.push({
        start: n.incrementor.getStart(sf),
        end: n.incrementor.getEnd(),
        rep: `${n.incrementor.left.text}${op}`,
      });
    }
    if (
      ts.isVariableDeclarationList(n) &&
      isPureBlockVarList(n) === 'const' &&
      !(ts.isVariableStatement(n.parent) && n.parent.modifiers !== undefined && n.parent.modifiers.length > 0)
    ) {
      const st = n.getStart(sf);
      if (code.slice(st, st + 5) === 'const') {
        constEdits.push({ start: st, end: st + 5, rep: 'let' });
      }
    }
    const stmts =
      ts.isBlock(n) || ts.isSourceFile(n) || ts.isCaseClause(n) || ts.isDefaultClause(n)
        ? n.statements
        : undefined;
    const convertedNestedFns = new Set<ts.Statement>();
    if ((role === 'worker' || role === 'main') && ts.isBlock(n) && n.statements.length > 0) {
      const hasFnDecl = n.statements.some((s) => ts.isFunctionDeclaration(s));
      if (hasFnDecl) {
        const blockNewTargets = new Set<string>();
        const scanNew = (x: ts.Node): void => {
          if (ts.isNewExpression(x) && ts.isIdentifier(x.expression)) blockNewTargets.add(x.expression.text);
          else if (
            ts.isPropertyAccessExpression(x) &&
            ts.isIdentifier(x.expression) &&
            x.name.text === 'prototype'
          ) {
            blockNewTargets.add(x.expression.text);
          }
          ts.forEachChild(x, scanNew);
        };
        scanNew(n);
        const seenBefore = new Set<string>();
        for (let i = 0; i < n.statements.length; i++) {
          const st = n.statements[i]!;
          if (
            ts.isFunctionDeclaration(st) &&
            st.name !== undefined &&
            st.body !== undefined &&
            st.asteriskToken === undefined &&
            !seenBefore.has(st.name.text) &&
            !blockNewTargets.has(st.name.text) &&
            !usesFunctionSpecialBindings(st)
          ) {
            const fnStart = st.getStart(sf);
            const fnEnd = st.getEnd();
            const paramsStart = code.indexOf('(', st.name.getEnd());
            const bodyStart = st.body.getStart(sf);
            if (paramsStart !== -1 && paramsStart < bodyStart) {
              const isAsync = ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) === true;
              const prevStmt = i > 0 ? n.statements[i - 1]! : undefined;
              const prevIsMergeable =
                prevStmt !== undefined &&
                (isMergeableVarStmt(prevStmt) !== null || convertedNestedFns.has(prevStmt));
              if (prevIsMergeable && code.slice(prevStmt!.getEnd(), fnStart).trim() === '') {
                const pEnd = prevStmt!.getEnd();
                const cutStart = pEnd > 0 && code[pEnd - 1] === ';' ? pEnd - 1 : pEnd;
                mergeEdits.push({
                  start: cutStart,
                  end: paramsStart,
                  rep: `,${st.name.text}=${isAsync ? 'async ' : ''}`,
                });
                mergedCurStarts.add(cutStart);
              } else {
                constEdits.push({
                  start: fnStart,
                  end: paramsStart,
                  rep: `let ${st.name.text}=${isAsync ? 'async ' : ''}`,
                });
              }
              constEdits.push({ start: bodyStart, end: bodyStart, rep: '=>' });
              const nextStmt = i + 1 < n.statements.length ? n.statements[i + 1]! : undefined;
              const nextCh = fnEnd < code.length ? code[fnEnd]! : '';
              if (nextCh !== ';' && nextCh !== '}' && nextCh !== '' && nextStmt !== undefined) {
                constEdits.push({ start: fnEnd, end: fnEnd, rep: ';' });
              }
              convertedNestedFns.add(st);
            }
          }
          for (const id of collectAstIdentifiers(st)) seenBefore.add(id);
        }
      }
    }
    if (stmts !== undefined && stmts.length >= 2) {
      for (let i = 1; i < stmts.length; i++) {
        const prev = stmts[i - 1]!;
        const cur = stmts[i]!;
        const prevKind = isMergeableVarStmt(prev);
        const curKind = isMergeableVarStmt(cur);
        if ((prevKind !== null || convertedNestedFns.has(prev)) && curKind !== null && ts.isVariableStatement(cur)) {
          const pEnd = prev.getEnd();
          const cStart = cur.declarationList.getStart(sf);
          if (code.slice(pEnd, cStart).trim() === '') {
            const kwLen = curKind === 'const' ? 5 : 3;
            const cutStart = pEnd > 0 && code[pEnd - 1] === ';' ? pEnd - 1 : pEnd;
            let cutEnd = cStart + kwLen;
            while (cutEnd < code.length && (code[cutEnd] === ' ' || code[cutEnd] === '\t')) cutEnd++;
            mergeEdits.push({ start: cutStart, end: cutEnd, rep: ',' });
            mergedCurStarts.add(cStart);
            mergedCurStarts.add(cutStart);
          }
        }
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);

  if (mergeEdits.length === 0 && constEdits.length === 0) return code;
  const edits: { start: number; end: number; rep: string }[] = [...mergeEdits];
  for (const ce of constEdits) {
    if (!mergedCurStarts.has(ce.start)) {
      edits.push(ce);
    }
  }
  edits.sort((a, b) => a.start - b.start || a.end - b.end);
  const parts: string[] = [];
  let cur = 0;
  for (const e of edits) {
    if (e.start < cur) continue;
    parts.push(code.slice(cur, e.start), e.rep);
    cur = e.end;
  }
  parts.push(code.slice(cur));
  return parts.join('');
}

/**
 * Deterministic post-minify AST optimization pass (`W15-R1`):
 * Replaces eligible function-body strings and `__sjT`/`__sjS` calls with content-signature-matched
 * per-function `const $=_B[bid];` local array lookups (`$[0]`, `$[1]`, ...) hydrated from
 * `shop-catalogs-v1.json`, plus safe AST-verified stdlib/throw aliasing in `cad.worker`.
 */
export function optimizeChunkWithCopyBlocks(
  fileName: string,
  code: string,
  role: ChunkCopyRole,
  pack: ChunkStringPack,
): string {
  const sectionKey =
    role === 'worker'
      ? 'chunkCopyBlocksWorker'
      : role === 'main'
        ? 'chunkCopyBlocksMain'
        : 'chunkCopyBlocksOcct';
  const committed =
    role === 'worker'
      ? pack.chunkCopyBlocksWorker
      : role === 'main'
        ? pack.chunkCopyBlocksMain
        : pack.chunkCopyBlocksOcct;
  if (committed === undefined) return code;

  const allStrings: string[] = [...pack.copyTable, ...pack.shortCopyTable, ...pack.tinyCopyTable];
  const allMap = new Map<string, number>();
  for (let i = 0; i < allStrings.length; i++) allMap.set(allStrings[i]!, i);

  const objKeyToNegId = new Map<string, number>();
  const committedObjs = committed.o ?? [];
  const committedSubs = committed.s ?? [];
  const dataSubCount = committed.c ?? 0;
  const fBounds = role !== 'occt' ? committed.f : undefined;
  const oObjEndB = fBounds?.[4] ?? committedObjs.length;
  const oTernEndB = fBounds?.[5] ?? committedObjs.length;
  const oQqEndB = fBounds?.[6] ?? committedObjs.length;
  const sObjEndB = fBounds?.[7] ?? dataSubCount;
  const sTernEndB = fBounds?.[8] ?? dataSubCount;
  const sQqEndB = fBounds?.[9] ?? dataSubCount;
  const sEqEndB = fBounds?.[10] ?? dataSubCount;
  const sChainEndB = fBounds?.[11] ?? dataSubCount;
  const gBounds = role !== 'occt' ? committed.g : undefined;
  const oEqEndB = gBounds !== undefined && gBounds.length >= 9 ? gBounds[0]! : committedObjs.length;
  const oPeEndB = gBounds !== undefined && gBounds.length >= 9 ? gBounds[1]! : committedObjs.length;
  const oPqEndB = gBounds !== undefined && gBounds.length >= 9 ? gBounds[2]! : committedObjs.length;
  const sOptEndB = gBounds !== undefined ? (gBounds.length >= 9 ? gBounds[3]! : gBounds[0]!) : dataSubCount;
  const sWriteEndB = gBounds !== undefined ? (gBounds.length >= 9 ? gBounds[4]! : gBounds[1]!) : dataSubCount;
  const sMc0EndB = gBounds !== undefined && gBounds.length >= 9 ? gBounds[5]! : dataSubCount;
  const sPeEndB = gBounds !== undefined && gBounds.length >= 9 ? gBounds[6]! : dataSubCount;
  const sPqEndB = gBounds !== undefined && gBounds.length >= 9 ? gBounds[7]! : dataSubCount;
  const sPwEndB = gBounds !== undefined && gBounds.length >= 9 ? gBounds[8]! : dataSubCount;
  const hasPreWrappedCallables =
    fBounds !== undefined && (fBounds[0]! < committedObjs.length || fBounds[2]! < dataSubCount);
  const hasPreWrappedTmpl =
    hasPreWrappedCallables && (fBounds[1]! > fBounds[0]! || fBounds[3]! > fBounds[2]!);
  const hasPreWrappedObj =
    hasPreWrappedCallables && (oObjEndB > fBounds[1]! || sObjEndB > fBounds[3]!);
  const hydratedObjs: unknown[] = [...committedObjs];
  for (let i = 0; i < committedObjs.length; i++) {
    const k = JSON.stringify(committedObjs[i]);
    if (fBounds !== undefined) {
      const pool =
        i < fBounds[0]!
          ? 'd'
          : i < fBounds[1]!
            ? 'f'
            : i < oObjEndB
              ? 'o'
              : i < oTernEndB
                ? 't'
                : i < oQqEndB
                  ? 'n'
                  : i < oEqEndB
                    ? 'e'
                    : i < oPeEndB
                      ? 'pe'
                      : i < oPqEndB
                        ? 'pq'
                        : 'pw';
      objKeyToNegId.set(`${pool}:${k}`, -(i + 1));
    } else {
      objKeyToNegId.set(k, -(i + 1));
    }
  }
  const subKeyToNegId = new Map<string, number>();
  for (let j = 0; j < committedSubs.length; j++) {
    const row = committedSubs[j]!;
    const negId = -(committedObjs.length + j + 1);
    const decoded = row.map((id) => (id < 0 ? hydratedObjs[-id - 1] : allStrings[id]));
    hydratedObjs.push(decoded);
    if (j >= dataSubCount) {
      subKeyToNegId.set(row.join(','), negId);
    } else if (fBounds !== undefined) {
      const pool =
        j < fBounds[2]!
          ? 'd'
          : j < fBounds[3]!
            ? 'f'
            : j < sObjEndB
              ? 'o'
              : j < sTernEndB
                ? 't'
                : j < sQqEndB
                  ? 'n'
                  : j < sEqEndB
                    ? 'e'
                    : j < sChainEndB
                      ? 'c'
                      : j < sOptEndB
                        ? 'q'
                        : j < sWriteEndB
                          ? 'w'
                          : j < sMc0EndB
                            ? 'm'
                            : j < sPeEndB
                              ? 'pe'
                              : j < sPqEndB
                                ? 'pq'
                                : j < sPwEndB
                                  ? 'pw'
                                  : 'cm';
      const dk = pool === 'n' || pool === 'e' ? JSON.stringify(decoded[0]) : JSON.stringify(decoded);
      const lookup = `${pool}:${dk}`;
      if (!objKeyToNegId.has(lookup)) objKeyToNegId.set(lookup, negId);
    } else {
      const dk = JSON.stringify(decoded);
      if (!objKeyToNegId.has(dk)) objKeyToNegId.set(dk, negId);
    }
  }
  const itemToId = (it: ChunkCollectedItem): number | undefined => {
    if (it.objKey !== undefined) {
      if (fBounds !== undefined) {
        const pool =
          it.kind === 'tmpl'
            ? 'f'
            : it.kind === 'obj-keys' || it.kind === 'obj-keys-spread'
              ? 'o'
              : it.kind === 'tern-prim'
                ? 't'
                : it.kind === 'qq-prim'
                  ? 'n'
                  : it.kind === 'eq-prim' || it.kind === 'neq-prim'
                    ? 'e'
                    : it.kind === 'chain-read'
                      ? 'c'
                      : it.kind === 'opt-read'
                        ? 'q'
                        : it.kind === 'prop-write'
                          ? 'w'
                          : it.kind === 'method-call-0'
                            ? 'm'
                            : it.kind === 'prop-eq' || it.kind === 'prop-neq'
                              ? 'pe'
                              : it.kind === 'prop-qq'
                                ? 'pq'
                                : it.kind === 'prop-write-lit'
                                  ? 'pw'
                                  : it.kind === 'chain-method' || it.kind === 'chain-method-0'
                                    ? 'cm'
                                    : 'd';
        return objKeyToNegId.get(`${pool}:${it.objKey}`);
      }
      return objKeyToNegId.get(it.objKey);
    }
    return allMap.get(it.value);
  };
  const resolveSubArrayId = (ids: readonly number[]): number | undefined =>
    subKeyToNegId.get(ids.join(','));

  const blockSigToId = new Map<string, number>();
  for (let i = 0; i < committed.b.length; i++) {
    blockSigToId.set(committed.b[i]!.join(','), i);
  }
  const singleIdToIdx = new Map<number, number>();
  for (let i = 0; i < committed.k.length; i++) {
    singleIdToIdx.set(committed.k[i]!, i);
  }
  const propIdToIdx = new Map<number, number>();
  const committedProps = committed.p ?? [];
  for (let i = 0; i < committedProps.length; i++) {
    propIdToIdx.set(committedProps[i]!, i);
  }

  const { sf, fnGroups, orphans, propAccesses, preHydrationNames } = scanChunkCopyItems(
    fileName,
    code,
    role,
    pack.copyTable,
    pack.shortCopyTable,
  );
  const chunkIdents = collectAstIdentifiers(sf);
  const pickShortSym = (preferred: readonly string[], fallback: string): string => {
    for (const c of preferred) {
      if (!chunkIdents.has(c)) {
        chunkIdents.add(c);
        return c;
      }
    }
    for (const p of ['$', '_']) {
      for (const ch of 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
        const cand = `${p}${ch}`;
        if (!chunkIdents.has(cand)) {
          chunkIdents.add(cand);
          return cand;
        }
      }
    }
    return fallback;
  };
  const bSym = pickShortSym(['_B', '$B'], '__sjB_c');
  const kSym = pickShortSym(['_K', '$K'], '__sjK_c');
  const pSym = pickShortSym(['_P', '$P'], '__sjP_c');
  const qSym = pickShortSym(['_q', '$q', '_Q', '$Q'], '__sjQ');
  const aSym = pickShortSym(['_a', '$a', '_A0', '$A0'], '__sjA0');
  const vSym = pickShortSym(['_v', '$v', '_V', '$V'], '__sjV');
  const vArrowSym = pickShortSym(['_z', '$z', '_Z', '$Z'], '__sjVA');
  const uSym = pickShortSym(['_u', '$u', '_U', '$U'], '__sjU0');
  const u2Sym = pickShortSym(['_y', '$y', '_Y', '$Y'], '__sjU1');
  const wSym = pickShortSym(['_w', '$w', '_W', '$W'], '__sjW');
  const iterSym = pickShortSym(['_i', '$i', '_I', '$I'], '__sjI');
  const exprIterSym = pickShortSym(['_e', '$e', '_E', '$E'], '__sjE');
  const cloneSym = pickShortSym(['_c', '$c', '_k', '$k'], '__sjC');
  const fmtSym = pickShortSym(['_f', '$f', '_t', '$t'], '__sjF');
  const objSym = pickShortSym(['_o', '$o', '_m', '$m'], '__sjO');
  const slotHelperSym = pickShortSym(['_s', '$s', '_S', '$S'], '__sjSlot');
  const minCount = 2;
  const edits: { start: number; end: number; rep: string; order?: number }[] = [];
  let usedB = false;
  let usedV = false;
  let usedVArrow = false;
  let usedU = false;
  let usedU2 = false;
  let usedW = false;
  let usedIter = false;
  let usedExprIter = false;
  let usedK = false;
  let usedP = false;
  let usedClone = false;
  let usedFmt = false;
  let usedObj = false;
  let usedCursorObj = false;
  let usedCursorFmt = false;
  let usedCursorPropRead = false;
  let usedCursorMethodCall = false;

  const formatExprRep = (
    start: number,
    end: number,
    ref: string,
    kind: ChunkCollectedItem['kind'],
  ): string => {
    if (kind === 'quasi') return `\${${ref}}`;
    if (kind === 'prop') return `[${ref}]`;
    if (kind === 'prop-opt') return `?.[${ref}]`;
    if (kind === 'obj-flat') return `{...${ref}}`;
    if (kind === 'arr-flat') return `[...${ref}]`;
    if (kind === 'obj-spread') return `...${ref}`;
    const expr = kind === 'obj-deep' ? ((usedClone = true), `${cloneSym}(${ref})`) : ref;
    const prev = start > 0 ? code[start - 1]! : '';
    const nextCh = end < code.length ? code[end]! : '';
    const lead = /[A-Za-z0-9_$]/.test(prev) ? ' ' : '';
    const trail = /[A-Za-z0-9_$]/.test(expr[expr.length - 1]!) && /[A-Za-z0-9_$]/.test(nextCh) ? ' ' : '';
    return `${lead}${expr}${trail}`;
  };

  const emitItemEdits = (it: ChunkCollectedItem, ref: string, cursorSym?: string): void => {
    const itemSpan = it.end - it.start;
    if (it.kind === 'method-call' && it.spans !== undefined && it.spans.length === 2) {
      const fused = cursorSym !== undefined && isCursorFusedItem(it, role);
      const [bStart, bEnd] = it.spans[0]!;
      const [propEnd, openParenPlus1] = it.spans[1]!;
      if (fused) {
        usedCursorPropRead = true;
        usedCursorMethodCall = true;
        const lead = /[A-Za-z0-9_$]/.test(it.start > 0 ? code[it.start - 1]! : '') ? ' ' : '';
        edits.push({ start: it.start, end: bStart, rep: `${lead}${cursorSym}(`, order: -itemSpan });
        edits.push({ start: bEnd, end: openParenPlus1, rep: ',', order: itemSpan });
      } else {
        edits.push({ start: bEnd, end: propEnd, rep: `[${ref}]`, order: itemSpan });
      }
      return;
    }
    if (it.kind === 'prop-read' && it.spans !== undefined && it.spans.length === 1) {
      const fused = cursorSym !== undefined && isCursorFusedItem(it, role);
      const [bStart, bEnd] = it.spans[0]!;
      if (fused) {
        usedCursorPropRead = true;
        const lead = /[A-Za-z0-9_$]/.test(it.start > 0 ? code[it.start - 1]! : '') ? ' ' : '';
        edits.push({ start: it.start, end: bStart, rep: `${lead}${cursorSym}(`, order: -itemSpan });
        edits.push({ start: bEnd, end: it.end, rep: ')', order: itemSpan });
      } else {
        edits.push({ start: bEnd, end: it.end, rep: `[${ref}]`, order: itemSpan });
      }
      return;
    }
    if (it.kind === 'chain-method' && it.spans !== undefined && it.spans.length === 2) {
      const fused = cursorSym !== undefined && isCursorFusedItem(it, role);
      const [bStart, bEnd] = it.spans[0]!;
      const [, openParenPlus1] = it.spans[1]!;
      const lead = /[A-Za-z0-9_$]/.test(it.start > 0 ? code[it.start - 1]! : '') ? ' ' : '';
      if (fused) {
        usedCursorFmt = true;
        edits.push({ start: it.start, end: bStart, rep: `${lead}${cursorSym}(`, order: -itemSpan });
      } else {
        edits.push({ start: it.start, end: bStart, rep: `${lead}${ref}(`, order: -itemSpan });
      }
      edits.push({ start: bEnd, end: openParenPlus1, rep: ',', order: itemSpan });
      return;
    }
    if (
      (it.kind === 'tmpl' ||
        it.kind === 'obj-keys' ||
        it.kind === 'obj-keys-spread' ||
        it.kind === 'tern-prim' ||
        it.kind === 'qq-prim' ||
        it.kind === 'eq-prim' ||
        it.kind === 'neq-prim' ||
        it.kind === 'chain-read' ||
        it.kind === 'opt-read' ||
        it.kind === 'prop-write' ||
        it.kind === 'prop-write-lit' ||
        it.kind === 'prop-eq' ||
        it.kind === 'prop-neq' ||
        it.kind === 'prop-qq' ||
        it.kind === 'method-call-0' ||
        it.kind === 'chain-method-0') &&
      it.spans !== undefined &&
      it.spans.length > 0
    ) {
      const fused = cursorSym !== undefined && isCursorFusedItem(it, role);
      const lead = /[A-Za-z0-9_$]/.test(it.start > 0 ? code[it.start - 1]! : '') ? ' ' : '';
      let prefix: string;
      const isNegEq = it.kind === 'neq-prim' || it.kind === 'prop-neq';
      if (fused) {
        if (
          it.kind === 'tern-prim' ||
          it.kind === 'qq-prim' ||
          it.kind === 'eq-prim' ||
          it.kind === 'neq-prim' ||
          it.kind === 'chain-read' ||
          it.kind === 'opt-read' ||
          it.kind === 'prop-write' ||
          it.kind === 'prop-write-lit' ||
          it.kind === 'prop-eq' ||
          it.kind === 'prop-neq' ||
          it.kind === 'prop-qq' ||
          it.kind === 'method-call-0' ||
          it.kind === 'chain-method-0'
        ) {
          usedCursorFmt = true;
          prefix = isNegEq ? `!${cursorSym}(` : `${lead}${cursorSym}(`;
        } else if (it.kind === 'tmpl') {
          usedFmt = true;
          usedCursorFmt = true;
          prefix = `${lead}${cursorSym}(`;
        } else {
          usedObj = true;
          usedCursorObj = true;
          prefix = it.kind === 'obj-keys-spread' ? `...${cursorSym}(` : `${lead}${cursorSym}(`;
        }
      } else if (hasPreWrappedCallables && it.objKey !== undefined) {
        if (it.kind === 'tmpl') {
          usedFmt = true;
        } else if (it.kind === 'obj-keys' || it.kind === 'obj-keys-spread') {
          usedObj = true;
        }
        prefix =
          it.kind === 'obj-keys-spread'
            ? `...${ref}(`
            : isNegEq
              ? `!${ref}(`
              : `${lead}${ref}(`;
      } else {
        const fnSym = it.kind === 'tmpl' ? ((usedFmt = true), fmtSym) : ((usedObj = true), objSym);
        prefix =
          it.kind === 'obj-keys-spread'
            ? `...${fnSym}(${ref},`
            : `${lead}${fnSym}(${ref},`;
      }
      edits.push({ start: it.start, end: it.spans[0]![0], rep: prefix, order: -itemSpan });
      for (let j = 1; j < it.spans.length; j++) {
        edits.push({ start: it.spans[j - 1]![1], end: it.spans[j]![0], rep: ',' });
      }
      const lastSpanEnd = it.spans[it.spans.length - 1]![1];
      edits.push({
        start: lastSpanEnd,
        end: it.end,
        rep: ')',
        order: lastSpanEnd === it.end ? -3_000_000 + itemSpan : itemSpan,
      });
      return;
    }
    edits.push({ start: it.start, end: it.end, rep: formatExprRep(it.start, it.end, ref, it.kind) });
  };

  const SLOT_KEY_ALPHA = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ$_';
  const SLOT_KEY_HI = '_$ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const SLOT_KEY_MAX = SLOT_KEY_ALPHA.length + SLOT_KEY_HI.length * SLOT_KEY_ALPHA.length;
  const slotRef = (base: string, idx: number): string => {
    if (role !== 'occt') {
      if (idx < SLOT_KEY_ALPHA.length) return `${base}.${SLOT_KEY_ALPHA[idx]!}`;
      if (idx < SLOT_KEY_MAX) {
        const hi = Math.floor(idx / SLOT_KEY_ALPHA.length) - 1;
        return `${base}.${SLOT_KEY_HI[hi]!}${SLOT_KEY_ALPHA[idx % SLOT_KEY_ALPHA.length]!}`;
      }
    }
    return `${base}[${String(idx)}]`;
  };

  const emitSingle = (it: ChunkCollectedItem): void => {
    const id = itemToId(it);
    if (id === undefined) return;
    const sIdx = singleIdToIdx.get(id);
    if (sIdx === undefined) return;
    usedK = true;
    const ref = slotRef(kSym, sIdx);
    emitItemEdits(it, ref);
  };

  const isTopLevelNonExportedFnBlock = (blk: ts.Block): boolean => {
    if (role === 'occt' || blk.parent === undefined) return false;
    if (
      ts.isFunctionDeclaration(blk.parent) &&
      blk.parent.parent === sf &&
      blk.parent.name !== undefined &&
      blk.parent.asteriskToken === undefined &&
      !(ts.getModifiers(blk.parent)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true) &&
      !usesFunctionSpecialBindings(blk.parent)
    ) {
      return true;
    }
    if (
      ts.isArrowFunction(blk.parent) &&
      blk.parent.parent !== undefined &&
      ts.isVariableDeclaration(blk.parent.parent) &&
      ts.isIdentifier(blk.parent.parent.name) &&
      blk.parent.parent.initializer === blk.parent &&
      blk.parent.parent.parent !== undefined &&
      ts.isVariableDeclarationList(blk.parent.parent.parent) &&
      blk.parent.parent.parent.parent !== undefined &&
      ts.isVariableStatement(blk.parent.parent.parent.parent) &&
      blk.parent.parent.parent.parent.parent === sf &&
      !(
        ts.getModifiers(blk.parent.parent.parent.parent)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true
      ) &&
      !usesFunctionSpecialBindings(blk.parent)
    ) {
      return true;
    }
    return false;
  };

  const layoutByBlock = new Map<ts.Block, BlockSlotLayout>();
  const singleFallbackBlocks: ts.Block[] = [];
  const isSingleMixedObjTopFn = (blk: ts.Block, items: readonly ChunkCollectedItem[]): boolean =>
    role !== 'occt' &&
    items.length === 1 &&
    items[0]!.kind === 'obj-keys' &&
    blk.parent !== undefined &&
    ts.isFunctionDeclaration(blk.parent) &&
    blk.parent.parent === sf &&
    blk.parent.name !== undefined &&
    blk.parent.asteriskToken === undefined &&
    !(ts.getModifiers(blk.parent)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true) &&
    usesFunctionSpecialBindings(blk.parent);

  for (const [blk, items] of fnGroups.entries()) {
    if (
      items.length >= minCount ||
      (items.length === 1 && (isTopLevelNonExportedFnBlock(blk) || isSingleMixedObjTopFn(blk, items)))
    ) {
      const mappedIds: number[] = [];
      let allMapped = true;
      for (const it of items) {
        const id = itemToId(it);
        if (id === undefined) {
          allMapped = false;
          break;
        }
        mappedIds.push(id);
      }
      if (allMapped) {
        const layout = planBlockSlotLayout(
          blk,
          items,
          mappedIds,
          sf,
          role,
          resolveSubArrayId,
          isTopLevelNonExportedFnBlock(blk),
        );
        if (layout.row.length > 0 && blockSigToId.has(layout.row.join(','))) {
          layoutByBlock.set(blk, layout);
          continue;
        }
      }
    }
    singleFallbackBlocks.push(blk);
  }
  for (const blk of singleFallbackBlocks) {
    for (const it of fnGroups.get(blk)!) emitSingle(it);
  }

  const preambleSyms = new Set([
    bSym,
    kSym,
    pSym,
    qSym,
    aSym,
    vSym,
    vArrowSym,
    uSym,
    u2Sym,
    wSym,
    iterSym,
    exprIterSym,
    cloneSym,
    fmtSym,
    objSym,
    slotHelperSym,
  ]);

  const pickFreshLocal = (
    pool: readonly string[],
    blocked: ReadonlySet<string>,
    prefix: string,
    extra?: ReadonlySet<string>,
    skip?: string,
  ): string => {
    for (const cand of pool) {
      if (
        cand !== skip &&
        !blocked.has(cand) &&
        !preambleSyms.has(cand) &&
        (extra === undefined || !extra.has(cand))
      ) {
        return cand;
      }
    }
    for (let i = 0; ; i++) {
      const cand = i === 0 ? prefix : `${prefix}${String(i)}`;
      if (
        cand !== skip &&
        !blocked.has(cand) &&
        !preambleSyms.has(cand) &&
        (extra === undefined || !extra.has(cand))
      ) {
        return cand;
      }
    }
  };

  const emitBlockBody = (
    blk: ts.Block,
    layout: BlockSlotLayout,
    binding:
      | { readonly mode: 'direct'; readonly bid: number }
      | { readonly mode: 'cls-arr'; readonly arrSym: string; readonly idx: number }
      | { readonly mode: 'fn-param' }
      | { readonly mode: 'fn-cursor-only' }
      | { readonly mode: 'fn-both-cursor' },
    reserved?: ReadonlySet<string>,
  ): { readonly vName: string; readonly pName: string } => {
    const items = fnGroups.get(blk)!;
    const blkIdents = collectAstIdentifiers(blk.parent !== undefined && isAstFunctionLike(blk.parent) ? blk.parent : blk);
    const vName = pickFreshLocal(SINGLE_CHAR_V_POOL, blkIdents, '$_', reserved);
    const insPos = getBlockInsertOffset(blk, sf);
    usedB = true;
    const cursorByBlock = new Map<ts.Node, string>();
    let outerCursorBind = '';
    let outerPName = '';
    for (const sp of layout.seqPlans) {
      const subIdentRoot =
        sp.block.parent !== undefined &&
        (ts.isArrowFunction(sp.block.parent) ||
          ts.isCatchClause(sp.block.parent) ||
          isAstFunctionLike(sp.block.parent) ||
          ts.isForStatement(sp.block.parent) ||
          ts.isForOfStatement(sp.block.parent) ||
          ts.isForInStatement(sp.block.parent))
          ? sp.block.parent
          : sp.block;
      const subIdents = sp.block === blk ? blkIdents : collectAstIdentifiers(subIdentRoot);
      const pName = pickFreshLocal(SINGLE_CHAR_P_POOL, subIdents, '$p', reserved, vName);
      cursorByBlock.set(sp.block, pName);
      usedIter = true;
      const useSubFactory = role !== 'occt' && sp.startOffset >= 0;
      const iterInit =
        sp.startOffset === -1
          ? `${iterSym}(${vName})`
          : useSubFactory
            ? `${slotRef(vName, sp.startOffset)}()`
            : `${iterSym}(${slotRef(vName, sp.startOffset)})`;
      if (useSubFactory) usedExprIter = true;
      if (sp.block === blk) {
        outerPName = pName;
        if (binding.mode !== 'fn-cursor-only' && binding.mode !== 'fn-both-cursor') {
          outerCursorBind = `,${pName}=${iterInit}`;
        }
      } else if (sp.wrapMode === 'expr-iife') {
        usedExprIter = true;
        const stStart = sp.block.getStart(sf);
        const stEnd = sp.block.getEnd();
        const spanLen = stEnd - stStart;
        const expr = sp.block as ts.Expression;
        const needsParens =
          code[stStart] === '{' ||
          ts.isObjectLiteralExpression(expr) ||
          (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.CommaToken);
        const lead = stStart > 0 && /[A-Za-z0-9_$]/.test(code[stStart - 1]!) ? ' ' : '';
        edits.push({
          start: stStart,
          end: stStart,
          rep: useSubFactory
            ? `${lead}${slotRef(vName, sp.startOffset)}(${pName}=>${needsParens ? '(' : ''}`
            : `${lead}${exprIterSym}(${slotRef(vName, sp.startOffset)},${pName}=>${needsParens ? '(' : ''}`,
          order: -1_000_000 - spanLen,
        });
        edits.push({ start: stEnd, end: stEnd, rep: needsParens ? '))' : ')', order: -2_000_000 + spanLen });
      } else if (sp.wrapMode === 'braces') {
        const stStart = sp.block.getStart(sf);
        const stEnd = sp.block.getEnd();
        const spanLen = stEnd - stStart;
        const trimSpace = stStart > 0 && code[stStart - 1] === ' ' && !/[A-Za-z0-9_$]/.test(code[stStart - 2] ?? '') ? 0 : stStart > 0 && code[stStart - 1] === ' ' ? 1 : 0;
        edits.push({ start: stStart - trimSpace, end: stStart, rep: `{let ${pName}=${iterInit};`, order: -1_000_000 - spanLen });
        edits.push({ start: stEnd, end: stEnd, rep: '}', order: -2_000_000 + spanLen });
      } else if (sp.wrapMode === 'arrow-expr') {
        const stStart = sp.block.getStart(sf);
        const stEnd = sp.block.getEnd();
        const spanLen = stEnd - stStart;
        const expr = sp.block as ts.Expression;
        if (canWrapExprAsArrowIife(expr)) {
          usedExprIter = true;
          const needsParens =
            code[stStart] === '{' ||
            ts.isObjectLiteralExpression(expr) ||
            (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.CommaToken);
          edits.push({
            start: stStart,
            end: stStart,
            rep: useSubFactory
              ? `${slotRef(vName, sp.startOffset)}(${pName}=>${needsParens ? '(' : ''}`
              : `${exprIterSym}(${slotRef(vName, sp.startOffset)},${pName}=>${needsParens ? '(' : ''}`,
            order: -1_000_000 - spanLen,
          });
          edits.push({ start: stEnd, end: stEnd, rep: needsParens ? '))' : ')', order: -2_000_000 + spanLen });
        } else {
          edits.push({ start: stStart, end: stStart, rep: `{let ${pName}=${iterInit};return `, order: -1_000_000 - spanLen });
          edits.push({ start: stEnd, end: stEnd, rep: '}', order: -2_000_000 + spanLen });
        }
      } else if (sp.wrapMode === 'case-braces') {
        const clause = sp.block as ts.CaseClause | ts.DefaultClause;
        const stStart = clause.statements[0]!.getStart(sf);
        const stEnd = clause.statements[clause.statements.length - 1]!.getEnd();
        const spanLen = stEnd - stStart;
        edits.push({ start: stStart, end: stStart, rep: `{let ${pName}=${iterInit};`, order: -1_000_000 - spanLen });
        edits.push({ start: stEnd, end: stEnd, rep: '}', order: -2_000_000 + spanLen });
      } else {
        const subIns = getBlockInsertOffset(sp.block as ts.Block, sf);
        edits.push({ start: subIns, end: subIns, rep: `let ${pName}=${iterInit};`, order: -500_000 });
      }
    }
    if (binding.mode === 'fn-cursor-only' || binding.mode === 'fn-both-cursor') {
      // Cursor (and `_`) already injected as outer wrapper parameters — zero block preamble!
    } else if (binding.mode === 'fn-param') {
      if (outerCursorBind.length > 0) {
        edits.push({ start: insPos, end: insPos, rep: `let ${outerCursorBind.slice(1)};`, order: -750_000 });
      }
    } else if (binding.mode === 'cls-arr') {
      const clsCursorOnly =
        outerPName.length > 0 &&
        layout.seqPlans.length === 1 &&
        layout.seqPlans[0]!.startOffset === -1 &&
        layout.indexedMap.size === 0;
      const clsRef = slotRef(binding.arrSym, binding.idx);
      edits.push({
        start: insPos,
        end: insPos,
        rep: clsCursorOnly
          ? `let ${outerPName}=${iterSym}(${clsRef});`
          : `let ${vName}=${clsRef}${outerCursorBind};`,
        order: -750_000,
      });
    } else {
      const directCursorOnly =
        outerPName.length > 0 &&
        layout.seqPlans.length === 1 &&
        layout.seqPlans[0]!.startOffset === -1 &&
        layout.indexedMap.size === 0;
      const directRef = `${bSym}[${String(binding.bid)}]`;
      edits.push({
        start: insPos,
        end: insPos,
        rep: directCursorOnly
          ? `let ${outerPName}=${iterSym}(${directRef});`
          : `let ${vName}=${directRef}${outerCursorBind};`,
        order: -750_000,
      });
    }
    for (const it of items) {
      const seqBlk = layout.seqItemToBlock.get(it);
      const cSym = seqBlk !== undefined ? cursorByBlock.get(seqBlk)! : undefined;
      const ref =
        cSym !== undefined
          ? `${cSym}()`
          : slotRef(vName, layout.indexedMap.get(itemToId(it)!)!);
      emitItemEdits(it, ref, cSym);
    }
    return { vName, pName: outerPName };
  };

  const singleItemBlocksOpt = new Set<ts.Block>();
  for (const blk of layoutByBlock.keys()) {
    const grp = fnGroups.get(blk);
    if ((grp?.length ?? 0) < minCount && !(grp !== undefined && isSingleMixedObjTopFn(blk, grp))) {
      singleItemBlocksOpt.add(blk);
    }
  }
  const { wrappedUnits, wrappedBlockSet, plainArrows } = planChunkBlockWrapping(
    sf,
    code,
    role,
    new Set(layoutByBlock.keys()),
    preHydrationNames,
    singleItemBlocksOpt,
  );
  const handledBlocks = new Set<ts.Block>();
  let seqCursor = 0;
  const stmtLeadSemi = (pos: number): string =>
    pos > 0 && !/[;{}\n\r]/.test(code[pos - 1]!) ? ';' : '';

  for (const unit of wrappedUnits) {
    const unitBlks = unit.kind === 'cls' ? unit.blocks : [unit.block];
    let seqMatch = seqCursor + unitBlks.length <= committed.b.length;
    if (seqMatch) {
      for (let j = 0; j < unitBlks.length; j++) {
        const layout = layoutByBlock.get(unitBlks[j]!)!;
        if (committed.b[seqCursor + j]!.join(',') !== layout.row.join(',')) {
          seqMatch = false;
          break;
        }
      }
    }
    if (!seqMatch) continue;
    seqCursor += unitBlks.length;

    if (unit.kind === 'fn') {
      const layout = layoutByBlock.get(unit.block)!;
      const outerSp = layout.seqPlans.find((sp) => sp.block === unit.block);
      const useCursorOnly =
        unit.canArrow &&
        outerSp !== undefined &&
        outerSp.startOffset === -1 &&
        layout.seqPlans.length === 1 &&
        layout.indexedMap.size === 0;
      const useBothCursor =
        unit.canArrow &&
        !useCursorOnly &&
        outerSp !== undefined &&
        outerSp.startOffset === layout.row.length - 1;
      const { vName, pName } = emitBlockBody(
        unit.block,
        layout,
        useCursorOnly
          ? { mode: 'fn-cursor-only' }
          : useBothCursor
            ? { mode: 'fn-both-cursor' }
            : { mode: 'fn-param' },
      );
      const fnStart = unit.stmt.getStart(sf);
      const fnEnd = unit.stmt.getEnd();
      const paramsStart = code.indexOf('(', unit.stmt.name!.getEnd());
      const bodyStart = unit.block.getStart(sf);
      const bodyEnd = unit.block.getEnd();
      if (unit.canArrow) {
        const hasParams = unit.stmt.parameters.length > 0;
        if (useCursorOnly) {
          edits.push({
            start: fnStart,
            end: paramsStart + 1,
            rep: `${stmtLeadSemi(fnStart)}let ${unit.name}=${uSym}(${unit.isAsync ? 'async ' : ''}(${pName}${hasParams ? ',' : ''}`,
            order: 1,
          });
          usedU = true;
        } else if (useBothCursor) {
          edits.push({
            start: fnStart,
            end: paramsStart + 1,
            rep: `${stmtLeadSemi(fnStart)}let ${unit.name}=${u2Sym}(${unit.isAsync ? 'async ' : ''}(${vName},${pName}${hasParams ? ',' : ''}`,
            order: 1,
          });
          usedU2 = true;
        } else {
          edits.push({
            start: fnStart,
            end: paramsStart + 1,
            rep: `${stmtLeadSemi(fnStart)}let ${unit.name}=${vArrowSym}(${unit.isAsync ? 'async ' : ''}(${vName}${hasParams ? ',' : ''}`,
            order: 1,
          });
          usedVArrow = true;
        }
        const hasBodyPreamble = outerSp !== undefined && !useCursorOnly && !useBothCursor;
        const singleStmt = unit.block.statements.length === 1 ? unit.block.statements[0] : undefined;
        if (!hasBodyPreamble && singleStmt !== undefined && ts.isReturnStatement(singleStmt) && singleStmt.expression !== undefined) {
          const expr = singleStmt.expression;
          const exprStart = expr.getStart(sf);
          const exprEnd = expr.getEnd();
          const needsParens =
            code[exprStart] === '{' ||
            ts.isObjectLiteralExpression(expr) ||
            (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.CommaToken);
          edits.push({ start: bodyStart, end: exprStart, rep: needsParens ? '=>(' : '=>', order: 0 });
          edits.push({ start: exprEnd, end: bodyEnd, rep: needsParens ? ')' : '', order: 0 });
        } else {
          edits.push({ start: bodyStart, end: bodyStart, rep: '=>', order: 0 });
        }
      } else {
        const kw = `${unit.isAsync ? 'async ' : ''}function${unit.isGen ? '*' : ''}`;
        edits.push({
          start: fnStart,
          end: paramsStart,
          rep: `${stmtLeadSemi(fnStart)}let ${unit.name}=${vSym}(${vName}=>${kw}`,
          order: 1,
        });
        usedV = true;
      }
      edits.push({ start: fnEnd, end: fnEnd, rep: ');', order: -1 });
      handledBlocks.add(unit.block);
    } else if (unit.kind === 'var-arrow') {
      const layout = layoutByBlock.get(unit.block)!;
      const outerSp = layout.seqPlans.find((sp) => sp.block === unit.block);
      const useCursorOnly =
        outerSp !== undefined &&
        outerSp.startOffset === -1 &&
        layout.seqPlans.length === 1 &&
        layout.indexedMap.size === 0;
      const useBothCursor =
        !useCursorOnly && outerSp !== undefined && outerSp.startOffset === layout.row.length - 1;
      const { vName, pName } = emitBlockBody(
        unit.block,
        layout,
        useCursorOnly
          ? { mode: 'fn-cursor-only' }
          : useBothCursor
            ? { mode: 'fn-both-cursor' }
            : { mode: 'fn-param' },
      );
      const arrStart = unit.arrow.getStart(sf);
      const arrEnd = unit.arrow.getEnd();
      const arrowTokStart = unit.arrow.equalsGreaterThanToken.getStart(sf);
      const hasParams = unit.arrow.parameters.length > 0;
      const wrapFnSym = useCursorOnly
        ? ((usedU = true), uSym)
        : useBothCursor
          ? ((usedU2 = true), u2Sym)
          : ((usedVArrow = true), vArrowSym);
      const injectedParams = useCursorOnly ? pName : useBothCursor ? `${vName},${pName}` : vName;
      const openParen = code.indexOf('(', arrStart);
      if (openParen !== -1 && openParen < arrowTokStart) {
        edits.push({
          start: arrStart,
          end: openParen + 1,
          rep: `${wrapFnSym}(${unit.isAsync ? 'async ' : ''}(${injectedParams}${hasParams ? ',' : ''}`,
          order: 1,
        });
      } else {
        const p0 = unit.arrow.parameters[0]!;
        edits.push({
          start: arrStart,
          end: p0.getStart(sf),
          rep: `${wrapFnSym}(${unit.isAsync ? 'async ' : ''}(${injectedParams},`,
          order: 1,
        });
        edits.push({ start: p0.getEnd(), end: p0.getEnd(), rep: ')', order: 0 });
      }
      const bodyStart = unit.block.getStart(sf);
      const bodyEnd = unit.block.getEnd();
      const hasBodyPreamble = outerSp !== undefined && !useCursorOnly && !useBothCursor;
      const singleStmt = unit.block.statements.length === 1 ? unit.block.statements[0] : undefined;
      if (!hasBodyPreamble && singleStmt !== undefined && ts.isReturnStatement(singleStmt) && singleStmt.expression !== undefined) {
        const expr = singleStmt.expression;
        const exprStart = expr.getStart(sf);
        const exprEnd = expr.getEnd();
        const needsParens =
          code[exprStart] === '{' ||
          ts.isObjectLiteralExpression(expr) ||
          (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.CommaToken);
        edits.push({ start: bodyStart, end: exprStart, rep: needsParens ? '(' : '', order: 0 });
        edits.push({ start: exprEnd, end: bodyEnd, rep: needsParens ? ')' : '', order: 0 });
      }
      edits.push({ start: arrEnd, end: arrEnd, rep: ')', order: -1 });
      handledBlocks.add(unit.block);
    } else {
      const clsIdents = collectAstIdentifiers(unit.stmt);
      const clsParam = pickFreshLocal(['_b', '$b', '_r', '$r', '_q0', '$q0', '_b0', '$b0'], clsIdents, '$_b');
      const reserved = new Set([clsParam]);
      const clsStart = unit.stmt.getStart(sf);
      const clsEnd = unit.stmt.getEnd();
      edits.push({
        start: clsStart,
        end: clsStart,
        rep: `${stmtLeadSemi(clsStart)}let ${unit.name}=${wSym}(${String(unit.blocks.length)},${clsParam}=>`,
        order: 1,
      });
      for (let j = 0; j < unit.blocks.length; j++) {
        const blk = unit.blocks[j]!;
        emitBlockBody(blk, layoutByBlock.get(blk)!, { mode: 'cls-arr', arrSym: clsParam, idx: j }, reserved);
        handledBlocks.add(blk);
      }
      edits.push({ start: clsEnd, end: clsEnd, rep: ');', order: -1 });
      usedW = true;
    }
  }

  for (const [blk, layout] of layoutByBlock.entries()) {
    if (handledBlocks.has(blk)) continue;
    const blkItems = fnGroups.get(blk)!;
    const bid = blkItems.length >= minCount ? blockSigToId.get(layout.row.join(',')) : undefined;
    if (bid !== undefined) {
      emitBlockBody(blk, layout, { mode: 'direct', bid });
    } else {
      for (const it of blkItems) emitSingle(it);
    }
  }
  void wrappedBlockSet;

  // Hoist-safe top-level non-exported non-_B functions -> compact arrow lets (merged by unifyConstAndMergeAdjacentLets)
  for (const pa of plainArrows) {
    const fnStart = pa.stmt.getStart(sf);
    const fnEnd = pa.stmt.getEnd();
    const paramsStart = code.indexOf('(', pa.stmt.name!.getEnd());
    const bodyStart = pa.stmt.body!.getStart(sf);
    const bodyEnd = pa.stmt.body!.getEnd();
    edits.push({
      start: fnStart,
      end: paramsStart,
      rep: `${stmtLeadSemi(fnStart)}let ${pa.name}=${pa.isAsync ? 'async ' : ''}`,
      order: 1,
    });
    const singleStmt = pa.stmt.body!.statements.length === 1 ? pa.stmt.body!.statements[0] : undefined;
    if (singleStmt !== undefined && ts.isReturnStatement(singleStmt) && singleStmt.expression !== undefined) {
      const expr = singleStmt.expression;
      const exprStart = expr.getStart(sf);
      const exprEnd = expr.getEnd();
      const needsParens =
        code[exprStart] === '{' ||
        ts.isObjectLiteralExpression(expr) ||
        (ts.isBinaryExpression(expr) && expr.operatorToken.kind === ts.SyntaxKind.CommaToken);
      edits.push({ start: bodyStart, end: exprStart, rep: needsParens ? '=>(' : '=>', order: 0 });
      edits.push({ start: exprEnd, end: bodyEnd, rep: needsParens ? ')' : '', order: 0 });
    } else {
      edits.push({ start: bodyStart, end: bodyStart, rep: '=>', order: 0 });
    }
    edits.push({ start: fnEnd, end: fnEnd, rep: ';', order: -1 });
  }
  for (const it of orphans) emitSingle(it);
  for (const pa of propAccesses) {
    const id = allMap.get(pa.name);
    if (id === undefined) continue;
    const pIdx = propIdToIdx.get(id);
    if (pIdx === undefined) continue;
    usedP = true;
    const pRef = role === 'main' ? slotRef(pSym, pIdx) : `${pSym}[${String(pIdx)}]`;
    const rep = pa.optional ? `?.[${pRef}]` : `[${pRef}]`;
    edits.push({ start: pa.start, end: pa.end, rep });
  }

  let next = code;
  if (edits.length > 0 && (usedB || usedK || usedP)) {
    edits.sort((a, b) => a.start - b.start || (a.order ?? 0) - (b.order ?? 0) || a.end - b.end);
    const parts: string[] = [];
    let cur = 0;
    for (const e of edits) {
      if (e.start < cur) continue;
      parts.push(code.slice(cur, e.start), e.rep);
      cur = e.end;
    }
    parts.push(code.slice(cur));
    const hasObjs = committedObjs.length > 0;
    const hasSubs = committedSubs.length > 0;
    const needsDecode = hasObjs || hasSubs;
    const usedAnyWrap = usedV || usedVArrow || usedW || usedU || usedU2;
    const hasCursorSubs = role !== 'occt' && committedSubs.length > dataSubCount;
    if (hasCursorSubs) {
      usedIter = true;
      usedExprIter = true;
    }
    if (hasPreWrappedTmpl) usedFmt = true;
    if (hasPreWrappedObj) usedObj = true;
    const hasExtendedCallables =
      fBounds !== undefined && (oObjEndB < committedObjs.length || sObjEndB < dataSubCount);
    const fmtCallExpr = usedFmt ? `(...x)=>${fmtSym}(z,...x)` : 'z';
    const objCallExpr = usedObj ? `(...x)=>${objSym}(z,...x)` : 'z';
    const hasW35TailCallables = gBounds !== undefined;
    const hasW35FullTail = gBounds !== undefined && gBounds.length >= 9;
    const w35TailExpr = hasW35FullTail
      ? `s?j<g[3]?(k=>x=>x?.[k])(z[0]):j<g[4]?(k=>(x,y)=>x[k]=y)(z[0]):j<g[5]?(k=>x=>x[k]())(z[0]):j<g[6]?(x=>x[z[0]]===z[1]):j<g[7]?(x=>x[z[0]]??z[1]):j<g[8]?(x=>x[z[0]]=z[1]):(x,...b)=>{for(let i=0;i<z.length-1;i++)x=x[z[i]];return x[z[z.length-1]](...b)}:j<g[1]?(x=>x[z[0]]===z[1]):j<g[2]?(x=>x[z[0]]??z[1]):x=>x[z[0]]=z[1]`
      : hasW35TailCallables
        ? `j<g[0]?(k=>x=>x?.[k])(z[0]):j<g[1]?(k=>(x,y)=>x[k]=y)(z[0]):(k=>x=>x[k]())(z[0])`
        : `(k=>x=>x?.[k])(z[0])`;
    const callWrapFn = hasPreWrappedCallables
      ? hasExtendedCallables
        ? `,t=d.f${hasW35TailCallables ? ',g=d.g' : ''},w=(z,j,u,v,p,q,r,e,c,s)=>j<u?z:j<v?${fmtCallExpr}:j<p?${objCallExpr}:j<q?c=>c?z[0]:z[1]:j<r?(k=>x=>x??k)(s?z[0]:z):j<e?(k=>x=>x===k)(s?z[0]:z):j<c?(x=>{for(let k of z)x=x[k];return x}):${w35TailExpr}`
        : hasPreWrappedTmpl && hasPreWrappedObj
          ? `,t=d.f,w=(z,j,u,v)=>j<u?z:j<v?(...x)=>${fmtSym}(z,...x):(...x)=>${objSym}(z,...x)`
          : hasPreWrappedTmpl
            ? `,t=d.f,w=(z,j,u)=>j<u?z:(...x)=>${fmtSym}(z,...x)`
            : `,t=d.f,w=(z,j,u)=>j<u?z:(...x)=>${objSym}(z,...x)`
      : '';
    const oInitExpr = hasPreWrappedCallables
      ? hasExtendedCallables
        ? `d.o?d.o.map((z,j)=>w(z,j,t[0],t[1],t[4],t[5],t[6],${hasW35FullTail ? 'g[0],0' : '1e9,1e9'},0)):[]`
        : hasPreWrappedTmpl && hasPreWrappedObj
          ? 'd.o?d.o.map((z,j)=>w(z,j,t[0],t[1])):[]'
          : 'd.o?d.o.map((z,j)=>w(z,j,t[0])):[]'
      : 'd.o?d.o.slice():[]';
    const sItemWrapExpr = hasPreWrappedCallables
      ? hasExtendedCallables
        ? 'w(z,j,t[2],t[3],t[7],t[8],t[9],t[10],t[11],1)'
        : hasPreWrappedTmpl && hasPreWrappedObj
          ? 'w(z,j,t[2],t[3])'
          : 'w(z,j,t[2])'
      : 'z';
    const decodeSetup = hasSubs
      ? hasCursorSubs
        ? `${callWrapFn},o=${oInitExpr},f=i=>i<0?o[-i-1]:a[i];d.s?.forEach((r,j)=>{let z=r.map(f);o.push(j<(d.c||0)?${sItemWrapExpr}:g=>${exprIterSym}(z,g))})`
        : hasPreWrappedCallables
          ? `${callWrapFn},o=${oInitExpr},f=i=>i<0?o[-i-1]:a[i];d.s?.forEach((r,j)=>{let z=r.map(f);o.push(${sItemWrapExpr})})`
          : `,o=d.o?d.o.slice():[],f=i=>i<0?o[-i-1]:a[i];d.s?.forEach(r=>o.push(r.map(f)))`
      : hasObjs
        ? hasPreWrappedCallables
          ? `${callWrapFn},o=${oInitExpr},f=i=>i<0?o[-i-1]:a[i]`
          : `,o=d.o,f=i=>i<0?o[-i-1]:a[i]`
        : '';
    const decodeRef = needsDecode ? 'f' : '(i=>a[i])';
    const needsSlotHelper = role !== 'occt' && (usedB || usedK || usedW || (role === 'main' && usedP));
    const slotHelperDecl = needsSlotHelper
      ? `const ${slotHelperSym}=a=>{let s=${JSON.stringify(SLOT_KEY_ALPHA)},h=${JSON.stringify(SLOT_KEY_HI)};for(let i=0;i<a.length&&i<${String(SLOT_KEY_MAX)};i++)a[i<54?s[i]:h[i/54-1|0]+s[i%54]]=a[i];return a};`
      : '';
    const bDecode =
      role !== 'occt'
        ? `${bSym}=d.b.map((r${usedAnyWrap ? ',j' : ''})=>{let x=${usedAnyWrap ? `${qSym}[j]||[]` : '[]'};for(let i=0;i<r.length;i++)x[i]=${decodeRef}(r[i]);return ${slotHelperSym}(x)});`
        : `${bSym}=d.b.map(r=>r.map(${decodeRef}));${usedAnyWrap ? `${qSym}.forEach((a,i)=>{a.length||a.push(...${bSym}[i])});` : ''}`;
    const kDecode = usedK
      ? role !== 'occt'
        ? `${kSym}=${slotHelperSym}(d.k.map(${decodeRef}));`
        : `${kSym}=d.k.map(${decodeRef});`
      : '';
    const pDecode = usedP
      ? role === 'main'
        ? `${pSym}=${slotHelperSym}(d.p.map(i=>a[i]));`
        : `${pSym}=d.p.map(i=>a[i]);`
      : '';
    const unpackBody = `const a=globalThis.__sjA${decodeSetup};${usedB ? bDecode : ''}${kDecode}${pDecode}`;
    const declVars = [usedB ? bSym : '', usedK ? kSym : '', usedP ? pSym : ''].filter(Boolean).join(',');
    const wrapDecls = usedAnyWrap
      ? `let ${qSym}=[],${aSym}=()=>{let a=${bSym}?${bSym}[${qSym}.length]:[];${qSym}.push(a);return a}${usedV ? `,${vSym}=f=>f(${aSym}())` : ''}${usedVArrow ? `,${vArrowSym}=f=>{let a=${aSym}();return(...x)=>f(a,...x)}` : ''}${usedU ? `,${uSym}=f=>{let a=${aSym}();return(...x)=>f(${iterSym}(a),...x)}` : ''}${usedU2 ? `,${u2Sym}=f=>{let a=${aSym}();return(...x)=>f(a,${hasCursorSubs ? 'a.at(-1)()' : `${iterSym}(a.at(-1))`},...x)}` : ''}${usedW ? (role !== 'occt' ? `,${wSym}=(n,f)=>f(${slotHelperSym}(Array.from({length:n},${aSym})))` : `,${wSym}=(n,f)=>f(Array.from({length:n},${aSym}))`) : ''};`
      : '';
    const iterDecl = usedIter
      ? hasPreWrappedCallables
        ? usedCursorPropRead
          ? usedCursorMethodCall
            ? `const ${iterSym}=a=>{let i=0;return(...v)=>{let k=a[i++];return v.length?v.length>1&&typeof k=="string"?v[0][k](...v.slice(1)):typeof k=="string"?v[0][k]:k(...v):k}};`
            : `const ${iterSym}=a=>{let i=0;return(...v)=>{let k=a[i++];return v.length?typeof k=="string"?v[0][k]:k(...v):k}};`
          : usedCursorFmt || usedCursorObj
            ? `const ${iterSym}=a=>{let i=0;return(...v)=>v.length?a[i++](...v):a[i++]};`
            : `const ${iterSym}=a=>{let i=0;return()=>a[i++]};`
        : usedCursorPropRead && !usedCursorFmt && !usedCursorObj
          ? usedCursorMethodCall
            ? `const ${iterSym}=a=>{let i=0;return(...v)=>{let k=a[i++];return v.length?v.length>1?v[0][k](...v.slice(1)):v[0][k]:k}};`
            : `const ${iterSym}=a=>{let i=0;return(...v)=>v.length?v[0][a[i++]]:a[i++]};`
          : usedCursorFmt && usedCursorObj
            ? `const ${iterSym}=a=>{let i=0;return(...v)=>{let k=a[i++];return v.length?typeof k=="string"||k[0]===0||k.length==v.length?${objSym}(k,...v):${fmtSym}(k,...v):k}};`
            : usedCursorFmt
              ? `const ${iterSym}=a=>{let i=0;return(...v)=>v.length?${fmtSym}(a[i++],...v):a[i++]};`
              : usedCursorObj
                ? `const ${iterSym}=a=>{let i=0;return(...v)=>v.length?${objSym}(a[i++],...v):a[i++]};`
                : `const ${iterSym}=a=>{let i=0;return()=>a[i++]};`
      : '';
    const exprIterDecl = usedExprIter
      ? hasCursorSubs
        ? `const ${exprIterSym}=(a,f)=>f?f(${iterSym}(a)):${iterSym}(a);`
        : `const ${exprIterSym}=(a,f)=>f(${iterSym}(a));`
      : '';
    const objNeedsClone =
      usedObj &&
      committedObjs.some(
        (v) =>
          Array.isArray(v) &&
          v[0] === 0 &&
          v.some((e) => Array.isArray(e) && e[1] !== null && typeof e[1] === 'object'),
      );
    if (objNeedsClone) usedClone = true;
    const cloneDecl = usedClone
      ? `const ${cloneSym}=v=>Array.isArray(v)?v.map(${cloneSym}):v&&typeof v==="object"?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,${cloneSym}(x)])):v;`
      : '';
    const fmtDecl = usedFmt
      ? `const ${fmtSym}=(a,...v)=>{let s=a[0];for(let i=0;i<v.length;i++)s+=String(v[i])+a[i+1];return s};`
      : '';
    const objDecl = usedObj
      ? `const ${objSym}=(k,...v)=>{if(typeof k=="string")return{[k]:v[0]};let o={},j=0;for(let i=k[0]===0?1:0;i<k.length;i++){let e=k[i];Array.isArray(e)?o[e[0]]=${objNeedsClone ? `${cloneSym}(e[1])` : 'e[1]'}:o[e]=v[j++]}return o};`
      : '';
    const preamble =
      role === 'occt'
        ? `${cloneDecl}${fmtDecl}${objDecl}${iterDecl}${exprIterDecl}let ${declVars};${wrapDecls}const __u=d=>{${unpackBody}};globalThis.__sjPackO?__u(globalThis.__sjPackO):(globalThis[Symbol.for(${JSON.stringify(KNOWLEDGE_HYDRATOR_SYMBOL_KEY)})]??={}).${sectionKey}=__u;`
        : `${cloneDecl}${fmtDecl}${objDecl}${slotHelperDecl}${iterDecl}${exprIterDecl}let ${declVars};${wrapDecls}(globalThis[Symbol.for(${JSON.stringify(KNOWLEDGE_HYDRATOR_SYMBOL_KEY)})]??={}).${sectionKey}=d=>{${unpackBody}};`;
    next = preamble + parts.join('');
  }
  if (role === 'worker' || role === 'main') {
    next = applySafeChunkAliases(fileName, next, role);
    next = unifyConstAndMergeAdjacentLets(fileName, next, role);
    if (role === 'main') next = canonicalizeTopLevelIdentifiers(fileName, next);
  }
  return next;
}

const TOP_CANON_KEYWORDS: ReadonlySet<string> = new Set([
  'do', 'if', 'in', 'for', 'let', 'new', 'try', 'var', 'case', 'else', 'enum', 'eval',
  'null', 'this', 'true', 'void', 'with', 'await', 'break', 'catch', 'class', 'const',
  'false', 'super', 'throw', 'while', 'yield', 'delete', 'export', 'import', 'public',
  'return', 'static', 'switch', 'typeof', 'default', 'extends', 'finally', 'package',
  'private', 'continue', 'debugger', 'function', 'arguments', 'interface', 'protected',
  'implements', 'instanceof',
]);

const TOP_CANON_PINNED: ReadonlySet<string> = new Set(['_B', '_b', '_K', '_P', '_i']);

/**
 * W35-R4 zero-JSON post-pass: deterministically renames non-exported top-level lexical bindings
 * in descending reference-frequency order using the chunk's own ASCII identifier letter frequency
 * distribution (`+0 B` JSON, `0.000 ms` runtime overhead).
 * Preserves exports, imports, globals, shadowed inner declarations, shorthand properties,
 * object destructuring keys, `eval`/`with` scopes, and `_B/_b/_K/_P/_i` symbols verbatim.
 */
export function canonicalizeTopLevelIdentifiers(
  fileName: string,
  code: string,
  minTopDecls = 64,
): string {
  const sf = ts.createSourceFile(fileName, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  interface LexSym {
    readonly name: string;
    readonly scope: LexScope;
    readonly refs: ts.Identifier[];
    pinned: boolean;
  }
  interface LexScope {
    readonly parent: LexScope | null;
    readonly kind: 'root' | 'fn' | 'block';
    readonly decls: Map<string, LexSym>;
    readonly children: LexScope[];
    readonly usedNames: Set<LexSym | string>;
    dirty: boolean;
  }
  const scopes: LexScope[] = [];
  const makeScope = (parent: LexScope | null, kind: 'root' | 'fn' | 'block'): LexScope => {
    const s: LexScope = { parent, kind, decls: new Map(), children: [], usedNames: new Set(), dirty: false };
    scopes.push(s);
    if (parent !== null) parent.children.push(s);
    return s;
  };
  const root = makeScope(null, 'root');
  const owned = new Map<ts.Node, LexScope>();

  const addDecl = (scope: LexScope, idNode: ts.Identifier, isVar: boolean, pinned = false): LexSym => {
    let target = scope;
    if (isVar) {
      while (target.parent !== null && target.kind === 'block') target = target.parent;
    }
    const name = idNode.text;
    let sym = target.decls.get(name);
    if (sym === undefined) {
      sym = { name, scope: target, refs: [], pinned };
      target.decls.set(name, sym);
    }
    if (pinned || TOP_CANON_PINNED.has(name)) sym.pinned = true;
    sym.refs.push(idNode);
    return sym;
  };

  const collectPat = (pat: ts.BindingName, scope: LexScope, isVar: boolean, pinned = false): void => {
    if (ts.isIdentifier(pat)) {
      addDecl(scope, pat, isVar, pinned);
    } else if (ts.isObjectBindingPattern(pat) || ts.isArrayBindingPattern(pat)) {
      for (const el of pat.elements) {
        if (ts.isBindingElement(el)) collectPat(el.name, scope, isVar, pinned);
      }
    }
  };

  const build = (n: ts.Node, scope: LexScope): void => {
    if (ts.isWithStatement(n)) scope.dirty = true;
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'eval') {
      scope.dirty = true;
    }
    if (ts.isImportDeclaration(n)) {
      if (n.importClause?.name !== undefined) addDecl(root, n.importClause.name, false, true);
      const nb = n.importClause?.namedBindings;
      if (nb !== undefined) {
        if (ts.isNamespaceImport(nb)) addDecl(root, nb.name, false, true);
        else for (const sp of nb.elements) addDecl(root, sp.name, false, true);
      }
      return;
    }
    if (ts.isExportDeclaration(n)) return;
    if (ts.isFunctionDeclaration(n) || ts.isClassDeclaration(n)) {
      const isExp = n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true;
      if (n.name !== undefined) addDecl(scope, n.name, ts.isFunctionDeclaration(n), isExp);
    }
    if (ts.isVariableDeclarationList(n)) {
      const isVar = (n.flags & (ts.NodeFlags.Let | ts.NodeFlags.Const)) === 0;
      const isExp =
        ts.isVariableStatement(n.parent) &&
        n.parent.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) === true;
      for (const d of n.declarations) collectPat(d.name, scope, isVar, isExp);
    }
    if (ts.isFunctionLike(n)) {
      const fsScope = makeScope(scope, 'fn');
      owned.set(n, fsScope);
      if (ts.isFunctionExpression(n) && n.name !== undefined) addDecl(fsScope, n.name, false, false);
      for (const p of n.parameters) collectPat(p.name, fsScope, false, false);
      for (const p of n.parameters) if (p.initializer !== undefined) build(p.initializer, fsScope);
      if ('body' in n && n.body !== undefined) {
        if (ts.isBlock(n.body)) {
          for (const st of n.body.statements) build(st, fsScope);
        } else {
          build(n.body, fsScope);
        }
      }
      return;
    }
    if (ts.isClassExpression(n) && n.name !== undefined) {
      const cs = makeScope(scope, 'block');
      owned.set(n, cs);
      addDecl(cs, n.name, false, false);
      ts.forEachChild(n, (c) => {
        if (c !== n.name) build(c, cs);
      });
      return;
    }
    if (ts.isCatchClause(n)) {
      const cs = makeScope(scope, 'block');
      owned.set(n, cs);
      if (n.variableDeclaration !== undefined) collectPat(n.variableDeclaration.name, cs, false, false);
      for (const st of n.block.statements) build(st, cs);
      return;
    }
    if (ts.isBlock(n) || ts.isForStatement(n) || ts.isForInStatement(n) || ts.isForOfStatement(n)) {
      const bs = makeScope(scope, 'block');
      owned.set(n, bs);
      ts.forEachChild(n, (c) => build(c, bs));
      return;
    }
    ts.forEachChild(n, (c) => build(c, scope));
  };
  build(sf, root);

  if (root.decls.size < minTopDecls) return code;

  for (const st of sf.statements) {
    if (ts.isExportDeclaration(st) && st.exportClause !== undefined && ts.isNamedExports(st.exportClause)) {
      for (const sp of st.exportClause.elements) {
        const s = root.decls.get((sp.propertyName ?? sp.name).text);
        if (s !== undefined) s.pinned = true;
      }
    }
  }
  for (const s of scopes) {
    if (s.dirty) {
      let c = s.parent;
      while (c !== null) {
        c.dirty = true;
        c = c.parent;
      }
    }
  }
  if (root.dirty) return code;

  const declNodes = new Set<ts.Identifier>();
  for (const s of scopes) {
    for (const sym of s.decls.values()) {
      for (const r of sym.refs) declNodes.add(r);
    }
  }
  const isRef = (id: ts.Identifier): boolean => {
    if (declNodes.has(id) || id.kind !== ts.SyntaxKind.Identifier) return false;
    const p = id.parent;
    if (p === undefined) return false;
    if (ts.isPropertyAccessExpression(p) && p.name === id) return false;
    if (ts.isPropertyAssignment(p) && p.name === id) return false;
    if (
      (ts.isMethodDeclaration(p) ||
        ts.isGetAccessorDeclaration(p) ||
        ts.isSetAccessorDeclaration(p) ||
        ts.isPropertyDeclaration(p)) &&
      p.name === id
    ) {
      return false;
    }
    if (ts.isLabeledStatement(p) && p.label === id) return false;
    if ((ts.isBreakStatement(p) || ts.isContinueStatement(p)) && p.label === id) return false;
    if (ts.isBindingElement(p) && p.propertyName === id) return false;
    if (ts.isImportSpecifier(p) || ts.isExportSpecifier(p)) return false;
    return true;
  };

  const globalRefs = new Set<string>();
  const resolveRefs = (n: ts.Node, scope: LexScope): void => {
    const s = owned.get(n) ?? scope;
    if (ts.isIdentifier(n) && isRef(n)) {
      let cur: LexScope | null = s;
      let found: LexSym | null = null;
      const chain: LexScope[] = [];
      while (cur !== null) {
        const d = cur.decls.get(n.text);
        if (d !== undefined) {
          found = d;
          break;
        }
        chain.push(cur);
        cur = cur.parent;
      }
      if (found !== null) {
        found.refs.push(n);
        for (const c of chain) c.usedNames.add(found);
      } else {
        globalRefs.add(n.text);
        for (const c of chain) c.usedNames.add(n.text);
      }
    }
    ts.forEachChild(n, (c) => resolveRefs(c, s));
  };
  resolveRefs(sf, root);

  const charFreq = new Map<string, number>();
  for (let i = 0; i < code.length; i += 1) {
    const ch = code[i]!;
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$') {
      charFreq.set(ch, (charFreq.get(ch) ?? 0) + 1);
    }
  }
  const allIdChars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_$';
  for (let i = 0; i < allIdChars.length; i += 1) {
    const ch = allIdChars[i]!;
    if (!charFreq.has(ch)) charFreq.set(ch, 0);
  }
  const alpha = [...charFreq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([ch]) => ch);
  const restAlpha = [...alpha, '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
  const pool: string[] = [];
  for (const c of alpha) {
    if (!TOP_CANON_KEYWORDS.has(c)) pool.push(c);
  }
  for (const c1 of alpha) {
    for (const c2 of restAlpha) {
      const s = c1 + c2;
      if (!TOP_CANON_KEYWORDS.has(s)) pool.push(s);
    }
  }
  if (root.decls.size + 256 > pool.length) {
    for (const c1 of alpha) {
      for (const c2 of restAlpha) {
        for (const c3 of restAlpha) {
          const s = c1 + c2 + c3;
          if (!TOP_CANON_KEYWORDS.has(s)) pool.push(s);
          if (pool.length >= root.decls.size + 512) break;
        }
        if (pool.length >= root.decls.size + 512) break;
      }
      if (pool.length >= root.decls.size + 512) break;
    }
  }

  const symName = new Map<LexSym, string>();
  const reserved = new Set<string>([...globalRefs, ...TOP_CANON_PINNED]);
  for (const sym of root.decls.values()) {
    if (sym.pinned) {
      symName.set(sym, sym.name);
      reserved.add(sym.name);
    }
  }
  const symForbidden = new Map<LexSym, Set<string>>();
  for (const sc of scopes) {
    if (sc === root) continue;
    for (const u of sc.usedNames) {
      if (typeof u !== 'string' && u.scope === root) {
        let set = symForbidden.get(u);
        if (set === undefined) {
          set = new Set<string>();
          symForbidden.set(u, set);
        }
        for (const dn of sc.decls.keys()) set.add(dn);
      }
    }
  }
  const topSyms = [...root.decls.values()]
    .filter((s) => !symName.has(s))
    .sort((a, b) => b.refs.length - a.refs.length || a.name.localeCompare(b.name));
  for (const sym of topSyms) {
    const forb = symForbidden.get(sym);
    let k = 0;
    let cand = '';
    while (k < pool.length) {
      cand = pool[k++]!;
      if (!reserved.has(cand) && (forb === undefined || !forb.has(cand))) break;
    }
    symName.set(sym, cand);
    reserved.add(cand);
  }

  const edits: [number, number, string][] = [];
  for (const sym of root.decls.values()) {
    const nw = symName.get(sym);
    if (nw === undefined || nw === sym.name) continue;
    for (const id of sym.refs) {
      const p = id.parent;
      const start = id.getStart(sf);
      const end = id.getEnd();
      if (p !== undefined && ts.isShorthandPropertyAssignment(p) && p.name === id) {
        edits.push([start, end, `${sym.name}:${nw}`]);
      } else if (
        p !== undefined &&
        ts.isBindingElement(p) &&
        p.name === id &&
        p.propertyName === undefined &&
        ts.isObjectBindingPattern(p.parent)
      ) {
        edits.push([start, end, `${sym.name}:${nw}`]);
      } else {
        edits.push([start, end, nw]);
      }
    }
  }
  if (edits.length === 0) return code;
  edits.sort((a, b) => a[0] - b[0]);
  const parts: string[] = [];
  let pos = 0;
  for (const [s, e, rep] of edits) {
    parts.push(code.slice(pos, s), rep);
    pos = e;
  }
  parts.push(code.slice(pos));
  return parts.join('');
}

export const SHOP_CATALOG_MAIN_URL = '/knowledge/shop-catalogs-main-v1.json';
export const SHOP_CATALOG_WORKER_URL = '/knowledge/shop-catalogs-worker-v1.json';

const SHARED_ROLE_CATALOG_KEYS: ReadonlySet<string> = new Set([
  'schemaVersion',
  'copyTable',
  'shortCopyTable',
  'tinyCopyTable',
  'parameterUnitDefinitions',
  'sketchGlyphs',
]);

const STATIC_MAIN_ONLY_CATALOG_KEYS: ReadonlySet<string> = new Set([
  'chunkCopyBlocksMain',
  'uiSelectOptions',
  'shaderChunks',
  'uiIcons',
  'uiDraftPresets',
]);

const STATIC_WORKER_ONLY_CATALOG_KEYS: ReadonlySet<string> = new Set([
  'chunkCopyBlocksWorker',
  'chunkCopyBlocksOcct',
  'workerPresets',
  'camDialects',
]);

export interface SplitShopCatalogsResult {
  readonly main: Record<string, unknown>;
  readonly worker: Record<string, unknown>;
  readonly sharedKeys: readonly string[];
  readonly mainOnlyKeys: readonly string[];
  readonly workerOnlyKeys: readonly string[];
}

/**
 * Pure deterministic Option 1 Two-Tier `shop-catalogs` role-split (`ADR 043` / `A27` §1.2).
 * Classifies every top-level key in canonical `shop-catalogs-v1.json` into `main`, `worker`, or `shared`,
 * asserting `0` unclassified keys and `mainKeys ∪ workerKeys === allKeys`.
 */
export function splitShopCatalogsByRole(
  catalog: Readonly<Record<string, unknown>>,
): SplitShopCatalogsResult {
  const mainOnlyAllowed = new Set<string>(STATIC_MAIN_ONLY_CATALOG_KEYS);
  const workerOnlyAllowed = new Set<string>(STATIC_WORKER_ONLY_CATALOG_KEYS);
  for (const stub of SHOP_CATALOG_LEAF_STUBS) {
    if (!SHARED_ROLE_CATALOG_KEYS.has(stub.sectionKey)) {
      workerOnlyAllowed.add(stub.sectionKey);
    }
  }
  for (const spec of W15_STATIC_TABLE_SPECS) {
    if (SHARED_ROLE_CATALOG_KEYS.has(spec.sectionKey)) continue;
    if (spec.suffix.startsWith('/packages/app/')) {
      mainOnlyAllowed.add(spec.sectionKey);
    } else {
      workerOnlyAllowed.add(spec.sectionKey);
    }
  }

  const main: Record<string, unknown> = {};
  const worker: Record<string, unknown> = {};
  const sharedKeys: string[] = [];
  const mainOnlyKeys: string[] = [];
  const workerOnlyKeys: string[] = [];
  const unclassified: string[] = [];

  for (const [key, value] of Object.entries(catalog)) {
    if (SHARED_ROLE_CATALOG_KEYS.has(key)) {
      main[key] = value;
      worker[key] = value;
      sharedKeys.push(key);
    } else if (mainOnlyAllowed.has(key)) {
      main[key] = value;
      mainOnlyKeys.push(key);
    } else if (workerOnlyAllowed.has(key)) {
      worker[key] = value;
      workerOnlyKeys.push(key);
    } else {
      unclassified.push(key);
    }
  }

  if (unclassified.length > 0) {
    throw new Error(`Unclassified shop-catalogs-v1.json key(s): ${unclassified.join(', ')}`);
  }

  // W33-R4 Option 2: Index-preserving `""` slot-blanking across `copyTable` / `shortCopyTable` / `tinyCopyTable`.
  // Keeps exact array lengths 100% invariant so baked `__sjT(i)` / `__sjS(i)` / `__sjA[i]` indices stay valid
  // with 0 edits to `main.ts`, `cad.worker.ts`, or `pwa-sw-plugin.ts`.
  const copyTable = Array.isArray(catalog['copyTable'])
    ? (catalog['copyTable'] as readonly string[])
    : null;
  const shortCopyTable = Array.isArray(catalog['shortCopyTable'])
    ? (catalog['shortCopyTable'] as readonly string[])
    : null;
  const tinyCopyTable = Array.isArray(catalog['tinyCopyTable'])
    ? (catalog['tinyCopyTable'] as readonly string[])
    : null;
  const copyLen = copyTable?.length ?? 0;
  const shortLen = shortCopyTable?.length ?? 0;
  const tinyLen = tinyCopyTable?.length ?? 0;
  const totalLen = copyLen + shortLen + tinyLen;

  const asBlocks = (v: unknown): ChunkCopyBlocksData | undefined =>
    v !== null && typeof v === 'object' && Array.isArray((v as ChunkCopyBlocksData).b)
      ? (v as ChunkCopyBlocksData)
      : undefined;

  const mainBlocks = asBlocks(catalog['chunkCopyBlocksMain']);
  const workerBlocks = asBlocks(catalog['chunkCopyBlocksWorker']);
  const occtBlocks = asBlocks(catalog['chunkCopyBlocksOcct']);

  if (copyTable !== null && totalLen > 0) {
    const collectFlatRefs = (
      section: ChunkCopyBlocksData | undefined,
      includeR: boolean,
      out: Set<number>,
    ): void => {
      if (section === undefined) return;
      for (const row of section.b) {
        for (const id of row) {
          if (typeof id === 'number' && id >= 0 && id < totalLen) out.add(id);
        }
      }
      for (const id of section.k) {
        if (typeof id === 'number' && id >= 0 && id < totalLen) out.add(id);
      }
      if (section.s !== undefined) {
        for (const row of section.s) {
          for (const id of row) {
            if (typeof id === 'number' && id >= 0 && id < totalLen) out.add(id);
          }
        }
      }
      if (section.p !== undefined) {
        for (const id of section.p) {
          if (typeof id === 'number' && id >= 0 && id < totalLen) out.add(id);
        }
      }
      if (includeR && Array.isArray(section.r)) {
        for (const id of section.r) {
          if (typeof id === 'number' && id >= 0 && id < totalLen) out.add(id);
        }
      }
    };
    const collectOInts = (val: unknown, out: Set<number>): void => {
      if (typeof val === 'number') {
        if (Number.isInteger(val) && val >= 0 && val < totalLen) out.add(val);
        return;
      }
      if (Array.isArray(val)) {
        for (const el of val) collectOInts(el, out);
      } else if (val !== null && typeof val === 'object') {
        for (const v of Object.values(val as Record<string, unknown>)) collectOInts(v, out);
      }
    };
    const blankTablesForRole = (target: Record<string, unknown>, keep: ReadonlySet<number>): void => {
      target['copyTable'] = copyTable.map((s, i) => (keep.has(i) ? s : ''));
      if (shortCopyTable !== null) {
        target['shortCopyTable'] = shortCopyTable.map((s, i) => (keep.has(copyLen + i) ? s : ''));
      }
      if (tinyCopyTable !== null) {
        target['tinyCopyTable'] = tinyCopyTable.map((s, i) =>
          keep.has(copyLen + shortLen + i) ? s : '',
        );
      }
    };

    if (mainBlocks !== undefined) {
      const keepMain = new Set<number>();
      if (Array.isArray(mainBlocks.r)) {
        collectFlatRefs(mainBlocks, true, keepMain);
      } else {
        // Conservative backward-compatible fallback when `r` is absent in synthetic/legacy fixtures:
        // keep = blkMain ∪ oInts(main) ∪ unblocked
        const blkMain = new Set<number>();
        const blkWorkerAll = new Set<number>();
        const oMain = new Set<number>();
        collectFlatRefs(mainBlocks, false, blkMain);
        collectFlatRefs(workerBlocks, false, blkWorkerAll);
        collectFlatRefs(occtBlocks, false, blkWorkerAll);
        collectOInts(mainBlocks.o, oMain);
        for (let i = 0; i < totalLen; i++) {
          if (blkMain.has(i) || oMain.has(i) || !blkWorkerAll.has(i)) keepMain.add(i);
        }
      }
      blankTablesForRole(main, keepMain);
    }

    if (workerBlocks !== undefined || occtBlocks !== undefined) {
      const keepWorker = new Set<number>();
      const workerHasExactR =
        (workerBlocks === undefined || Array.isArray(workerBlocks.r)) &&
        (occtBlocks === undefined || Array.isArray(occtBlocks.r));
      if (workerHasExactR) {
        collectFlatRefs(workerBlocks, true, keepWorker);
        collectFlatRefs(occtBlocks, true, keepWorker);
      } else {
        // Conservative backward-compatible fallback when `r` is absent in synthetic/legacy fixtures:
        // keep = blkWorkerAll ∪ oInts(worker, occt) ∪ unblocked
        const blkMain = new Set<number>();
        const blkWorkerAll = new Set<number>();
        const oWorkerAll = new Set<number>();
        collectFlatRefs(mainBlocks, false, blkMain);
        collectFlatRefs(workerBlocks, false, blkWorkerAll);
        collectFlatRefs(occtBlocks, false, blkWorkerAll);
        collectOInts(workerBlocks?.o, oWorkerAll);
        collectOInts(occtBlocks?.o, oWorkerAll);
        for (let i = 0; i < totalLen; i++) {
          if (blkWorkerAll.has(i) || oWorkerAll.has(i) || !blkMain.has(i)) keepWorker.add(i);
        }
      }
      blankTablesForRole(worker, keepWorker);
    }
  }

  return { main, worker, sharedKeys, mainOnlyKeys, workerOnlyKeys };
}

/**
 * Vite build-only plugin trio + Option 1 Role-Split runtime pack emitter
 * (ADR 022 `W12-R5a` / ADR 025 `W13-R1..R2` / ADR 027 `W15-R1` / ADR 043 Wave 31 Stage 0A):
 *  1. `load` (`enforce: 'pre'`): swaps pure declarative `*-catalog-data.ts` leaves with tiny
 *     runtime hydration stores so `0 B` of static reference catalogs enter `dist/assets/*.js`.
 *  2. `transform` (post-TS): swaps committed static copy literals & template quasis from
 *     `/knowledge/shop-catalogs-v1.json` (`copyTable`/`shortCopyTable`), externalizes `W15_STATIC_TABLE_SPECS`
 *     tables, and externalizes minified GLSL `ShaderChunk` strings.
 *  3. `generateBundle` (`enforce: 'post'`): deterministic post-minify AST `chunkCopyBlocks`
 *     consolidation + safe `cad.worker` stdlib/throw aliasing.
 *  4. `configureServer` + main-build `writeBundle`: derives & serves/emits role-split
 *     `shop-catalogs-main-v1.json` and `shop-catalogs-worker-v1.json`, removing redundant
 *     `dist/knowledge/shop-catalogs-v1.json` before `sjcadPwaSwPlugin.closeBundle()`.
 */
export function knowledgePackVitePlugin(): Plugin[] {
  let resolvedOutDir = resolve(__dirname, 'dist');
  return [
    {
      name: 'sjcad-knowledge-role-split-plugin',
      configResolved(config) {
        resolvedOutDir = resolve(config.root, config.build.outDir);
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const urlPath = (req.url ?? '').split('?')[0] ?? '';
          if (urlPath !== SHOP_CATALOG_MAIN_URL && urlPath !== SHOP_CATALOG_WORKER_URL) {
            next();
            return;
          }
          try {
            const rawCatalog = JSON.parse(readFileSync(SHOP_CATALOGS_JSON_PATH, 'utf8')) as Record<
              string,
              unknown
            >;
            const split = splitShopCatalogsByRole(rawCatalog);
            const payload = JSON.stringify(urlPath === SHOP_CATALOG_MAIN_URL ? split.main : split.worker);
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.end(payload);
          } catch (err) {
            next(err);
          }
        });
      },
      writeBundle(options, bundle) {
        if (!('index.html' in bundle)) return;
        const outDir = options.dir ? resolve(options.dir) : resolvedOutDir;
        const rawCatalog = JSON.parse(readFileSync(SHOP_CATALOGS_JSON_PATH, 'utf8')) as Record<
          string,
          unknown
        >;
        const split = splitShopCatalogsByRole(rawCatalog);
        const knowledgeDir = resolve(outDir, 'knowledge');
        mkdirSync(knowledgeDir, { recursive: true });
        writeFileSync(
          resolve(knowledgeDir, 'shop-catalogs-main-v1.json'),
          JSON.stringify(split.main),
          'utf8',
        );
        writeFileSync(
          resolve(knowledgeDir, 'shop-catalogs-worker-v1.json'),
          JSON.stringify(split.worker),
          'utf8',
        );
        const monolithicDistPath = resolve(knowledgeDir, 'shop-catalogs-v1.json');
        if (existsSync(monolithicDistPath)) {
          rmSync(monolithicDistPath, { force: true });
        }
      },
    },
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
        if (clean.endsWith('/three/build/three.core.js')) {
          const next = code.replace(
            /\[\s*'00',\s*'01',\s*'02'[\s\S]*?'ff'\s*\]/,
            'Array.from({length:256},(_,i)=>i.toString(16).padStart(2,"0"))',
          );
          return next === code ? null : { code: next, map: null };
        }
        if (clean.endsWith('/packages/cam/src/posts/dialects.ts')) {
          const next = externalizeStaticTableForId(externalizeCamDialectDescriptors(code), clean);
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
        workingCode = externalizeStaticTableForId(workingCode, clean);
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
    {
      name: 'sjcad-knowledge-chunk-blocks-plugin',
      apply: 'build',
      enforce: 'post',
      generateBundle(_options, bundle) {
        if (process.env['SJCAD_DISABLE_CHUNK_BLOCKS'] === '1') return;
        const pack = getChunkStringPack();
        for (const item of Object.values(bundle)) {
          if (item.type !== 'chunk') continue;
          const base = item.fileName.split('/').pop() ?? '';
          const role: ChunkCopyRole | null = base.startsWith('cad.worker-')
            ? 'worker'
            : base.startsWith('index-')
              ? 'main'
              : null;
          if (role === null) continue;
          item.code = optimizeChunkWithCopyBlocks(item.fileName, item.code, role, pack);
        }
      },
    },
  ];
}
