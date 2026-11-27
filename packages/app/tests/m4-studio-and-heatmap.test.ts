import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { DocumentEvaluation, EvaluatedFeature, KindSequenceCounters } from '@sjcad/kernel';
import {
  buildStrainHeatmapBuffers,
  computeStrainRange,
  selectStrainChannelArray,
  strainValueToRgb,
  type StrainHeatmapOverlayData,
} from '../src/viewport/strain-heatmap.js';
import {
  buildParameterRows,
  computeReorderRangeSummary,
  listBindableFieldsForFeature,
  parseOptionalTonnageFactorInput,
  validateParameterDraftInput,
} from '../src/ui/studio-state.js';
import { CadWorkerError } from '../src/worker/cad-client.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const APP_SRC_DIR = resolve(__dirname, '..', 'src');

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walkTsFiles(full));
    } else if (entry.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results.sort();
}

function defaultCounters(): KindSequenceCounters {
  return {
    box: 2,
    cylinder: 2,
    sphere: 1,
    sketch: 1,
    extrude: 1,
    revolve: 1,
    fillet: 1,
    chamfer: 1,
    shell: 1,
    boolean: 1,
    datumPlane: 1,
    datumAxis: 1,
    mirror: 2,
    linearPattern: 1,
    circularPattern: 1,
    loft: 1,
    sweep: 1,
  };
}

