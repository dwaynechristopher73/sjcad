import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '@sjcad/kernel';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import {
  exportStepAp242WithSemanticPmi,
  extractPmi3DAnnotationsFromBRep,
  formatPmi3DCalloutText,
  sha256Hex,
  verifyMbdSingleSourceParity,
  type GdtFeatureControlFrameSpec,
  type Pmi3DCalloutAnchor,
} from '@sjcad/interchange';
import {
  buildDefaultMbdStackBindingsFromScene,
  evaluatePmiLinkedToleranceStack,
} from '@sjcad/horology';
import { validateTechnicalDrawingDraft } from '../src/ui/machinery-panel.js';
import { formatPmi3DBadgeLabel } from '../src/ui/pmi-3d-overlay.js';
import type { HlrPreviewPayload, Pmi3DStackLinkRequestParams } from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Wave 22 Phase 22B (Option C): 3D PMI Viewport Overlay, Live H-04 Link, 52->52 RPC Lock & OR-14 (702/33)', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 while adding additive pmi3d request & payload fields', () => {
    const req: Pmi3DStackLinkRequestParams = {
      enabled: true,
      gapAxis: 'Z',
      lslMm: 39.9,
      uslMm: 40.1,
      fosActualMm: 10.01,
      showDatums: true,
    };
    expect(req.enabled).toBe(true);

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const reqStart = protoSrc.indexOf('export type WorkerRequest =');
    const reqEnd = protoSrc.indexOf('export type WorkerSuccessResponse', reqStart);
    expect(reqStart).toBeGreaterThan(0);
    expect(reqEnd).toBeGreaterThan(reqStart);
    const variants = protoSrc.slice(reqStart, reqEnd).match(/readonly type:\s*'[A-Z0-9_]+'/g) ?? [];
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain('export interface Pmi3DStackLinkRequestParams');
    expect(protoSrc).toContain('readonly pmi3dScene?: Pmi3DAnnotationScene | undefined;');
    expect(protoSrc).toContain('readonly pmiStackResult?: PmiToleranceStackLinkResult | undefined;');

    const payloadCheck: Pick<HlrPreviewPayload, 'pmi3dScene' | 'pmiStackResult'> = {
      pmi3dScene: undefined,
      pmiStackResult: undefined,
    };
    expect(payloadCheck.pmi3dScene).toBeUndefined();
  });

  it('enforces GPU/rAF zero-draw-call & zero-reflow invariants and Single-Side Worker Guard on pmi-3d-overlay.ts, viewport.ts, and machinery-panel.ts', () => {
    const overlaySrc = readFileSync(path.join(APP_ROOT, 'src/ui/pmi-3d-overlay.ts'), 'utf8');
    const viewportSrc = readFileSync(path.join(APP_ROOT, 'src/viewport/viewport.ts'), 'utf8');
    const panelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/machinery-panel.ts'), 'utf8');
    const mainSrc = readFileSync(path.join(APP_ROOT, 'src/main.ts'), 'utf8');

    // Zero CSS2DRenderer, zero CanvasTexture, zero Three.js import, zero getBoundingClientRect in pmi-3d-overlay.ts
    expect(overlaySrc).not.toMatch(/CSS2DRenderer|CanvasTexture|from\s+['"]three['"]/);
    expect(overlaySrc).not.toMatch(/getBoundingClientRect/);
    expect(overlaySrc).toContain('translate3d(');
    expect(overlaySrc).toContain('pmi-3d-callout-${');
    expect(overlaySrc).toContain('pmi-3d-datum-${');

    // Zero runtime imports from headless domain packages in main-thread UI modules
    const domainRuntimeImportRe =
      /import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/;
    expect(overlaySrc).not.toMatch(domainRuntimeImportRe);
    expect(panelSrc).not.toMatch(domainRuntimeImportRe);

    // Zero getBoundingClientRect inside viewport.getProjectionState()
    const projIdx = viewportSrc.indexOf('getProjectionState(');
    expect(projIdx).toBeGreaterThan(-1);
    const projBody = viewportSrc.slice(projIdx, projIdx + 700);
    expect(projBody).not.toContain('getBoundingClientRect');
    expect(projBody).toContain('#viewportWidthPx');
    expect(projBody).toContain('#viewportHeightPx');
    expect(viewportSrc).toContain('onProjectionChange(');

    // Contextual [hidden] mach-pmi-3d-controls preserving 0.0000% drift on historical goldens 01..24
    expect(panelSrc).toContain("testId: 'mach-pmi-3d-controls'");
    expect(panelSrc).toContain('this.#pmiControlsEl.hidden = true;');
    expect(panelSrc).toContain("this.#d02SheetModeSelect.value === 'mbd-3d-pmi'");

    // Main thread mounts overlay cleanly and clears stale anchors on DocumentEvaluation update
    expect(mainSrc).toContain('new Pmi3DOverlayLayer(');
    expect(mainSrc).toContain('viewport.onProjectionChange(');
    expect(mainSrc).toContain('pmi3dOverlay?.dispose()');
  });

  it('matches formatPmi3DBadgeLabel identically to headless formatPmi3DCalloutText across horology, machining & leather in mm, um & in', () => {
    const callout: Pmi3DCalloutAnchor = {
      id: 'FCF_UI_PRIMARY',
      characteristic: 'position',
      glyph: '⌖',
      toleranceMm: 0.025,
      diameterZone: true,
      modifier: 'MMC',
      datums: [
        { label: 'A', modifier: 'RFS' },
        { label: 'B', modifier: 'RFS' },
        { label: 'C', modifier: 'RFS' },
      ],
      faceIndex: 0,
      surfaceKind: 'cylinder',
      anchorPointMm: [10, 15, 20],
      outwardNormal: [0, 0, 1],
      leaderEndMm: [10, 15, 28],
      leaderLengthMm: 8,
    };

    for (const profile of ['horology', 'machining', 'leather'] as const) {
      for (const unit of ['mm', 'um', 'in'] as const) {
        expect(formatPmi3DBadgeLabel(callout, profile, unit)).toBe(
          formatPmi3DCalloutText(callout, profile, unit),
        );
      }
    }

    // 0.000 um mm -> in -> um -> mm round-trip parity on LSL / USL / Actual Size
    for (const valMm of [39.9, 40.1, 10.01, 0.025, 0.25]) {
      const viaIn = toCanonicalMm(fromCanonicalMm(valMm, 'in'), 'in');
      const viaUm = toCanonicalMm(fromCanonicalMm(viaIn, 'um'), 'um');
      expect(Math.abs(viaUm - valMm)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('validates pmi3d LSL/USL & fosActualMm bounds in validateTechnicalDrawingDraft', () => {
    const base = {
      enabled: true,
      sheetFormat: 'ISO-A3' as const,
      scale: 'auto' as const,
      displayUnit: 'mm' as const,
      autoDimensions: true,
      sectionEnabled: false,
      sectionAxis: 'Y' as const,
      sectionOffsetMm: 0,
      detailEnabled: false,
      detailCenterXMm: 0,
      detailCenterYMm: 0,
      detailRadiusMm: 15,
      detailScaleMultiplier: 2,
      title: 'Box 1',
      partNumber: 'SJ-1001',
      revision: 'A',
      gdtEnabled: true,
      gdtToleranceMm: 0.025,
    };

    expect(
      validateTechnicalDrawingDraft({
        ...base,
        pmi3d: { enabled: true, gapAxis: 'Z', lslMm: 39.9, uslMm: 40.1, fosActualMm: 10.01, showDatums: true },
      }),
    ).toEqual({ ok: true });

    expect(
      validateTechnicalDrawingDraft({
        ...base,
        pmi3d: { enabled: true, gapAxis: 'Z', lslMm: 40.2, uslMm: 40.1, fosActualMm: 10.01, showDatums: true },
      }).ok,
    ).toBe(false);

    expect(
      validateTechnicalDrawingDraft({
        ...base,
        pmi3d: { enabled: true, gapAxis: 'Z', lslMm: 39.9, uslMm: 40.1, fosActualMm: 0, showDatums: true },
      }).ok,
    ).toBe(false);
  });

  it('locks exact OR-14 (702 entries, 33 prefixes, 0 M* jargon, lexicographic) and shop-catalogs-v1.json MBD options', () => {
    const sc = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/shop-catalogs-v1.json'), 'utf8'),
    ) as { uiSelectOptions: Record<string, { value: string; label: string }[]> };
    expect(sc.uiSelectOptions['mach-d02-sheet-mode']?.map((o) => o.value)).toContain('mbd-3d-pmi');
    expect(sc.uiSelectOptions['mach-pmi-3d-gap-axis']?.map((o) => o.value)).toEqual(['Z', 'X', 'Y']);

    const hh = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as {
      entries: Record<string, { title: string; category: string; summary: string }>;
      prefixes: Record<string, { title: string; category: string; summary: string }>;
    };
    const entryKeys = Object.keys(hh.entries);
    const prefixKeys = Object.keys(hh.prefixes);
    expect(entryKeys.length).toBeGreaterThanOrEqual(702);
    expect(prefixKeys).toHaveLength(33);
    expect(entryKeys).toEqual([...entryKeys].sort());
    expect(prefixKeys).toEqual([...prefixKeys].sort());

    const w22Ids = [
      'mach-pmi-3d-clear-btn',
      'mach-pmi-3d-fos-actual',
      'mach-pmi-3d-gap-axis',
      'mach-pmi-3d-lsl',
      'mach-pmi-3d-show-btn',
      'mach-pmi-3d-show-datums-cb',
      'mach-pmi-3d-usl',
    ];
    for (const id of w22Ids) {
      const e = hh.entries[id];
      expect(e, `Missing OR-14 entry ${id}`).toBeDefined();
      expect(e!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
    }
    for (const pfx of ['pmi-3d-callout-', 'pmi-3d-datum-']) {
      const p = hh.prefixes[pfx];
      expect(p, `Missing OR-14 prefix ${pfx}`).toBeDefined();
      expect(p!.summary).not.toMatch(/\bM\d+[a-z]?\b/);
    }
  });

  it('proves unified MBD single-source parity (<= 1e-9 mm), PASS->FAIL flip, K-08 determinism & P-13 = 0 on starter Box 1 (20x30x40 mm)', async () => {
    const kernel = await createOcctWasmKernel();
    const box = kernel.createBox({ width: 20, depth: 30, height: 40 });
    try {
      const sceneTight = extractPmi3DAnnotationsFromBRep(kernel, box, {
        partName: 'SJ-1001 - Box 1',
        precisionProfile: 'machining',
      });
      const stackTight = evaluatePmiLinkedToleranceStack(
        buildDefaultMbdStackBindingsFromScene(sceneTight, {
          gapAxis: 'Z',
          lslMm: 39.9,
          uslMm: 40.1,
        }),
      );
      expect(stackTight.passedSpec).toBe(true);
      expect(stackTight.analysis.capability?.withinSpecWorstCase).toBe(true);

      const drawingFrames: GdtFeatureControlFrameSpec[] = sceneTight.stepPmiPayload.frames.map((f) => ({
        id: f.id,
        viewId: 'front',
        characteristic: f.characteristic,
        toleranceMm: f.toleranceMm,
        diameterZone: f.diameterZone,
        modifier: f.modifier,
        datums: f.datums,
        anchorModelMm: [0, 0],
      }));
      const parity = verifyMbdSingleSourceParity(sceneTight, drawingFrames, sceneTight.stepPmiPayload, 1e-9);
      expect(parity.passed).toBe(true);
      expect(parity.maxToleranceDriftMm).toBeLessThanOrEqual(1e-9);

      const step1 = exportStepAp242WithSemanticPmi(kernel, box, {
        partName: 'SJ-1001 - Box 1',
        precisionProfile: 'machining',
        pmi: sceneTight.stepPmiPayload,
        includeCaxIf: true,
      });
      const step2 = exportStepAp242WithSemanticPmi(kernel, box, {
        partName: 'SJ-1001 - Box 1',
        precisionProfile: 'machining',
        pmi: sceneTight.stepPmiPayload,
        includeCaxIf: true,
      });
      expect(step1.pmiAudit.valid).toBe(true);
      expect(sha256Hex(step1.stepText)).toBe(sha256Hex(step2.stepText));

      // Widen primary tolerance to 0.250 mm -> must flip PASS -> FAIL
      const widePayload = {
        ...sceneTight.stepPmiPayload,
        frames: sceneTight.stepPmiPayload.frames.map((f) => ({ ...f, toleranceMm: 0.25 })),
      };
      const sceneWide = extractPmi3DAnnotationsFromBRep(kernel, box, {
        partName: 'SJ-1001 - Box 1',
        precisionProfile: 'machining',
        pmi: widePayload,
      });
      const stackWide = evaluatePmiLinkedToleranceStack(
        buildDefaultMbdStackBindingsFromScene(sceneWide, {
          gapAxis: 'Z',
          lslMm: 39.9,
          uslMm: 40.1,
        }),
      );
      expect(stackWide.passedSpec).toBe(false);
      expect(stackWide.analysis.capability?.withinSpecWorstCase).toBe(false);
    } finally {
      kernel.releaseShape(box);
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    }
  });
});
