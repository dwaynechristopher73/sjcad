import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  DocumentSession,
  PRECISION_PROFILES,
  type BoundingBox,
  type BRepKernel,
  type DocumentTessellationResolver,
  type PrecisionProfileId,
  type TessellationOptions,
} from '../src/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function bboxDiagonalMm(bbox: BoundingBox): number {
  return Math.hypot(
    bbox.max[0] - bbox.min[0],
    bbox.max[1] - bbox.min[1],
    bbox.max[2] - bbox.min[2],
  );
}

describe('Pre-Wave 7 Seam Prep: DocumentSessionOptions.tessellationResolver hook', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('preserves exact default horology 5e-4 mm tessellation when tessellationResolver is omitted', () => {
    expect(PRECISION_PROFILES.horology.defaultTessellation.linearDeflectionMm).toBe(5e-4);

    const watchPart = {
      kind: 'cylinder' as const,
      params: { radius: 2.5, height: 0.4, origin: [0, 0, 0] as const },
    };

    const defaultSession = new DocumentSession(kernel, [watchPart], {
      precisionProfile: 'horology',
    });
    const explicitSession = new DocumentSession(kernel, [watchPart], {
      precisionProfile: 'horology',
      tessellationOptions: {
        linearDeflection: PRECISION_PROFILES.horology.defaultTessellation.linearDeflectionMm,
        angularDeflection: PRECISION_PROFILES.horology.defaultTessellation.angularDeflectionRad,
      },
    });

    try {
      const defaultEval = defaultSession.evaluate();
      const explicitEval = explicitSession.evaluate();
      expect(defaultEval.features[0]?.vertexCount).toBeGreaterThan(0);
      expect(defaultEval.features[0]?.vertexCount).toBe(explicitEval.features[0]?.vertexCount);
      expect(defaultEval.features[0]?.triangleCount).toBe(explicitEval.features[0]?.triangleCount);
    } finally {
      defaultSession.dispose();
      explicitSession.dispose();
    }

    assertZeroLeaks(kernel);
  });

  it('preserves 5e-4 mm on watch-scale parts (<= 100 mm) while safely clamping macro R = 50 mm sphere (including via fromJSON) with P-13 = 0', () => {
    const calls: {
      readonly diagMm: number;
      readonly profile: PrecisionProfileId;
      readonly baseLinear: number | undefined;
      readonly resolvedLinear: number | undefined;
    }[] = [];

    const mixedScaleHorologyResolver: DocumentTessellationResolver = (
      bbox: BoundingBox,
      precisionProfile: PrecisionProfileId,
      base: TessellationOptions,
    ): TessellationOptions => {
      const diagMm = bboxDiagonalMm(bbox);
      const baseLinear = base.linearDeflection ?? 5e-4;
      const resolvedLinear =
        precisionProfile === 'horology' && diagMm > 100
          ? Math.max(baseLinear, diagMm * 1e-4)
          : baseLinear;
      calls.push({
        diagMm,
        profile: precisionProfile,
        baseLinear: base.linearDeflection,
        resolvedLinear,
      });
      return {
        ...base,
        linearDeflection: resolvedLinear,
      };
    };

    // Baseline watch-scale part (R = 2.5 mm, diag ~ 7.08 mm <= 100 mm) with no resolver
    const baselineWatch = new DocumentSession(
      kernel,
      [{ kind: 'cylinder', params: { radius: 2.5, height: 0.4, origin: [0, 0, 0] } }],
      { precisionProfile: 'horology' },
    );
    const baselineWatchEval = baselineWatch.evaluate();
    const expectedWatchVertices = baselineWatchEval.features[0]!.vertexCount;
    const expectedWatchTriangles = baselineWatchEval.features[0]!.triangleCount;
    baselineWatch.dispose();

    // Mixed-scale horology session: watch-scale cylinder + macro R = 50 mm sphere (diag ~ 173.2 mm)
    const session = new DocumentSession(
      kernel,
      [
        { kind: 'cylinder', params: { radius: 2.5, height: 0.4, origin: [0, 0, 0] } },
        { kind: 'sphere', params: { radius: 50, origin: [100, 0, 0] } },
      ],
      {
        precisionProfile: 'horology',
        tessellationResolver: mixedScaleHorologyResolver,
      },
    );

    let serialized: string;
    let macroTriCount: number;
    try {
      const t0 = performance.now();
      const ev = session.evaluate();
      const elapsedMs = performance.now() - t0;

      // 1. Watch-scale cylinder retains exact 5e-4 mm precision
      expect(ev.features[0]?.vertexCount).toBe(expectedWatchVertices);
      expect(ev.features[0]?.triangleCount).toBe(expectedWatchTriangles);

      // 2. Macro R = 50 mm sphere tessellates rapidly with clamped deflection (~0.01732 mm)
      //    (at 5e-4 mm unclamped horology deflection, an R=50 mm sphere explodes to >2M triangles;
      //    clamped to 173.2 * 1e-4 ≈ 0.01732 mm it stays ~72.5k triangles in ~1 s)
      const macroSphere = ev.features[1]!;
      macroTriCount = macroSphere.triangleCount;
      expect(macroTriCount).toBeGreaterThan(200);
      expect(macroTriCount).toBeLessThan(100_000);
      expect(elapsedMs).toBeLessThan(5_000);

      // Verify resolver received exact bbox + profile + base 5e-4 mm
      expect(calls).toHaveLength(2);
      expect(calls[0]!.profile).toBe('horology');
      expect(calls[0]!.baseLinear).toBe(5e-4);
      expect(calls[0]!.diagMm).toBeLessThan(100);
      expect(calls[0]!.resolvedLinear).toBe(5e-4);

      expect(calls[1]!.profile).toBe('horology');
      expect(calls[1]!.baseLinear).toBe(5e-4);
      expect(calls[1]!.diagMm).toBeGreaterThan(170);
      expect(calls[1]!.resolvedLinear).toBeCloseTo(calls[1]!.diagMm * 1e-4, 9);

      // Also verify tessellateFeatureWithFaces honors tessellationResolver
      const faceMesh = session.tessellateFeatureWithFaces(macroSphere.id);
      expect(faceMesh.triangleCount).toBe(macroTriCount);

      serialized = session.toJSON();
    } finally {
      session.dispose();
    }

    assertZeroLeaks(kernel);

    // 3. Verify DocumentSession.fromJSON forwards tessellationResolver cleanly
    const callsBeforeHydrate = calls.length;
    const hydrated = DocumentSession.fromJSON(kernel, serialized, {
      tessellationResolver: mixedScaleHorologyResolver,
    });
    try {
      const hydratedEval = hydrated.evaluate();
      expect(calls.length).toBeGreaterThan(callsBeforeHydrate);
      expect(hydratedEval.features[0]?.vertexCount).toBe(expectedWatchVertices);
      expect(hydratedEval.features[0]?.triangleCount).toBe(expectedWatchTriangles);
      expect(hydratedEval.features[1]?.triangleCount).toBe(macroTriCount);
    } finally {
      hydrated.dispose();
    }

    assertZeroLeaks(kernel);
  }, 30_000);
});
