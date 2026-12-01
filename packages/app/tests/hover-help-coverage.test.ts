import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createHoverHelpController,
  HOVER_HELP_CARD_ID,
  HOVER_HELP_STORAGE_KEY,
  resolveHelpEntry,
  stashNativeTitle,
  type HelpCatalogV1,
  type HelpCategory,
  type HelpEntry,
} from '../src/ui/hover-help.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_DIR = path.resolve(__dirname, '..');
const SRC_DIR = path.resolve(APP_DIR, 'src');
const CATALOG_PATH = path.resolve(APP_DIR, 'public/knowledge/hover-help-v1.json');

const VALID_CATEGORIES = new Set<HelpCategory>([
  'File & Workspace',
  'Modeling',
  'Sketching',
  'Surfacing & Leather',
  'Assembly',
  'Machinery & Sheet Metal',
  'Horology',
  'CAM & Toolpaths',
  'Inspection & Analysis',
  'Setup & Calibration',
  'Customization & Config',
  'Export & Shop Output',
  'Tree & Timeline',
  'Viewport & Navigation',
]);

const INTERACTIVE_TAGS = new Set(['button', 'select', 'input', 'textarea', 'a']);

const POSITIONAL_TESTID_HELPERS: Readonly<Record<string, number>> = {
  createDrawerHeader: 1,
  createActionButton: 1,
  createLabeledCheckbox: 1,
  createPmInputRow: 2,
  buildInputRow: 2,
  'this.#buildInputRow': 2,
  createPmSelectRow: 1,
  buildSelectRow: 1,
  'this.#buildSelectRow': 1,
  createPmCheckboxRow: 2,
  buildCheckboxRow: 2,
  makeRibbonBtn: 2,
  mkB: 2,
  tinyNum: 0,
  sel: 0,
  makeActionBtn: 1,
  makeNumInput: 0,
  'this.#fieldInput': 4,
  'this.#fieldSelect': 3,
  'this.#fieldCheck': 4,
};

function getStringOrTemplate(node: ts.Expression | undefined, sf: ts.SourceFile): string | null {
  if (node === undefined) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return node.text;
  }
  if (ts.isTemplateExpression(node)) {
    return node.getText(sf).slice(1, -1);
  }
  return null;
}

interface StaticScanResult {
  readonly staticIds: readonly string[];
  readonly dynamicPrefixes: readonly string[];
}