function makeSampleEvaluation(): DocumentEvaluation {
  const boxFeat: EvaluatedFeature = {
    id: 'feat-1',
    name: 'Box 1',
    kind: 'box',
    params: { width: 20, depth: 30, height: 40, origin: [0, 0, 0] },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 24000,
    boundingBox: { min: [0, 0, 0], max: [20, 30, 40] },
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
  const cylFeat: EvaluatedFeature = {
    id: 'feat-2',
    name: 'Cylinder 1',
    kind: 'cylinder',
    params: { radius: 10, height: 30, origin: [30, 0, 0] },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: Math.PI * 100 * 30,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
  const mirrorFeat: EvaluatedFeature = {
    id: 'feat-3',
    name: 'Mirror 1',
    kind: 'mirror',
    params: { targetFeatureId: 'feat-1', plane: { kind: 'origin', plane: 'YZ' } },
    visible: true,
    suppressed: false,
    suppressedByDependency: false,
    rolledBack: false,
    volume: 24000,
    boundingBox: null,
    mesh: null,
    vertexCount: 0,
    triangleCount: 0,
  };
  return {
    state: {
      schemaVersion: 1,
      name: 'Studio Test',
      precisionProfile: 'machining',
      parameters: [
        { name: 'W', expression: '35 mm', unit: 'mm' },
        { name: 'H', expression: 'W * 1.2', unit: 'mm' },
      ],
      parameterBindings: [
        { featureId: 'feat-1', targetPath: 'width', expression: 'W' },
      ],
      features: [
        { id: 'feat-1', name: 'Box 1', kind: 'box', params: boxFeat.params, visible: true },
        { id: 'feat-2', name: 'Cylinder 1', kind: 'cylinder', params: cylFeat.params, visible: true },
        { id: 'feat-3', name: 'Mirror 1', kind: 'mirror', params: mirrorFeat.params, visible: true },
      ],
      rollbackFeatureId: null,
      nextFeatureSequence: 4,
      nextKindSequence: defaultCounters(),
    },
    features: [boxFeat, cylFeat, mirrorFeat],
    featureCount: 3,
    visibleFeatureCount: 3,
    totalVisibleVolume: 48000,
    boundingBox: { min: [0, 0, 0], max: [40, 30, 40] },
    totalVertexCount: 0,
    totalTriangleCount: 0,
    canUndo: false,
    canRedo: false,
    lastAddedFeatureId: 'feat-3',
  };
}

describe('Single-Side Worker Import Guard (P-18 & P-17)', () => {
  it('forbids runtime imports from @sjcad/leather, @sjcad/interchange, @sjcad/assembly, @sjcad/horology, and @sjcad/cam outside cad.worker.ts', () => {
    const files = walkTsFiles(APP_SRC_DIR);
    const violations: string[] = [];

    // Match static import declarations and dynamic import() calls (bounded to single statement)
    const staticImportRe =
      /^\s*import\s+(?!type\b)[^;]*?from\s+['"](@sjcad\/(?:leather|interchange|assembly|horology|cam)(?:\/[^'"]*)?)['"]/gm;
    const dynamicImportRe =
      /\bimport\s*\(\s*['"](@sjcad\/(?:leather|interchange|assembly|horology|cam)(?:\/[^'"]*)?)['"]\s*\)/g;

    for (const file of files) {
      const rel = relative(APP_SRC_DIR, file).replace(/\\/g, '/');
      if (rel === 'worker/cad.worker.ts') {
        continue;
      }
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(staticImportRe)) {
        violations.push(`${rel}: runtime static import from "${match[1] ?? ''}"`);
      }
      for (const match of source.matchAll(dynamicImportRe)) {
        violations.push(`${rel}: dynamic import from "${match[1] ?? ''}"`);
      }
    }

    expect(violations).toEqual([]);
  });

  it('forbids runtime imports from @sjcad/kernel root barrel outside cad.worker.ts', () => {
    const files = walkTsFiles(APP_SRC_DIR);
    const violations: string[] = [];

    const staticRootKernelRe =
      /^\s*import\s+(?!type\b)[^;]*?from\s+['"]@sjcad\/kernel['"]/gm;
    const dynamicRootKernelRe = /\bimport\s*\(\s*['"]@sjcad\/kernel['"]\s*\)/g;

    for (const file of files) {
      const rel = relative(APP_SRC_DIR, file).replace(/\\/g, '/');
      if (rel === 'worker/cad.worker.ts') {
        continue;
      }
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(staticRootKernelRe)) {
        violations.push(`${rel}: runtime static import from "@sjcad/kernel" root barrel (${match[0].trim().slice(0, 60)})`);
      }
      for (const _match of source.matchAll(dynamicRootKernelRe)) {
        violations.push(`${rel}: dynamic import from "@sjcad/kernel" root barrel`);
      }
    }

    expect(violations).toEqual([]);
  });
});

describe('viewport/strain-heatmap', () => {
  it('maps compression, zero, and tension strains across diverging RGB colormap safely', () => {
    const comp = strainValueToRgb(-0.1, 0.1);
    const zero = strainValueToRgb(0, 0.1);
    const tens = strainValueToRgb(0.1, 0.1);
    const nanSafe = strainValueToRgb(Number.NaN, 0);

    // Compression is blue-dominant, zero is green-dominant, tension is red-dominant
    expect(comp[2]).toBeGreaterThan(comp[0]);
    expect(zero[1]).toBeGreaterThan(zero[0]);
    expect(zero[1]).toBeGreaterThan(zero[2]);
    expect(tens[0]).toBeGreaterThan(tens[2]);
    expect(nanSafe).toEqual(zero);
  });

  it('builds non-indexed triangle buffers, face normals, colors, and bounding box', () => {
    const data: StrainHeatmapOverlayData = {
      vertices3D: new Float32Array([
        0, 0, 0,
        10, 0, 0,
        10, 10, 0,
        0, 10, 2,
      ]),
      triangles: new Uint32Array([0, 1, 2, 0, 2, 3]),
      perTriangleArealStrain: new Float32Array([-0.05, 0.08]),
      perTriangleMaxStretch: new Float32Array([0.01, 0.09]),
      perTriangleMinStretch: new Float32Array([-0.06, -0.01]),
    };

    expect(selectStrainChannelArray(data, 'areal')).toBe(data.perTriangleArealStrain);
    expect(selectStrainChannelArray(data, 'maxStretch')).toBe(data.perTriangleMaxStretch);
    expect(selectStrainChannelArray(data, 'minStretch')).toBe(data.perTriangleMinStretch);

    const range = computeStrainRange(data.perTriangleArealStrain);
    expect(range.min).toBeCloseTo(-0.05, 5);
    expect(range.max).toBeCloseTo(0.08, 5);
    expect(range.maxAbs).toBeCloseTo(0.08, 5);

    const built = buildStrainHeatmapBuffers(data, 'areal');
    expect(built.triangleCount).toBe(2);
    expect(built.positions.length).toBe(18);
    expect(built.normals.length).toBe(18);
    expect(built.colors.length).toBe(18);
    expect(built.boundingBox).toEqual({ min: [0, 0, 0], max: [10, 10, 2] });

    // First triangle lies on Z=0 -> normal [0, 0, 1]
    expect(built.normals[0]).toBeCloseTo(0, 6);
    expect(built.normals[1]).toBeCloseTo(0, 6);
    expect(built.normals[2]).toBeCloseTo(1, 6);
    // Triangle 0 has negative strain -> blue > red; Triangle 1 has positive strain -> red > blue
    expect(built.colors[2]!).toBeGreaterThan(built.colors[0]!);
    expect(built.colors[9]!).toBeGreaterThan(built.colors[11]!);
  });
});

describe('ui/studio-state & CadWorkerError structured diagnostics', () => {
  it('evaluates parameter rows from worker extras, validates inputs, and lists bindable feature fields', () => {
    const evaluation = makeSampleEvaluation();
    const { rows, tableError } = buildParameterRows(
      evaluation,
      [
        {
          name: 'W',
          expression: '35 mm',
          unit: 'mm',
          evaluatedValue: 35,
          dimension: 'length',
          formattedCanonical: '35 mm',
          error: null,
        },
        {
          name: 'H',
          expression: 'W * 1.2',
          unit: 'mm',
          evaluatedValue: 42,
          dimension: 'length',
          formattedCanonical: '42 mm',
          error: null,
        },
      ],
      null,
    );
    expect(tableError).toBeNull();
    expect(rows).toHaveLength(2);
    expect(rows[0]?.evaluatedValue).toBeCloseTo(35, 6);
    expect(rows[1]?.evaluatedValue).toBeCloseTo(42, 6);
    expect(rows[1]?.formattedCanonical).toBe('42 mm');

    expect(validateParameterDraftInput('  W ', ' 35 mm ')).toEqual({
      ok: true,
      name: 'W',
      expression: '35 mm',
    });
    expect(validateParameterDraftInput('', '10').ok).toBe(false);
    expect(validateParameterDraftInput('123bad', '10').ok).toBe(false);
    expect(validateParameterDraftInput('pi', '10').ok).toBe(false);
    expect(validateParameterDraftInput('sin', '10').ok).toBe(false);
    expect(validateParameterDraftInput('W', '   ').ok).toBe(false);

    const boxFields = listBindableFieldsForFeature(evaluation.features[0]!);
    expect(boxFields.map((f) => f.targetPath)).toContain('width');
    expect(boxFields.map((f) => f.targetPath)).toContain('height');
    const cylFields = listBindableFieldsForFeature(evaluation.features[1]!);
    expect(cylFields.map((f) => f.targetPath)).toContain('radius');
  });

  it('computes dependency-safe timeline reorder ranges accurately from worker extras', () => {
    const evaluation = makeSampleEvaluation();
    const workerRanges = {
      'feat-1': [0, 1] as const,
      'feat-2': [0, 2] as const,
      'feat-3': [1, 2] as const,
    };
    // Cylinder 1 (idx 1) has no dependencies -> can move to [0, 2]
    const cylRange = computeReorderRangeSummary(evaluation, 'feat-2', workerRanges);
    expect(cylRange).toEqual({
      featureId: 'feat-2',
      currentIndex: 1,
      minTargetIndex: 0,
      maxTargetIndex: 2,
      canMoveEarlier: true,
      canMoveLater: true,
    });
    // Mirror 1 (idx 2) depends on Box 1 (idx 0) -> minTargetIndex is 1 (cannot precede Box 1)
    const mirrorRange = computeReorderRangeSummary(evaluation, 'feat-3', workerRanges);
    expect(mirrorRange?.minTargetIndex).toBe(1);
    expect(mirrorRange?.canMoveEarlier).toBe(true);
    expect(mirrorRange?.canMoveLater).toBe(false);
  });

  it('enforces Zero-Fabrication optional tonnage factor parsing', () => {
    expect(parseOptionalTonnageFactorInput('')).toEqual({ ok: true, value: null });
    expect(parseOptionalTonnageFactorInput('   ')).toEqual({ ok: true, value: null });
    expect(parseOptionalTonnageFactorInput('0.35')).toEqual({ ok: true, value: 0.35 });
    expect(parseOptionalTonnageFactorInput('0').ok).toBe(false);
    expect(parseOptionalTonnageFactorInput('-1').ok).toBe(false);
    expect(parseOptionalTonnageFactorInput('abc').ok).toBe(false);
  });

  it('attaches structured parameterError and timelineReorderError on CadWorkerError', () => {
    const err = new CadWorkerError(
      'Cyclic parameter reference',
      undefined,
      undefined,
      { code: 'CYCLIC_REFERENCE', parameterName: 'W', cyclePath: ['W', 'H', 'W'] },
      { code: 'DEPENDENCY_ORDER_VIOLATION', featureId: 'feat-3', targetIndex: 0, blockingFeatureIds: ['feat-1'] },
    );
    expect(err.parameterError?.code).toBe('CYCLIC_REFERENCE');
    expect(err.parameterError?.cyclePath).toEqual(['W', 'H', 'W']);
    expect(err.timelineReorderError?.code).toBe('DEPENDENCY_ORDER_VIOLATION');
    expect(err.timelineReorderError?.blockingFeatureIds).toEqual(['feat-1']);
  });
});
