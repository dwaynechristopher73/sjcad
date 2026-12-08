import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '@sjcad/kernel';
import { fromCanonicalMm, toCanonicalMm } from '@sjcad/kernel/precision';
import {
  auditStepAp242SemanticPmiText,
  exportStepAp242WithSemanticPmi,
  proposeDefaultStepAp242Pmi,
  sha256Hex,
  verifyStepAp242SemanticPmiRoundTrip,
  type StepPmiFrameSpec,
} from '@sjcad/interchange';
import type { HlrPackageExportFormat } from '../src/worker/protocol.js';

const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Wave 20 Phase 20B (X-04): STEP AP242 Semantic PMI App Integration, INBOX UX Fix & 52->52 RPC Lock', () => {
  it('keeps WorkerRequest RPC count strictly locked at 52 -> 52 while adding step-ap242-pmi to HlrPackageExportFormat', () => {
    const fmt: HlrPackageExportFormat = 'step-ap242-pmi';
    expect(fmt).toBe('step-ap242-pmi');

    const protoSrc = readFileSync(path.join(APP_ROOT, 'src/worker/protocol.ts'), 'utf8');
    const unionMatch = /export type WorkerRequest =([\s\S]*?)\n\nexport /.exec(protoSrc);
    expect(unionMatch).not.toBeNull();
    const variants = [...unionMatch![1]!.matchAll(/type:\s*'([A-Z0-9_]+)'/g)].map((m) => m[1]!);
    expect(variants).toHaveLength(52);
    expect(protoSrc).toContain("| 'step-ap242-pmi'");
  });

  it('removes the styles.css hiding rule so D-02 Phase 1 and Phase 2 accordions stay simultaneously open and editable', () => {
    const css = readFileSync(path.join(APP_ROOT, 'src/styles.css'), 'utf8');
    expect(css).not.toMatch(/\.mach-d02-details\[open\]\s*\+\s*\.mach-d02-details:not\(\[open\]\)/);
    expect(css).toContain('.mach-d02-details {');
    expect(css).toContain('.mach-d02-summary {');
  });

  it('mounts mach-d02-export-step-pmi-btn in MachineryPanel D-02 export row, registers OR-14 hover-help lexicographically, and keeps zero main-thread domain imports', () => {
    const panelSrc = readFileSync(path.join(APP_ROOT, 'src/ui/machinery-panel.ts'), 'utf8');
    expect(panelSrc).toContain('mach-d02-export-step-pmi-btn');
    expect(panelSrc).toContain("onExportHlrOrPackage('step-ap242-pmi'");
    const svgDxfIdx = panelSrc.indexOf('createStudioRow(this.#d02ExportSvgBtn, this.#d02ExportDxfBtn)');
    const pmiBtnIdx = panelSrc.indexOf('createStudioRow(this.#d02ExportStepPmiBtn)');
    expect(svgDxfIdx).toBeGreaterThan(-1);
    expect(pmiBtnIdx).toBeGreaterThan(svgDxfIdx);

    // Zero runtime imports from headless domain packages in MachineryPanel
    expect(panelSrc).not.toMatch(/import\s+\{[^}]*\}\s+from\s+['"]@sjcad\/(?:interchange|leather|horology|assembly|cam)['"]/);

    const help = JSON.parse(
      readFileSync(path.join(APP_ROOT, 'public/knowledge/hover-help-v1.json'), 'utf8'),
    ) as { entries: Record<string, { title: string; category: string; summary: string }> };
    const entry = help.entries['mach-d02-export-step-pmi-btn'];
    expect(entry).toBeDefined();
    expect(entry!.title).toContain('STEP AP242');
    expect(entry!.summary).toContain('ISO 10303-242');
    expect(entry!.summary).not.toMatch(/\bM\d+[a-z]?\b/);

    const keys = Object.keys(help.entries);
    const sorted = [...keys].sort();
    expect(keys).toEqual(sorted);
  });

  it('preserves exact 0.000 um round-trip parity across mm -> in -> um -> mm on horology, machining & leather PMI tolerances', () => {
    const tolerancesMm = [0.0001, 0.001, 0.002, 0.01, 0.025, 0.05, 0.15];
    for (const mm of tolerancesMm) {
      const asIn = fromCanonicalMm(mm, 'in');
      const fromIn = toCanonicalMm(asIn, 'in');
      const asUm = fromCanonicalMm(fromIn, 'um');
      const fromUm = toCanonicalMm(asUm, 'um');
      expect(Math.abs(fromUm - mm)).toBeLessThanOrEqual(1e-12);
    }
  });

  it('exports deterministic STEP AP242 + Semantic PMI + CAx-IF GVP v4.6 for both single solid and multi-solid compound (assembly) with P-13 = 0', async () => {
    const kernel = await createOcctWasmKernel();
    const boxA = kernel.createBox({ width: 80, depth: 50, height: 15 });
    const boxBRaw = kernel.createBox({ width: 20, depth: 20, height: 10 });
    const boxB = kernel.translateShape(boxBRaw, [60, 0, 12.5]);
    const compound = kernel.makeCompound([boxA, boxB]);
    try {
      for (const [label, shapeId] of [
        ['SJ-1001 - Fixture Plate', boxA],
        ['SJ-2001 - Gearbox Compound', compound],
      ] as const) {
        const basePmi = proposeDefaultStepAp242Pmi(kernel, shapeId, label, 'machining');
        const datums = basePmi.datums;
        const primaryRefFace = basePmi.frames.find((f) => f.id === 'FCF_POS_BORE' || f.id === 'FCF_PAR_TOP')?.faceIndex;
        const flatBase = basePmi.frames.find((f) => f.id === 'FCF_FLAT_A');
        const primaryFrame: StepPmiFrameSpec = {
          id: 'FCF_UI_PRIMARY',
          characteristic: 'position',
          toleranceMm: 0.025,
          diameterZone: true,
          modifier: 'MMC',
          datums: datums.map((d) => ({ label: d.label, modifier: 'RFS' as const })),
          ...(primaryRefFace !== undefined ? { faceIndex: primaryRefFace } : {}),
        };
        const frames = flatBase !== undefined ? [flatBase, primaryFrame] : [primaryFrame];
        const payload = { partName: label, precisionProfile: 'machining' as const, datums, frames };

        const exp1 = exportStepAp242WithSemanticPmi(kernel, shapeId, {
          partName: label,
          precisionProfile: 'machining',
          pmi: payload,
          includeCaxIf: true,
        });
        const exp2 = exportStepAp242WithSemanticPmi(kernel, shapeId, {
          partName: label,
          precisionProfile: 'machining',
          pmi: payload,
          includeCaxIf: true,
        });

        expect(exp1.syntaxAudit.valid).toBe(true);
        expect(exp1.pmiAudit.valid).toBe(true);
        expect(exp1.stepText).toContain('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING');
        expect(exp1.stepText).toContain('DATUM(');
        expect(exp1.stepText).toContain('POSITION_TOLERANCE');
        expect(exp1.stepText).toContain('FLATNESS_TOLERANCE');
        expect(exp1.stepText).toContain('MAXIMUM_MATERIAL_REQUIREMENT');
        expect(exp1.stepText).toContain('CAx-IF GVP v4.6');
        expect(auditStepAp242SemanticPmiText(exp1.stepText, payload).valid).toBe(true);
        expect(sha256Hex(exp1.stepText)).toBe(sha256Hex(exp2.stepText));

        const rt = verifyStepAp242SemanticPmiRoundTrip(kernel, exp1.stepText, payload, {
          expectedMetrics: exp1.metrics,
        });
        expect(rt.passed).toBe(true);
        expect(rt.pmiDiff.maxToleranceValueErrorMm).toBeLessThanOrEqual(1e-6);
      }
    } finally {
      kernel.releaseShape(compound);
      kernel.releaseShape(boxB);
      kernel.releaseShape(boxBRaw);
      kernel.releaseShape(boxA);
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    }
  });
});