function scanAppInteractiveControls(): StaticScanResult {
  const uiFiles = readdirSync(path.join(SRC_DIR, 'ui'))
    .filter((f) => f.endsWith('.ts'))
    .map((f) => `ui/${f}`);
  const relFiles = ['main.ts', 'sketch/sketch-overlay.ts', ...uiFiles].sort();

  const staticIds = new Set<string>();
  const dynamicTemplates = new Set<string>();

  const recordId = (id: string | null): void => {
    if (id === null || id.length === 0) return;
    if (id.includes('${')) {
      dynamicTemplates.add(id);
    } else {
      staticIds.add(id);
    }
  };

  for (const rel of relFiles) {
    const fullPath = path.join(SRC_DIR, rel);
    const source = readFileSync(fullPath, 'utf8');
    const sf = ts.createSourceFile(fullPath, source, ts.ScriptTarget.Latest, true);

    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node)) {
        const expr = node.expression.getText(sf);
        const args = node.arguments;

        if (expr === 'createEl' && args.length >= 2) {
          const tag = getStringOrTemplate(args[0], sf);
          const opts = args[1];
          if (tag !== null && INTERACTIVE_TAGS.has(tag) && opts !== undefined && ts.isObjectLiteralExpression(opts)) {
            let tid: string | null = null;
            let hiddenOrFile = false;
            for (const prop of opts.properties) {
              if (!ts.isPropertyAssignment(prop)) continue;
              const propName = prop.name.getText(sf).replace(/['"]/g, '');
              if (propName === 'testId') {
                tid = getStringOrTemplate(prop.initializer, sf);
              } else if (propName === 'attrs' && ts.isObjectLiteralExpression(prop.initializer)) {
                for (const attrProp of prop.initializer.properties) {
                  if (!ts.isPropertyAssignment(attrProp)) continue;
                  const attrName = attrProp.name.getText(sf).replace(/['"]/g, '');
                  const attrVal = getStringOrTemplate(attrProp.initializer, sf);
                  if (attrName === 'data-testid') tid = attrVal;
                  if (attrName === 'type' && (attrVal === 'hidden' || attrVal === 'file')) {
                    hiddenOrFile = true;
                  }
                }
              }
            }
            if (!hiddenOrFile) recordId(tid);
          }
        }

        const posIdx = POSITIONAL_TESTID_HELPERS[expr];
        if (posIdx !== undefined && args.length > posIdx) {
          recordId(getStringOrTemplate(args[posIdx], sf));
        }

        if (expr === 'buildVec3Row' && args[2] !== undefined && ts.isArrayLiteralExpression(args[2])) {
          for (const el of args[2].elements) {
            recordId(getStringOrTemplate(el, sf));
          }
        }

        if (expr === 'buildPlanarFacePicker' && args[0] !== undefined) {
          const pfx = getStringOrTemplate(args[0], sf);
          if (pfx !== null) {
            recordId(`${pfx}-face-target`);
            recordId(`${pfx}-face-pick`);
            recordId(`${pfx}-face-chip`);
          }
        }

        if (
          (expr === 'createSelectField' || expr === 'createCatalogSelectField' || expr === 'createNumberField') &&
          args[0] !== undefined &&
          ts.isObjectLiteralExpression(args[0])
        ) {
          for (const prop of args[0].properties) {
            if (ts.isPropertyAssignment(prop) && prop.name.getText(sf).replace(/['"]/g, '') === 'testId') {
              recordId(getStringOrTemplate(prop.initializer, sf));
            }
          }
        }

        if (expr === 'createTabStrip' && args[0] !== undefined && ts.isArrayLiteralExpression(args[0])) {
          for (const el of args[0].elements) {
            if (!ts.isObjectLiteralExpression(el)) continue;
            for (const prop of el.properties) {
              if (ts.isPropertyAssignment(prop) && prop.name.getText(sf).replace(/['"]/g, '') === 'testId') {
                recordId(getStringOrTemplate(prop.initializer, sf));
              }
            }
          }
        }

        if (expr === 'makeModeBtn' && args[0] !== undefined) {
          const m = getStringOrTemplate(args[0], sf);
          if (m !== null) recordId(`sa-mode-${m}`);
        }
        if (expr === 'makeToolBtn' && args[0] !== undefined) {
          const t = getStringOrTemplate(args[0], sf);
          if (t !== null) recordId(`sketch-tool-${t}`);
        }
        if (expr === 'makeViewCb' && args[0] !== undefined) {
          const v = getStringOrTemplate(args[0], sf);
          if (v !== null) recordId(`mach-hlr-view-${v}`);
        }
      }

      if (ts.isVariableDeclaration(node) && node.initializer !== undefined && ts.isArrayLiteralExpression(node.initializer)) {
        for (const el of node.initializer.elements) {
          if (!ts.isObjectLiteralExpression(el)) continue;
          for (const prop of el.properties) {
            if (ts.isPropertyAssignment(prop) && prop.name.getText(sf).replace(/['"]/g, '') === 'testId') {
              recordId(getStringOrTemplate(prop.initializer, sf));
            }
          }
        }
      }

      ts.forEachChild(node, visit);
    };
    visit(sf);
  }

  // Known finite sets expanded from dynamic loops in ribbon.ts, studio-drawer.ts, feature-tree.ts
  for (const tab of ['solid', 'sketch', 'leather', 'assembly', 'machinery', 'horology', 'cam', 'inspect', 'export']) {
    staticIds.add(`ribbon-tab-${tab}`);
  }
  for (const tab of ['params', 'unroll', 'leather', 'export2d']) {
    staticIds.add(`studio-tab-${tab}`);
  }
  for (const c of ['coincident', 'horizontal', 'vertical', 'parallel', 'perpendicular', 'tangent', 'equal', 'concentric', 'midpoint', 'fix']) {
    staticIds.add(`sketch-constraint-${c}`);
  }
  for (const p of ['front', 'right', 'top']) {
    staticIds.add(`origin-plane-${p}`);
  }
  // Parent containers hosting child interactive buttons without individual testIds
  staticIds.add('viewcube');
  staticIds.add('sketch-dim-popover');

  const finiteHandledPrefixes = new Set([
    'ribbon-tab-',
    'studio-tab-',
    'sketch-constraint-',
    'sa-mode-',
    'sketch-tool-',
    'mach-hlr-view-',
  ]);

  const dynamicPrefixes = new Set<string>([
    // Row containers with child buttons lacking individual testIds
    'asm-row-',
    'tree-feature-',
    'pm-draft-face-',
  ]);
  for (const tpl of dynamicTemplates) {
    if (tpl.startsWith('${prefix}-')) continue; // expanded via buildPlanarFacePicker above
    const idx = tpl.indexOf('${');
    if (idx > 0) {
      const pfx = tpl.slice(0, idx);
      if (!finiteHandledPrefixes.has(pfx)) {
        dynamicPrefixes.add(pfx);
      }
    }
  }

  return {
    staticIds: [...staticIds].sort(),
    dynamicPrefixes: [...dynamicPrefixes].sort(),
  };
}

function loadCatalog(): HelpCatalogV1 {
  return JSON.parse(readFileSync(CATALOG_PATH, 'utf8')) as HelpCatalogV1;
}

describe('OR-14 Hover-Help Catalog Schema, Shop-Copy Accuracy & 100% Static Control Gate', () => {
  it('validates HelpCatalogV1 schema, lexicographic key order, categories, lengths, and zero placeholders or M* jargon', () => {
    const catalog = loadCatalog();
    expect(catalog.schemaVersion).toBe(1);

    const entryKeys = Object.keys(catalog.entries);
    const prefixKeys = Object.keys(catalog.prefixes);
    expect(entryKeys.length).toBeGreaterThan(500);
    expect(prefixKeys.length).toBeGreaterThan(20);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const placeholderRe = /\b(?:TODO|TBD|FIXME|Lorem|placeholder)\b/i;
    const milestoneRe = /\b(?:M3\.4[abc]?|M4(?:\.[1-4])?|M5(?:\.[1-3])?|M6(?:\.[1-3])?|M7\.[1-3]|M8(?:\.[1-3])?|M9(?:\.[1-3])?)\b/;

    const validateBucket = (label: string, bucket: Readonly<Record<string, HelpEntry>>): void => {
      for (const [id, entry] of Object.entries(bucket)) {
        expect(VALID_CATEGORIES.has(entry.category), `${label}.${id} invalid category: ${String(entry.category)}`).toBe(true);
        expect(entry.title.length, `${label}.${id} title too short`).toBeGreaterThanOrEqual(2);
        expect(entry.title.length, `${label}.${id} title too long`).toBeLessThanOrEqual(56);
        expect(entry.summary.length, `${label}.${id} summary too short`).toBeGreaterThanOrEqual(15);
        const text = `${entry.title} ${entry.summary} ${entry.tip ?? ''}`;
        expect(placeholderRe.test(text), `${label}.${id} contains placeholder`).toBe(false);
        expect(milestoneRe.test(text), `${label}.${id} contains M* milestone jargon: ${text}`).toBe(false);
      }
    };

    validateBucket('entries', catalog.entries);
    validateBucket('prefixes', catalog.prefixes);
  });

  it('enforces Hamilton shop-copy technical accuracy (A9 §4.5 / H9-T5)', () => {
    const catalog = loadCatalog();
    const textOf = (id: string): string => {
      const entry = catalog.entries[id];
      expect(entry, `Missing required Hamilton-audited entry: ${id}`).toBeDefined();
      return `${entry!.title} ${entry!.summary} ${entry!.tip ?? ''}`;
    };

    // 1. Canonical mm & mm/µm/in (25.4 exact)
    expect(textOf('display-unit-select')).toContain('25.4');
    expect(textOf('display-unit-select')).toContain('mm');
    expect(textOf('display-unit-select')).toContain('µm');
    expect(textOf('precision-profile-select')).toContain('1e-4');
    expect(textOf('precision-profile-select')).toContain('1e-3');
    expect(textOf('precision-profile-select')).toContain('0.05');

    // 2. 0 mm zero-kerf clicker-die DXF vs CO₂ laser kerf K = (H - P)/2
    expect(textOf('tier1-export-clicker-btn')).toContain('0 mm');
    expect(textOf('leather-cam-export-clicker-btn')).toContain('0 mm');
    expect(textOf('tier1-kerf-preset')).toContain('K = (H - P)/2');
    expect(textOf('cal-laser-kerf')).toContain('K = (H - P)/2');

    // 3. DFM-L04 PVC/Kydex/FKM/ePTFE zero-byte refusal + chrome-tan HEPA advisory
    const cutProc = textOf('leather-dfm-cut-process');
    expect(cutProc).toContain('DFM-L04');
    expect(cutProc).toContain('PVC');
    expect(cutProc).toContain('Kydex');
    expect(cutProc).toContain('FKM');
    expect(cutProc).toContain('ePTFE');
    expect(cutProc).toContain('HEPA');
    expect(textOf('leather-cam-export-svg-btn')).toContain('DFM-L04');
    expect(textOf('leather-cam-export-svg-btn')).toContain('HEPA');

    // 4. Distinct DFM-L01 (>= 2.0 mm nominal centerline) vs DFM-ST-04 (>= 3.0 mm 2D hole-edge envelope)
    const dfmEdge = textOf('leather-dfm-core-edge-mm');
    expect(dfmEdge).toContain('DFM-L01');
    expect(dfmEdge).toContain('2.0 mm');
    expect(dfmEdge).toContain('DFM-ST-04');
    expect(dfmEdge).toContain('3.0 mm');
    expect(textOf('leather-dfm-core-hole-mm')).toContain('DFM-ST-04');
    expect(textOf('leather-dfm-core-hole-mm')).toContain('3.0 mm');

    // 5. Bridgeport Series I DRO zero-G-code coordinate sheet
    expect(textOf('tier1-export-setup-md-btn')).toContain('Bridgeport');
    expect(textOf('tier1-export-setup-md-btn')).toContain('zero G-code');
    expect(textOf('tier1-machine-mode')).toContain('Bridgeport');
    expect(textOf('tier1-machine-mode')).toContain('zero G-code');

    // 6. CNC Stage B +50 mm air-cut safety notice
    expect(textOf('cal-cnc-aircut')).toContain('+50 mm');
    expect(textOf('cal-cnc-aircut')).toContain('Stage B');
    expect(textOf('cam-post-btn')).toContain('+50 mm');
    expect(textOf('cam-post-btn')).toContain('Stage B');
  });

  it('proves 100% static coverage across all interactive controls with 0 undocumented controls and 0 orphaned keys', () => {
    const catalog = loadCatalog();
    const scan = scanAppInteractiveControls();

    const undocumentedStatic = scan.staticIds.filter((id) => {
      if (id in catalog.entries) return false;
      return !Object.keys(catalog.prefixes).some((p) => id.startsWith(p));
    });
    expect(undocumentedStatic, `Undocumented static controls: ${undocumentedStatic.join(', ')}`).toEqual([]);

    const undocumentedDynamic = scan.dynamicPrefixes.filter((pfx) => !(pfx in catalog.prefixes));
    expect(undocumentedDynamic, `Undocumented dynamic prefixes: ${undocumentedDynamic.join(', ')}`).toEqual([]);

    const staticSet = new Set(scan.staticIds);
    const orphanedEntries = Object.keys(catalog.entries).filter((id) => !staticSet.has(id));
    expect(orphanedEntries, `Orphaned catalog entries: ${orphanedEntries.join(', ')}`).toEqual([]);

    const dynamicSet = new Set(scan.dynamicPrefixes);
    const orphanedPrefixes = Object.keys(catalog.prefixes).filter((pfx) => !dynamicSet.has(pfx));
    expect(orphanedPrefixes, `Orphaned catalog prefixes: ${orphanedPrefixes.join(', ')}`).toEqual([]);
  });
});

// =========================================================================
// Lightweight Deterministic DOM Harness for HoverHelpController Unit Tests
// =========================================================================

type Listener = (event: unknown) => void;

class MockEventTarget {
  readonly #listeners = new Map<string, Set<Listener>>();

  addEventListener(type: string, fn: Listener): void {
    let set = this.#listeners.get(type);
    if (set === undefined) {
      set = new Set();
      this.#listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, fn: Listener): void {
    this.#listeners.get(type)?.delete(fn);
  }

  dispatch(type: string, event: Record<string, unknown> = {}): void {
    const ev = {
      type,
      preventDefault: vi.fn(),
      ...event,
    };
    for (const fn of [...(this.#listeners.get(type) ?? [])]) {
      fn(ev);
    }
  }

  listenerCount(type?: string): number {
    if (type !== undefined) return this.#listeners.get(type)?.size ?? 0;
    let total = 0;
    for (const set of this.#listeners.values()) total += set.size;
    return total;
  }
}

class MockNode extends MockEventTarget {
  parentElement: MockHTMLElement | null = null;
  readonly children: MockHTMLElement[] = [];
  isConnected = false;

  append(...nodes: MockHTMLElement[]): void {
    for (const n of nodes) {
      n.parentElement = this as unknown as MockHTMLElement;
      n.setConnected(this.isConnected);
      this.children.push(n);
    }
  }

  setConnected(val: boolean): void {
    this.isConnected = val;
    for (const c of this.children) c.setConnected(val);
  }

  contains(other: MockNode | null): boolean {
    let cur: MockNode | null = other;
    while (cur !== null) {
      if (cur === this) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  remove(): void {
    if (this.parentElement !== null) {
      const idx = this.parentElement.children.indexOf(this as unknown as MockHTMLElement);
      if (idx >= 0) this.parentElement.children.splice(idx, 1);
      this.parentElement = null;
    }
    this.setConnected(false);
  }
}

class MockElement extends MockNode {
  readonly tagName: string;
  id = '';
  className = '';
  textContent = '';
  hidden = false;
  isContentEditable = false;
  offsetWidth = 240;
  offsetHeight = 80;
  readonly style: Record<string, string> = {};
  readonly dataset: Record<string, string | undefined> = {};
  readonly #attrs = new Map<string, string>();
  rect = { left: 100, top: 100, right: 160, bottom: 130, width: 60, height: 30 };

  constructor(tagName: string) {
    super();
    this.tagName = tagName.toUpperCase();
  }

  setAttribute(name: string, value: string): void {
    this.#attrs.set(name, value);
    if (name === 'id') this.id = value;
  }

  getAttribute(name: string): string | null {
    return this.#attrs.get(name) ?? null;
  }

  hasAttribute(name: string): boolean {
    return this.#attrs.has(name);
  }

  removeAttribute(name: string): void {
    this.#attrs.delete(name);
  }

  getBoundingClientRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number } {
    return this.rect;
  }

  matchesSingle(sel: string): boolean {
    const s = sel.trim();
    if (s === '[data-help-id]') return this.hasAttribute('data-help-id');
    if (s === '[data-testid]') return this.hasAttribute('data-testid');
    if (s === 'button') return this.tagName === 'BUTTON';
    if (s === 'select') return this.tagName === 'SELECT';
    if (s === 'textarea') return this.tagName === 'TEXTAREA';
    if (s === 'input:not([type="hidden"])') {
      return this.tagName === 'INPUT' && this.getAttribute('type') !== 'hidden';
    }
    if (s === 'a[href]') return this.tagName === 'A' && this.hasAttribute('href');
    if (s === '[role="tab"]') return this.getAttribute('role') === 'tab';
    if (s === '[role="menuitem"]') return this.getAttribute('role') === 'menuitem';
    if (s === '[role="switch"]') return this.getAttribute('role') === 'switch';
    return false;
  }

  closest(selector: string): MockElement | null {
    const parts = selector.split(',');
    if (parts.some((p) => this.matchesSingle(p))) return this;
    let cur: MockElement | null = this.parentElement;
    while (cur !== null) {
      if (parts.some((p) => cur!.matchesSingle(p))) return cur;
      cur = cur.parentElement;
    }
    return null;
  }
}

class MockHTMLElement extends MockElement {}

const MINI_CATALOG: HelpCatalogV1 = {
  schemaVersion: 1,
  entries: {
    'create-box-btn': {
      title: 'Create Box',
      category: 'Modeling',
      summary: 'Create a parametric box primitive in canonical mm.',
      shortcut: 'B',
      tip: 'Canonical units stay in mm.',
    },
    'override-help': {
      title: 'Explicit Help Override',
      category: 'File & Workspace',
      summary: 'Explicit data-help-id overrides data-testid cleanly.',
    },
    viewcube: {
      title: '3D ViewCube Face',
      category: 'Viewport & Navigation',
      summary: 'Click a ViewCube face to snap the camera orientation.',
    },
  },
  prefixes: {
    'pm-': {
      title: 'Short Prefix',
      category: 'Modeling',
      summary: 'Generic fallback prefix for testing tie-breaks.',
    },
    'pm-loft-': {
      title: 'Longer Prefix',
      category: 'Modeling',
      summary: 'Longer prefix wins over shorter prefix deterministically.',
    },
    'aa-': {
      title: 'Lex First',
      category: 'Modeling',
      summary: 'Lexicographically earlier prefix for tie-break check.',
    },
    'tree-feature-': {
      title: 'Feature Tree Item',
      category: 'Tree & Timeline',
      summary: 'Select or edit this feature in the parametric tree.',
    },
  },
};

describe('OR-14 HoverHelpController State Machine, Modality Guard, Clamping & Teardown', () => {
  let mockBody: MockHTMLElement;
  let mockWindow: MockEventTarget & { innerWidth: number; innerHeight: number };
  let mockDocument: { body: MockHTMLElement; activeElement: MockHTMLElement | null; createElement: (tag: string) => MockHTMLElement };
  const origGlobals = new Map<string, unknown>();

  const setGlobal = (k: string, v: unknown): void => {
    if (!origGlobals.has(k)) origGlobals.set(k, (globalThis as Record<string, unknown>)[k]);
    (globalThis as Record<string, unknown>)[k] = v;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    mockBody = new MockHTMLElement('body');
    mockBody.setConnected(true);
    mockWindow = Object.assign(new MockEventTarget(), { innerWidth: 1280, innerHeight: 720 });
    mockDocument = {
      body: mockBody,
      activeElement: null,
      createElement: (tag: string) => new MockHTMLElement(tag),
    };
    setGlobal('Node', MockNode);
    setGlobal('Element', MockElement);
    setGlobal('HTMLElement', MockHTMLElement);
    setGlobal('document', mockDocument);
    setGlobal('window', mockWindow);
  });

  afterEach(() => {
    vi.useRealTimers();
    for (const [k, v] of origGlobals.entries()) {
      (globalThis as Record<string, unknown>)[k] = v;
    }
    origGlobals.clear();
  });

  function makeStorage(initial: Record<string, string> = {}): {
    store: Map<string, string>;
    storage: Pick<Storage, 'getItem' | 'setItem'>;
  } {
    const store = new Map(Object.entries(initial));
    return {
      store,
      storage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    };
  }

  function findCard(): MockHTMLElement {
    const card = mockBody.children.find((c) => c.id === HOVER_HELP_CARD_ID);
    expect(card).toBeDefined();
    return card!;
  }

  it('defaults ON, persists toggle state, and falls back safely when localStorage throws', () => {
    const { store, storage } = makeStorage();
    const changes: boolean[] = [];
    const ctrl = createHoverHelpController({
      catalog: MINI_CATALOG,
      storage,
      onEnabledChange: (v) => changes.push(v),
    });
    expect(ctrl.isEnabled()).toBe(true);
    expect(ctrl.toggle()).toBe(false);
    expect(store.get(HOVER_HELP_STORAGE_KEY)).toBe('0');
    expect(changes).toEqual([false]);
    ctrl.dispose();

    // Restart reads persisted OFF
    const ctrl2 = createHoverHelpController({ catalog: MINI_CATALOG, storage });
    expect(ctrl2.isEnabled()).toBe(false);
    ctrl2.dispose();

    // Throwing storage falls back cleanly to ON without throwing
    const throwingStorage: Pick<Storage, 'getItem' | 'setItem'> = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const ctrl3 = createHoverHelpController({ catalog: MINI_CATALOG, storage: throwingStorage });
    expect(ctrl3.isEnabled()).toBe(true);
    expect(() => ctrl3.setEnabled(false)).not.toThrow();
    expect(ctrl3.isEnabled()).toBe(false);
    ctrl3.dispose();
  });

  it('skips fetch when persisted OFF and retries silently on transient fetch failure', async () => {
    const { storage } = makeStorage({ [HOVER_HELP_STORAGE_KEY]: '0' });
    const fetcher = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new Error('offline transient'))
      .mockResolvedValueOnce({
        ok: true,
        json: async () => MINI_CATALOG,
      } as unknown as Response);

    const ctrl = createHoverHelpController({ storage, fetcher, deferFetch: false });
    expect(fetcher).not.toHaveBeenCalled();

    // Toggle ON triggers first fetch (fails silently)
    ctrl.setEnabled(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(ctrl.getCatalog()).toBeNull();

    // Hover retries fetch cleanly and resolves catalog
    const btn = new MockHTMLElement('button');
    btn.setAttribute('data-testid', 'create-box-btn');
    mockBody.append(btn);
    mockBody.dispatch('pointerover', { target: btn });
    await vi.advanceTimersByTimeAsync(0);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(ctrl.getCatalog()).not.toBeNull();
    vi.advanceTimersByTime(220);
    expect(findCard().hidden).toBe(false);
    ctrl.dispose();
  });

  it('enforces cold 220 ms / warm 40 ms / 0 ms cancel, pointer vs keyboard modality guard, and native title stashing', () => {
    const { storage } = makeStorage();
    const ctrl = createHoverHelpController({ catalog: MINI_CATALOG, storage });
    const card = findCard();

    const btn = new MockHTMLElement('button');
    btn.setAttribute('data-testid', 'create-box-btn');
    btn.setAttribute('title', 'Legacy native tooltip');
    mockBody.append(btn);

    // 1. Mouse click (pointerdown -> focusin) and synthetic DOM-replace pointerover at same coords NEVER flash!
    mockWindow.dispatch('pointerdown', { target: btn, clientX: 120, clientY: 110 });
    mockBody.dispatch('focusin', { target: btn });
    mockBody.dispatch('pointerover', { target: btn, clientX: 120, clientY: 110 });
    vi.advanceTimersByTime(500);
    expect(card.hidden).toBe(true);
    // Native title was stashed cleanly even on click/focus
    expect(btn.hasAttribute('title')).toBe(false);
    expect(btn.dataset['nativeTitle']).toBe('Legacy native tooltip');

    // 2. Real pointer move (>= 4 px) re-arms hover; cold hover requires 220 ms
    mockBody.dispatch('pointermove', { clientX: 130, clientY: 110 });
    mockBody.dispatch('pointerover', { target: btn, clientX: 130, clientY: 110 });
    vi.advanceTimersByTime(219);
    expect(card.hidden).toBe(true);
    vi.advanceTimersByTime(1);
    expect(card.hidden).toBe(false);
    expect(btn.getAttribute('aria-describedby')).toBe(HOVER_HELP_CARD_ID);

    // 3. Pointerout hides immediately (0 ms) and detaches aria-describedby
    mockBody.dispatch('pointerout', { target: btn, relatedTarget: mockBody });
    expect(card.hidden).toBe(true);
    expect(btn.hasAttribute('aria-describedby')).toBe(false);

    // 4. Warm scrub within 500 ms opens in 40 ms
    vi.advanceTimersByTime(100);
    mockBody.dispatch('pointerover', { target: btn });
    vi.advanceTimersByTime(39);
    expect(card.hidden).toBe(true);
    vi.advanceTimersByTime(1);
    expect(card.hidden).toBe(false);

    // 5. Scroll cancels immediately (0 ms)
    mockWindow.dispatch('scroll');
    expect(card.hidden).toBe(true);

    // 6. Keyboard Tab (keydown -> focusin) opens immediately
    mockWindow.dispatch('keydown', { key: 'Tab' });
    mockBody.dispatch('focusin', { target: btn });
    expect(card.hidden).toBe(false);

    // 7. Escape hides immediately without losing enabled state
    mockWindow.dispatch('keydown', { key: 'Escape' });
    expect(card.hidden).toBe(true);
    expect(ctrl.isEnabled()).toBe(true);

    // 8. When toggled OFF, native title is STILL stashed on hover so zero stray browser tooltips appear
    ctrl.setEnabled(false);
    const btn2 = new MockHTMLElement('button');
    btn2.setAttribute('data-testid', 'create-box-btn');
    btn2.setAttribute('title', 'Should vanish even when OFF');
    mockBody.append(btn2);
    mockBody.dispatch('pointerover', { target: btn2 });
    vi.advanceTimersByTime(500);
    expect(card.hidden).toBe(true);
    expect(btn2.hasAttribute('title')).toBe(false);
    expect(btn2.dataset['nativeTitle']).toBe('Should vanish even when OFF');

    ctrl.dispose();
  });

  it('handles F1 global toggle and ignores Shift+? inside text inputs, textarea, select, and contentEditable', () => {
    const { storage } = makeStorage();
    const ctrl = createHoverHelpController({ catalog: MINI_CATALOG, storage });
    expect(ctrl.isEnabled()).toBe(true);

    // F1 toggles OFF even inside an input
    const input = new MockHTMLElement('input');
    mockDocument.activeElement = input;
    const f1Prevent = vi.fn();
    mockWindow.dispatch('keydown', { key: 'F1', preventDefault: f1Prevent });
    expect(f1Prevent).toHaveBeenCalledTimes(1);
    expect(ctrl.isEnabled()).toBe(false);

    // Shift+? inside <input> must NOT toggle Hover-Help
    const qPrevent = vi.fn();
    mockWindow.dispatch('keydown', { key: '?', target: input, preventDefault: qPrevent });
    expect(qPrevent).not.toHaveBeenCalled();
    expect(ctrl.isEnabled()).toBe(false);

    // Shift+? inside contentEditable must NOT toggle
    const editable = new MockHTMLElement('div');
    editable.isContentEditable = true;
    mockDocument.activeElement = editable;
    mockWindow.dispatch('keydown', { key: '?', target: editable });
    expect(ctrl.isEnabled()).toBe(false);

    // Shift+? outside inputs toggles cleanly back ON
    mockDocument.activeElement = mockBody;
    mockWindow.dispatch('keydown', { key: '?', target: mockBody });
    expect(ctrl.isEnabled()).toBe(true);

    ctrl.dispose();
  });

  it('resolves data-help-id > exact data-testid > longest prefix > untagged child ancestor fallback', () => {
    const btn = new MockHTMLElement('button');
    btn.setAttribute('data-testid', 'create-box-btn');
    btn.setAttribute('data-help-id', 'override-help');
    expect(resolveHelpEntry(btn as unknown as Element, MINI_CATALOG)?.title).toBe('Explicit Help Override');

    const loftBtn = new MockHTMLElement('button');
    loftBtn.setAttribute('data-testid', 'pm-loft-section-0');
    expect(resolveHelpEntry(loftBtn as unknown as Element, MINI_CATALOG)?.title).toBe('Longer Prefix');

    // Untagged child button inside tree-feature-* resolves to ancestor prefix
    const row = new MockHTMLElement('li');
    row.setAttribute('data-testid', 'tree-feature-f1');
    const childBtn = new MockHTMLElement('button');
    row.append(childBtn);
    expect(resolveHelpEntry(childBtn as unknown as Element, MINI_CATALOG)?.title).toBe('Feature Tree Item');

    // Tagged undocumented button inside tree-feature-* does NOT falsely inherit parent!
    const badBtn = new MockHTMLElement('button');
    badBtn.setAttribute('data-testid', 'undocumented-new-btn');
    row.append(badBtn);
    expect(resolveHelpEntry(badBtn as unknown as Element, MINI_CATALOG)).toBeNull();

    // stashNativeTitle is idempotent
    badBtn.setAttribute('title', 'First');
    stashNativeTitle(badBtn as unknown as Element);
    expect(badBtn.dataset['nativeTitle']).toBe('First');
    expect(badBtn.hasAttribute('title')).toBe(false);
  });

  it('clamps card inside all 4 viewport edges and disposes cleanly with zero leaked listeners', () => {
    const { storage } = makeStorage();
    const ctrl = createHoverHelpController({ catalog: MINI_CATALOG, storage });
    const card = findCard();
    card.offsetWidth = 280;
    card.offsetHeight = 100;

    const btn = new MockHTMLElement('button');
    btn.setAttribute('data-testid', 'create-box-btn');
    mockBody.append(btn);

    // Bottom-right corner: must flip above and clamp left inside [8, 1280 - 280 - 8]
    btn.rect = { left: 1220, top: 680, right: 1270, bottom: 710, width: 50, height: 30 };
    mockWindow.dispatch('keydown', { key: 'Tab' });
    mockBody.dispatch('focusin', { target: btn });
    expect(card.hidden).toBe(false);
    expect(Number.parseInt(card.style['left']!, 10)).toBeLessThanOrEqual(1280 - 280 - 8);
    expect(Number.parseInt(card.style['left']!, 10)).toBeGreaterThanOrEqual(8);
    expect(Number.parseInt(card.style['top']!, 10)).toBeLessThanOrEqual(680 - 100);
    expect(Number.parseInt(card.style['top']!, 10)).toBeGreaterThanOrEqual(8);

    // Top-left corner: must clamp >= 8 px from left and top
    mockBody.dispatch('focusout');
    btn.rect = { left: -20, top: 2, right: 20, bottom: 28, width: 40, height: 26 };
    mockWindow.dispatch('keydown', { key: 'Tab' });
    mockBody.dispatch('focusin', { target: btn });
    expect(Number.parseInt(card.style['left']!, 10)).toBe(8);
    expect(Number.parseInt(card.style['top']!, 10)).toBe(36);

    // Dispose removes card and every listener from both body and window
    ctrl.dispose();
    expect(card.isConnected).toBe(false);
    expect(mockBody.listenerCount()).toBe(0);
    expect(mockWindow.listenerCount()).toBe(0);
    expect(btn.hasAttribute('aria-describedby')).toBe(false);
  });
});
