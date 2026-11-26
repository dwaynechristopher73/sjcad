import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '../src/adapter/occt-wasm-kernel.js';
import type { BRepKernel } from '../src/port/brep-kernel.js';
import { resolveOriginPlaneFrame, type SketchEntity } from '../src/sketch/sketch-schema.js';
import type { SketchProfileRegion } from '../src/sketch/profile-extractor.js';
import { TopologyOperationError } from '../src/topology/topology-naming.js';
import {
  buildAdvancedSweepFeature,
  M3_4C_F10_CORPUS,
} from '../src/features/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

describe('F-10 — Loft & Sweep 20-Case Validity & Accuracy Suite (M3.4c-BREP)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterEach(() => {
    assertZeroLeaks(kernel);
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  it('F-10: passes all 20 loft/sweep cases (incl. SweepMode.Auxiliary guide curves & twist) with <= 1e-6 closed-form volume error and 0 leaks', () => {
    expect(M3_4C_F10_CORPUS.length).toBe(20);

    let validCount = 0;
    let closedFormCount = 0;
    let maxRelVolError = 0;
    const failures: string[] = [];

    for (const testCase of M3_4C_F10_CORPUS) {
      let shapeId: ReturnType<BRepKernel['createBox']> | null = null;
      try {
        shapeId = testCase.build(kernel);
        const valid = kernel.isValidShape(shapeId);
        const vol = kernel.getVolume(shapeId);
        if (!valid || !Number.isFinite(vol) || vol <= 0) {
          failures.push(`${testCase.id} (${testCase.name}): invalid solid (valid=${String(valid)}, vol=${String(vol)})`);
          continue;
        }
        if (testCase.expectedVolumeMm3 !== null) {
          closedFormCount += 1;
          const relErr = Math.abs(vol - testCase.expectedVolumeMm3) / testCase.expectedVolumeMm3;
          if (relErr > maxRelVolError) {
            maxRelVolError = relErr;
          }
          const limit = testCase.maxRelVolError ?? 1e-6;
          if (relErr > limit) {
            failures.push(
              `${testCase.id} (${testCase.name}): relVolErr=${relErr.toExponential(3)} > ${limit.toExponential(1)} (got=${vol.toFixed(6)}, expected=${testCase.expectedVolumeMm3.toFixed(6)})`,
            );
            continue;
          }
        }
        validCount += 1;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        failures.push(`${testCase.id} (${testCase.name}): threw ${msg}`);
      } finally {
        if (shapeId !== null) {
          kernel.releaseShape(shapeId);
        }
      }
      // P-13 zero leak check after every single corpus case.
      assertZeroLeaks(kernel);
    }

    expect(failures).toEqual([]);
    expect(closedFormCount).toBeGreaterThanOrEqual(14);
    expect(validCount).toBe(20);
    expect(maxRelVolError).toBeLessThanOrEqual(1e-6);
  });

  it('F-10: rejects auxiliary guide wire missing sweep section planes (curvilinearEquivalence: false) and missing auxSpine with 0 leaks', () => {
    const xy = resolveOriginPlaneFrame('XY');
    const xz = resolveOriginPlaneFrame('XZ');
    const rectRegion: SketchProfileRegion = {
      id: 'trap-rect',
      outerLoop: {
        id: 'trap-outer',
        segments: [
          { kind: 'line', sourceEntityId: 'l0', start: [-2, -2], end: [2, -2] },
          { kind: 'line', sourceEntityId: 'l1', start: [2, -2], end: [2, 2] },
          { kind: 'line', sourceEntityId: 'l2', start: [2, 2], end: [-2, 2] },
          { kind: 'line', sourceEntityId: 'l3', start: [-2, 2], end: [-2, -2] },
        ],
        signedArea: 16,
        boundingBox2D: { min: [-2, -2], max: [2, 2] },
      },
      holeLoops: [],
      area: 16,
      depth: 0,
    };
    const fullSpine: readonly SketchEntity[] = [
      { id: 'sp0', kind: 'point', x: 0, y: 0, construction: false, fixed: true },
      { id: 'sp1', kind: 'point', x: 0, y: 20, construction: false, fixed: true },
      { id: 'sl0', kind: 'line', startPointId: 'sp0', endPointId: 'sp1', construction: false },
    ];
    // Short guide wire spanning only z in [6, 14] misses section planes at z in [0, 6) and (14, 20].
    const shortGuide: readonly SketchEntity[] = [
      { id: 'gp0', kind: 'point', x: 5, y: 6, construction: false, fixed: true },
      { id: 'gp1', kind: 'point', x: 5, y: 14, construction: false, fixed: true },
      { id: 'gl0', kind: 'line', startPointId: 'gp0', endPointId: 'gp1', construction: false },
    ];

    expect(() =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: xy,
        profileRegion: rectRegion,
        spine: { kind: 'sketchEntities', frame: xz, entities: fullSpine },
        mode: 'auxiliary',
        auxSpine: { kind: 'sketchEntities', frame: xz, entities: shortGuide },
        guideContact: 'none',
        curvilinearEquivalence: false,
      }),
    ).toThrow(TopologyOperationError);
    assertZeroLeaks(kernel);

    expect(() =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: xy,
        profileRegion: rectRegion,
        spine: { kind: 'sketchEntities', frame: xz, entities: fullSpine },
        mode: 'auxiliary',
      }),
    ).toThrow(RangeError);
    assertZeroLeaks(kernel);
  });
});
