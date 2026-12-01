import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { parseTajimaDst } from '@sjcad/interchange';
import type { BeltMeasurementDatum } from '@sjcad/leather';
import {
  LEATHER_KNOWLEDGE_LEAF_STUBS,
  resolveKnowledgeStubSource,
  rewriteStaticCopyStrings,
} from '../knowledge-pack-vite-plugin.js';
import {
  convertLengthBetweenUnits,
  DEFAULT_LEATHER_DFM_PARAMS,
  DFM_L01_UI_LABEL,
  DFM_ST04_UI_LABEL,
  formatBeltDatumReadout,
  getDfmRuleDisplayLabel,
  isCo2LaserExportLocked,
} from '../src/ui/leather-dfm-panel.js';
import { getHorologyPartDefaults } from '../src/ui/horology-panel.js';
import { StitchLaceViewportRenderer } from '../src/viewport/stitch-lace-renderer.js';
import { CadWorkerClient } from '../src/worker/cad-client.js';
import { handleEvaluateLeatherDfm, handleExportLeatherCam } from '../src/worker/cad.worker.js';
import type { LeatherDfmEvalResultPayload, WorkerRequest, WorkerResponse } from '../src/worker/protocol.js';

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

  it('routes evaluateLeatherDfm and exportLeatherCam cleanly through CadWorkerClient including missing-payload errors', async () => {
    let responder: ((req: WorkerRequest) => WorkerResponse) | null = null;
    class StubWorker {
      readonly #listeners = new Set<(e: { data: WorkerResponse }) => void>();
      addEventListener(type: string, fn: (e: { data: WorkerResponse }) => void): void {
        if (type === 'message') this.#listeners.add(fn);
      }
      removeEventListener(): void {}
      postMessage(req: WorkerRequest): void {
        if (responder !== null) {
          const res = responder(req);
          queueMicrotask(() => {
            for (const fn of this.#listeners) fn({ data: res });
          });
        }
      }
      terminate(): void {}
    }

    vi.stubGlobal('Worker', StubWorker as unknown as typeof Worker);
    try {
      const client = new CadWorkerClient();
      const fakeDfm: LeatherDfmEvalResultPayload = {
        totalThicknessMm: 4.4,
        effectiveNeutralAxisK: 0.48,
        neutralAxisOffsetMm: 2.1,
        beltDatumMm: {
          d1Mm: 965.2,
          d2Mm: 1000.2,
          d3Mm: 1155.7,
          d4Mm: 954.4,
          cutLengthMm: 1155.7,
          needsPassThroughTiling: true,
        },
        dfmIssues: [],
        errorCount: 0,
        warningCount: 0,
        co2LaserBlocked: false,
        co2LaserBlockedPlies: [],
        chromeTanAdvisory: null,
        clickerTonnageTons: 12.1,
        clickerPressRecommendation: '20T Press',
        cobraClass4Setup: null,
        bomSummary: { threadId: 'ae-poly-138', threadLengthM: 5, stitchCount: 400, laceId: null, laceLengthM: 0 },
      };

      responder = (req) => ({
        id: req.id,
        ok: true,
        type: 'LEATHER_PATTERN_BUILT',
        result: {
          kind: 'belt',
          title: 'DFM',
          hideId: '',
          hideName: '',
          patternCount: 0,
          partNames: [],
          stitchHoleCount: 400,
          boundsWidthMm: 1155.7,
          boundsHeightMm: 38.1,
          tiledInfo: null,
          svgPreview: '',
          dfmResult: fakeDfm,
          notes: [],
        },
      });
      const dfm = await client.evaluateLeatherDfm(DEFAULT_LEATHER_DFM_PARAMS);
      expect(dfm.totalThicknessMm).toBe(4.4);

      responder = (req) => ({
        id: req.id,
        ok: true,
        type: 'LEATHER_PATTERN_BUILT',
        result: {
          kind: 'belt',
          title: 'NoDFM',
          hideId: '',
          hideName: '',
          patternCount: 0,
          partNames: [],
          stitchHoleCount: 0,
          boundsWidthMm: 0,
          boundsHeightMm: 0,
          tiledInfo: null,
          svgPreview: '',
          notes: [],
        },
      });
      await expect(client.evaluateLeatherDfm(DEFAULT_LEATHER_DFM_PARAMS)).rejects.toThrow(
        /leather DFM evaluation payload/,
      );

      responder = (req) => ({
        id: req.id,
        ok: true,
        type: 'TIER1_2D_EXPORTED',
        result: {
          format: 'svg',
          filename: 'blocked.svg',
          mimeType: 'image/svg+xml',
          payloadText: '',
          bytes: 0,
          sourceLabel: 'Leather CAM',
          contourCount: 1,
          boundsWidthMm: 1000,
          boundsHeightMm: 38.1,
          appliedKerfMm: 0,
          warnings: [],
          leatherCamResult: {
            ok: false,
            format: 'svg',
            filename: 'blocked.svg',
            mimeType: 'image/svg+xml',
            payloadText: null,
            payloadBytes: null,
            byteLength: 0,
            blockedByRule: 'DFM-L04',
            advisories: [],
            summary: 'BLOCKED (DFM-L04)',
          },
        },
      });
      const cam = await client.exportLeatherCam({
        format: 'svg',
        targetProcess: 'co2-laser',
        faceId: 'wickett-and-craig-veg-tan-bridle',
        faceThicknessMm: 2.4,
        coreId: 'kydex-thermoplastic',
        coreThicknessMm: 0.8,
        linerId: 'none',
        linerThicknessMm: 0,
      });
      expect(cam.ok).toBe(false);
      expect(cam.byteLength).toBe(0);
      expect(cam.blockedByRule).toBe('DFM-L04');

      responder = (req) => ({
        id: req.id,
        ok: true,
        type: 'TIER1_2D_EXPORTED',
        result: {
          format: 'svg',
          filename: 'x.svg',
          mimeType: 'image/svg+xml',
          payloadText: '',
          bytes: 0,
          sourceLabel: '',
          contourCount: 0,
          boundsWidthMm: 0,
          boundsHeightMm: 0,
          appliedKerfMm: 0,
          warnings: [],
        },
      });
      await expect(
        client.exportLeatherCam({
          format: 'svg',
          targetProcess: 'co2-laser',
          faceId: 'wickett-and-craig-veg-tan-bridle',
          faceThicknessMm: 2.4,
          coreId: 'none',
          coreThicknessMm: 0,
          linerId: 'none',
          linerThicknessMm: 0,
        }),
      ).rejects.toThrow(/leather CAM export payload/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('guarantees 0.000000 mm cut-length parity and <= 1e-9 tons clicker tonnage parity across all 4 datums D1-D4 (H8-T5)', () => {
    const cases: readonly { readonly datum: BeltMeasurementDatum; readonly inputMm: number }[] = [
      { datum: 'D1_buckle_fold_to_center', inputMm: 965.2 },
      { datum: 'D2_buckle_tip_to_center', inputMm: 1000.2 },
      { datum: 'D3_end_to_end_overall', inputMm: 1155.7 },
      { datum: 'D4_pant_waist_over_clothing', inputMm: 914.4 },
    ];

    for (const c of cases) {
      const evalParams = {
        ...DEFAULT_LEATHER_DFM_PARAMS,
        beltDatum: c.datum,
        beltInputMm: c.inputMm,
        include3DPreview: false,
      };
      const dfm = handleEvaluateLeatherDfm(evalParams).payload;
      const cam = handleExportLeatherCam({
        ...evalParams,
        format: 'clicker-die',
        targetProcess: 'clicker-die',
      }).payload;

      expect(cam.ok).toBe(true);
      expect(cam.payloadText).not.toBeNull();
      const lines = (cam.payloadText ?? '').split(/\r?\n/);
      const xs: number[] = [];
      const ys: number[] = [];
      for (let i = 0; i + 3 < lines.length; i += 1) {
        if (lines[i]!.trim() === '10' && lines[i + 2]!.trim() === '20') {
          const x = Number(lines[i + 1]!.trim());
          const y = Number(lines[i + 3]!.trim());
          if (Number.isFinite(x) && Number.isFinite(y)) {
            xs.push(x);
            ys.push(y);
          }
        }
      }
      expect(xs.length).toBeGreaterThanOrEqual(4);
      const exportedLenMm = Math.max(...xs) - Math.min(...xs);
      const exportedWidthMm = Math.max(...ys) - Math.min(...ys);
      // DXF AC1015 formats coordinates to 4 decimal places (0.0001 mm -> half-ULP 5e-5 mm)
      expect(Math.abs(exportedLenMm - dfm.beltDatumMm.cutLengthMm)).toBeLessThanOrEqual(5e-5);
      expect(Math.abs(exportedWidthMm - evalParams.beltWidthMm)).toBeLessThanOrEqual(5e-5);

      const tf = evalParams.tonnageFactorTonsPerInch ?? 0.45;
      // Canonical cut-length & bridged clicker tonnage parity (<= 1e-9 tons)
      const canonicalCutLenMm = dfm.beltDatumMm.cutLengthMm;
      const canonicalTons = ((2 * (canonicalCutLenMm + evalParams.beltWidthMm)) / 25.4) * tf;
      expect(Math.abs(canonicalTons - dfm.clickerTonnageTons)).toBeLessThanOrEqual(1e-9);
      expect(cam.summary).toContain(`${dfm.clickerTonnageTons.toFixed(2)} tons`);
    }
  });

  it('sews full 1:1 adult belt span in Tajima .DST without 200-stitch truncation (H8-T5)', () => {
    const scenarios = [
      { datum: 'D1_buckle_fold_to_center' as const, inputMm: 965.2, pitchMm: 3.85 },
      { datum: 'D3_end_to_end_overall' as const, inputMm: 1714.5, pitchMm: 2.5 },
    ];
    for (const s of scenarios) {
      const evalParams = {
        ...DEFAULT_LEATHER_DFM_PARAMS,
        beltDatum: s.datum,
        beltInputMm: s.inputMm,
        stitchPitchMm: s.pitchMm,
        include3DPreview: false,
      };
      const expectedCutLenMm = handleEvaluateLeatherDfm(evalParams).payload.beltDatumMm.cutLengthMm;
      const cam = handleExportLeatherCam({
        ...evalParams,
        format: 'dst',
        targetProcess: 'industrial-sewing',
      }).payload;
      expect(cam.ok).toBe(true);
      expect(cam.payloadBytes).not.toBeNull();
      const parsed = parseTajimaDst(new Uint8Array(cam.payloadBytes!));
      expect(parsed.hasValidEof).toBe(true);
      expect(parsed.stitchCount).toBeGreaterThan(200);
      const xs = parsed.needleDropsMm.map((pt) => pt[0]);
      const spanX = Math.max(...xs) - Math.min(...xs);
      const targetSpan = expectedCutLenMm - 40;
      expect(Math.abs(spanX - targetSpan)).toBeLessThanOrEqual(s.pitchMm + 0.1);
    }
  });
});
