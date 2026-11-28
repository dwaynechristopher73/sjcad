import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { RIBBON_TABS } from '../src/ui/state.js';
import { RIBBON_TAB_SPECS } from '../src/ui/ribbon.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const APP_SRC_DIR = resolve(__dirname, '..', 'src');

function readSrc(relPath: string): string {
  return readFileSync(resolve(APP_SRC_DIR, relPath), 'utf8');
}

describe('Wave 9 Track C (W9-RIBBON-UX): First-Class 9-Tab Ribbon, Zero Overflow CSS & Zero M* UI Labels', () => {
  it('exposes all 9 workbench tabs in owner-priority order', () => {
    expect(RIBBON_TABS).toEqual([
      'solid',
      'sketch',
      'leather',
      'assembly',
      'machinery',
      'horology',
      'cam',
      'inspect',
      'export',
    ]);
    expect(RIBBON_TAB_SPECS).toEqual([
      { tab: 'solid', label: 'SOLID' },
      { tab: 'sketch', label: 'SKETCH' },
      { tab: 'leather', label: 'LEATHER' },
      { tab: 'assembly', label: 'ASSEMBLY' },
      { tab: 'machinery', label: 'MACHINERY' },
      { tab: 'horology', label: 'HOROLOGY' },
      { tab: 'cam', label: 'CAM' },
      { tab: 'inspect', label: 'INSPECT' },
      { tab: 'export', label: 'EXPORT' },
    ]);
  });

  it('deletes all 5 off-screen overflow CSS rules and inspect vertical-scroll hack', () => {
    const css = readSrc('styles.css');
    const forbiddenCssTokens = [
      '.ribbon-group-sketch-overflow',
      '.ribbon-group-inspect-overflow',
      '.ribbon-group-machinery-overflow',
      '.ribbon-group-horology-overflow',
      '.ribbon-group-cam-overflow',
      'left: 1120px',
      'left: 1320px',
      '[data-testid="ribbon-panel-inspect"]',
    ];
    for (const token of forbiddenCssTokens) {
      expect(css, `Forbidden legacy overflow CSS still present: ${token}`).not.toContain(token);
    }
  });

  it('defines each promoted panel-launch data-testid exactly once in ribbon.ts', () => {
    const ribbonSrc = readSrc('ui/ribbon.ts');
    const uniqueTestIds = [
      'inspect-open-params-btn',
      'inspect-open-calibration-btn',
      'open-surface-analysis-btn',
      'inspect-open-leather-btn',
      'inspect-open-unroll-btn',
      'open-assembly-panel-btn',
      'open-machinery-panel-btn',
      'open-horology-panel-btn',
      'open-cam-panel-btn',
      'inspect-open-export2d-btn',
      'file-shop-folder-btn',
    ];
    for (const id of uniqueTestIds) {
      const matches = ribbonSrc.match(new RegExp(`['"]${id}['"]`, 'g')) ?? [];
      expect(matches.length, `Expected exact 1× occurrence of ${id} in ribbon.ts`).toBe(1);
    }
  });

  it('contains zero internal M* milestone strings in visible UI panels while preserving ISO M-screws & M7 housing zone', () => {
    const uiFiles = [
      'ui/ribbon.ts',
      'ui/assembly-panel.ts',
      'ui/studio-drawer.ts',
      'ui/surface-analysis-panel.ts',
      'ui/sketch-advanced-popover.ts',
      'ui/cam-panel.ts',
      'ui/machinery-panel.ts',
      'ui/horology-panel.ts',
      'ui/calibration-panel.ts',
    ];
    const forbiddenMilestonePattern =
      /['"`][^'"`]*(?:\bM3\.4[abc]?\b|\bM4(?:\.[1-4])?\b|\bM5\.[1-3]\b|\bM6\.[1-3]\b|\bM7\.[1-3]\b)[^'"`]*['"`]/g;
    // Allow technical testId/className identifiers like 'ribbon-group-m34c' or 'tier1-m44-panel' (lowercase),
    // and ISO thread range 'ISO M3–M12'. Only uppercase internal milestone tags in user-visible strings fail.
    for (const rel of uiFiles) {
      const src = readSrc(rel)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/[^\n]*/g, '');
      const matches = [...src.matchAll(forbiddenMilestonePattern)].map((m) => m[0]);
      expect(matches, `Internal M* milestone string found in ${rel}: ${matches.join(', ')}`).toEqual([]);
    }

    // Verify ISO screw & M7 housing designations were NOT over-scrubbed
    expect(readSrc('ui/ribbon.ts')).toContain('ISO M3–M12');
    expect(readSrc('ui/horology-panel.ts')).toContain("'M0.6'");
    expect(readSrc('ui/horology-panel.ts')).toContain("'M7'");
  });

  it('preserves 6-package Single-Side Worker Guard in main.ts (0 runtime imports of headless vertical packages)', () => {
    const mainSrc = readSrc('main.ts');
    const forbiddenRuntimeImport =
      /^\s*import\s+(?!type\b)[^;]*['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/gm;
    expect([...mainSrc.matchAll(forbiddenRuntimeImport)]).toEqual([]);
    expect(mainSrc).toContain('createLocalFileIoController');
    expect(mainSrc).toContain('createShopCalibrationStore');
    expect(mainSrc).toContain('CalibrationPanel');
    expect(mainSrc).toContain('attachDocumentDropZone');
    expect(mainSrc).toContain('attachLaunchQueueConsumer');
  });
});
