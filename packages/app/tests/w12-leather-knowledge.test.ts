import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  LEATHER_KNOWLEDGE_LEAF_STUBS,
  resolveKnowledgeStubSource,
  rewriteStaticCopyStrings,
} from '../knowledge-pack-vite-plugin.js';
import {
  convertLengthBetweenUnits,
  DFM_L01_UI_LABEL,
  DFM_ST04_UI_LABEL,
  formatBeltDatumReadout,
  getDfmRuleDisplayLabel,
  isCo2LaserExportLocked,
} from '../src/ui/leather-dfm-panel.js';
import { getHorologyPartDefaults } from '../src/ui/horology-panel.js';
import { StitchLaceViewportRenderer } from '../src/viewport/stitch-lace-renderer.js';
import type { LeatherDfmEvalResultPayload } from '../src/worker/protocol.js';

const LEATHER_JSON_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../public/knowledge/leather-knowledge-v1.json',
);

describe('Wave 12 Track D — Leather Knowledge UI, Metrology, Labels & GPU Disposal', () => {
  it('verifies exact mm/um/in conversion parity (25.4 exact, zero drift) and D1-D4 datum formatting', () => {
    // Exact 38 in -> 965.2 mm -> 965200 um -> 38 in
    const mm = convertLengthBetweenUnits(38, 'in', 'mm');
    expect(mm).toBeCloseTo(965.2, 12);
    const um = convertLengthBetweenUnits(mm, 'mm', 'um');
    expect(um).toBeCloseTo(965200, 9);
    const roundTripIn = convertLengthBetweenUnits(um, 'um', 'in');
    expect(roundTripIn).toBeCloseTo(38, 12);

    const readoutMm = formatBeltDatumReadout(
      {
        d1Mm: 965.2,
        d2Mm: 1000.2,
        d3Mm: 1155.7,
        d4Mm: 914.4,
        cutLengthMm: 1155.7,
        needsPassThroughTiling: true,
      },
      'mm',
    );
    expect(readoutMm).toContain('D1 965.20 mm');
    expect(readoutMm).toContain('D3/Cut 1155.70 mm');
    expect(readoutMm).toContain('>1016mm Pass-Through Tile');

    const readoutIn = formatBeltDatumReadout(
      {
        d1Mm: 965.2,
        d2Mm: 1000.2,
        d3Mm: 1155.7,
        d4Mm: 914.4,
        cutLengthMm: 1155.7,
        needsPassThroughTiling: false,
      },
      'in',
    );
    expect(readoutIn).toContain('D1 38.0000 in');
    expect(readoutIn).toContain('D4 36.0000 in');
  });

  it('enforces distinct unambiguous DFM-L01 (>= 2.0 mm) vs DFM-ST-04 (>= 3.0 mm) labels and DFM-L04 laser lock state', () => {
    const l01 = getDfmRuleDisplayLabel('DFM-L01', 'fallback');
    const st04 = getDfmRuleDisplayLabel('DFM-ST-04', 'fallback');
    expect(l01).toBe(DFM_L01_UI_LABEL);
    expect(st04).toBe(DFM_ST04_UI_LABEL);
    expect(l01).toContain('2.0 mm');
    expect(st04).toContain('3.0 mm');
    expect(l01).not.toBe(st04);

    const baseResult: LeatherDfmEvalResultPayload = {
      totalThicknessMm: 4.5,
      effectiveNeutralAxisK: 0.5,
      neutralAxisOffsetMm: 2.25,
      beltDatumMm: {
        d1Mm: 965.2,
        d2Mm: 1000.2,
        d3Mm: 1155.7,
        d4Mm: 914.4,
        cutLengthMm: 1155.7,
        needsPassThroughTiling: true,
      },
      dfmIssues: [],
      errorCount: 1,
      warningCount: 0,
      co2LaserBlocked: true,
      co2LaserBlockedPlies: ['Kydex / Boltaron Acrylic-PVC Sheet'],
      chromeTanAdvisory: null,
      clickerTonnageTons: 12.5,
      clickerPressRecommendation: '20T Press',
      cobraClass4Setup: null,
      bomSummary: { threadId: 'ae-poly-138', threadLengthM: 4.2, stitchCount: 580, laceId: null, laceLengthM: 0 },
    };
    expect(isCo2LaserExportLocked('co2-laser', baseResult)).toBe(true);
    expect(isCo2LaserExportLocked('clicker-die', baseResult)).toBe(false);
    expect(isCo2LaserExportLocked('co2-laser', { ...baseResult, co2LaserBlocked: false })).toBe(false);
  });

  it('registers all 4 W12-R5b OR-17 catalog-data leaves in knowledgePackVitePlugin and hardens template brace nesting', () => {
    expect(LEATHER_KNOWLEDGE_LEAF_STUBS).toHaveLength(4);
    const json = JSON.parse(readFileSync(LEATHER_JSON_PATH, 'utf8')) as Record<string, unknown>;
    for (const stub of LEATHER_KNOWLEDGE_LEAF_STUBS) {
      expect(stub.sectionKey in json).toBe(true);
      const src = resolveKnowledgeStubSource(`/repo${stub.suffix}?v=1`);
      expect(src).not.toBeNull();
      expect(src).not.toContain('Wickett & Craig');
      expect(src).not.toContain('Fil Au Chinois');
    }

    // Stage 0 Jay note: nested `{ ... }` object literals inside `${...}` template interpolations must not confuse scanner
    const map = new Map<string, number>([['Outer runtime message string', 0]]);
    const code = `function f() { const a = \`pre \${({ k: 1 }).k} post\`; return 'Outer runtime message string'; }`;
    const out = rewriteStaticCopyStrings(code, 'app', map);
    expect(out.count).toBe(1);
    expect(out.code).toContain('return __sjT(0);');
  });

  it('renders 1 InstancedMesh stitch draw call + 1 merged BufferGeometry lace draw call and disposes GPU resources cleanly', () => {
    const renderer = new StitchLaceViewportRenderer();
    const matrices = new Float32Array(32);
    // Two identity matrices
    matrices[0] = 1;
    matrices[5] = 1;
    matrices[10] = 1;
    matrices[15] = 1;
    matrices[16] = 1;
    matrices[21] = 1;
    matrices[26] = 1;
    matrices[31] = 1;

    const stats1 = renderer.setPreview({
      stitchInstanceMatrices: matrices,
      stitchCount: 2,
      stitchColorHex: '#f5e6c8',
      stitchRadiusMm: 0.4,
      lacePositions: new Float32Array([0, 0, 0, 2, 0, 0, 2, 2, 0]),
      laceNormals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
      laceIndices: new Uint32Array([0, 1, 2]),
      laceColorHex: '#c8d0d8',
      laceIsMetallic: true,
    });
    expect(stats1.stitchCount).toBe(2);
    expect(stats1.laceTriangleCount).toBe(1);
    expect(stats1.drawCallCount).toBe(2);
    expect(stats1.disposalCount).toBe(0);

    // Re-updating disposes previous stitch + lace GPU meshes deterministically
    const stats2 = renderer.setPreview({
      stitchInstanceMatrices: matrices.slice(0, 16),
      stitchCount: 1,
      stitchColorHex: '#f5e6c8',
      stitchRadiusMm: 0.4,
      lacePositions: new Float32Array(0),
      laceNormals: new Float32Array(0),
      laceIndices: new Uint32Array(0),
      laceColorHex: '#8b4513',
      laceIsMetallic: false,
    });
    expect(stats2.stitchCount).toBe(1);
    expect(stats2.laceTriangleCount).toBe(0);
    expect(stats2.drawCallCount).toBe(1);
    expect(stats2.disposalCount).toBe(2);

    renderer.dispose();
    const stats3 = renderer.getStats();
    expect(stats3.drawCallCount).toBe(0);
    expect(stats3.disposalCount).toBe(3);
  });

  it('exposes clean defaults for watch-case, hg3-movement, and watch-complete presets', () => {
    expect(getHorologyPartDefaults('watch-case').thicknessMm).toBe(4.5);
    expect(getHorologyPartDefaults('hg3-movement').spokesEnabled).toBe(true);
    expect(getHorologyPartDefaults('watch-complete').teeth).toBe(80);
  });
});
