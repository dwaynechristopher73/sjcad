import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createOcctWasmKernel,
  DocumentSession,
  formatLength,
  fromCanonicalMm,
  getPrecisionProfile,
  PRECISION_PROFILES,
  toCanonicalMm,
  type BRepKernel,
  type DisplayUnit,
  type PrecisionProfileId,
} from '../src/index.js';

describe('PrecisionProfile contract & DisplayUnit conversions', () => {
  it('matches North Star and ADR 005 tolerance table for horology, machining, and leather', () => {
    const horology = getPrecisionProfile('horology');
    expect(horology.brepToleranceMm).toBe(1e-4);
    expect(horology.solverToleranceMm).toBe(1e-6);
    expect(horology.solverInternalStopMm).toBe(1e-8);
    expect(horology.booleanFuzzyToleranceMm).toBe(1e-5);
    expect(horology.wireHealingToleranceMm).toBe(1e-5);
    expect(horology.loopWeldToleranceMm).toBe(1e-5);
    expect(horology.minFeatureSizeMm).toBe(1e-3);
    expect(horology.unrollMaxEdgeErrorMm).toBe(5e-3);
    expect(horology.defaultTessellation).toEqual({
      linearDeflectionMm: 5e-4,
      angularDeflectionRad: 0.15,
    });
    expect(horology.defaultDisplayUnit).toBe('mm');
    expect(horology.defaultDisplayDecimals).toBe(4);

    const machining = getPrecisionProfile('machining');
    expect(machining.brepToleranceMm).toBe(1e-3);
    expect(machining.solverToleranceMm).toBe(1e-5);
    expect(machining.solverInternalStopMm).toBe(1e-7);
    expect(machining.booleanFuzzyToleranceMm).toBe(1e-4);
    expect(machining.wireHealingToleranceMm).toBe(1e-4);
    expect(machining.loopWeldToleranceMm).toBe(1e-4);
    expect(machining.minFeatureSizeMm).toBe(1e-2);
    expect(machining.unrollMaxEdgeErrorMm).toBe(2e-2);
    expect(machining.defaultTessellation).toEqual({
      linearDeflectionMm: 1e-2,
      angularDeflectionRad: 0.25,
    });
    expect(machining.defaultDisplayUnit).toBe('mm');
    expect(machining.defaultDisplayDecimals).toBe(3);

    const leather = getPrecisionProfile('leather');
    expect(leather.brepToleranceMm).toBe(5e-2);
    expect(leather.solverToleranceMm).toBe(1e-4);
    expect(leather.solverInternalStopMm).toBe(1e-6);
    expect(leather.booleanFuzzyToleranceMm).toBe(1e-3);
    expect(leather.wireHealingToleranceMm).toBe(1e-3);
    expect(leather.loopWeldToleranceMm).toBe(5e-3);
    expect(leather.minFeatureSizeMm).toBe(5e-2);
    expect(leather.unrollMaxEdgeErrorMm).toBe(5e-2);
    expect(leather.defaultTessellation).toEqual({
      linearDeflectionMm: 5e-2,
      angularDeflectionRad: 0.35,
    });
    expect(leather.defaultDisplayUnit).toBe('mm');
    expect(leather.defaultDisplayDecimals).toBe(2);

    expect(Object.keys(PRECISION_PROFILES).sort()).toEqual(['horology', 'leather', 'machining']);
    expect(() => getPrecisionProfile('invalid' as PrecisionProfileId)).toThrow(RangeError);
  });

  it('round-trips canonical mm <-> um <-> in conversions within < 1e-12 and formats cleanly', () => {
    const samplesMm = [-254, -12.3456, -0.001, 0, 0.05, 1.25, 25.4, 314.159265];
    const units: readonly DisplayUnit[] = ['mm', 'um', 'in'];

    for (const mm of samplesMm) {
      for (const unit of units) {
        const display = fromCanonicalMm(mm, unit);
        const restored = toCanonicalMm(display, unit);
        expect(Math.abs(restored - mm)).toBeLessThan(1e-12);
      }
    }

    expect(fromCanonicalMm(0.05, 'um')).toBeCloseTo(50, 12);
    expect(fromCanonicalMm(25.4, 'in')).toBeCloseTo(1, 12);
    expect(toCanonicalMm(1, 'in')).toBeCloseTo(25.4, 12);
    expect(toCanonicalMm(1, 'um')).toBeCloseTo(0.001, 12);

    expect(formatLength(12.3456, 'mm', 4)).toBe('12.3456 mm');
    expect(formatLength(0.05, 'um', 1)).toBe('50.0 µm');
    expect(formatLength(25.4, 'in', 4)).toBe('1.0000 in');
    expect(formatLength(-1e-9, 'mm', 3)).toBe('0.000 mm');

    expect(() => fromCanonicalMm(Number.NaN, 'mm')).toThrow(RangeError);
    expect(() => toCanonicalMm(Number.POSITIVE_INFINITY, 'in')).toThrow(RangeError);
  });
});

describe('DocumentSession SET_PRECISION_PROFILE & tessellation mapping', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('defaults to machining, supports deterministic SET_PRECISION_PROFILE undo/redo, and updates tessellation quality', () => {
    const session = new DocumentSession(kernel, [
      {
        kind: 'cylinder',
        name: 'Pinion Blank',
        params: { radius: 2, height: 1, origin: [0, 0, 0] },
      },
    ]);

    try {
      const initial = session.evaluate();
      expect(initial.state.precisionProfile).toBe('machining');
      expect(initial.canUndo).toBe(false);
      expect(initial.canRedo).toBe(false);
      const machiningTriangles = initial.totalTriangleCount;
      expect(machiningTriangles).toBeGreaterThan(0);

      // Switch to horology (tighter default tessellation: 5e-4 mm / 0.15 rad)
      const horologyEval = session.execute({
        type: 'SET_PRECISION_PROFILE',
        profile: 'horology',
      });
      expect(horologyEval.state.precisionProfile).toBe('horology');
      expect(horologyEval.canUndo).toBe(true);
      expect(horologyEval.canRedo).toBe(false);
      expect(horologyEval.totalTriangleCount).toBeGreaterThan(machiningTriangles);

      // Switch to leather (coarser default tessellation: 5e-2 mm / 0.35 rad)
      const leatherEval = session.execute({
        type: 'SET_PRECISION_PROFILE',
        profile: 'leather',
      });
      expect(leatherEval.state.precisionProfile).toBe('leather');
      expect(leatherEval.totalTriangleCount).toBeLessThan(horologyEval.totalTriangleCount);

      // Undo -> horology -> machining
      const undoToHorology = session.undo();
      expect(undoToHorology.state.precisionProfile).toBe('horology');
      expect(undoToHorology.totalTriangleCount).toBe(horologyEval.totalTriangleCount);
      expect(undoToHorology.canRedo).toBe(true);

      const undoToMachining = session.undo();
      expect(undoToMachining.state.precisionProfile).toBe('machining');
      expect(undoToMachining.totalTriangleCount).toBe(machiningTriangles);
      expect(undoToMachining.canUndo).toBe(false);

      // Redo -> horology -> leather
      const redoToHorology = session.redo();
      expect(redoToHorology.state.precisionProfile).toBe('horology');
      const redoToLeather = session.redo();
      expect(redoToLeather.state.precisionProfile).toBe('leather');
      expect(redoToLeather.canRedo).toBe(false);

      expect(kernel.getActiveShapeCount()).toBe(1);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
  });

  it('accepts initial precisionProfile in DocumentSessionOptions', () => {
    const session = new DocumentSession(
      kernel,
      [{ kind: 'box', params: { width: 1, depth: 1, height: 1 } }],
      { precisionProfile: 'horology' },
    );

    try {
      const evaluated = session.evaluate();
      expect(evaluated.state.precisionProfile).toBe('horology');
      expect(kernel.getActiveShapeCount()).toBe(1);
    } finally {
      session.dispose(false);
    }

    expect(kernel.getActiveShapeCount()).toBe(0);
  });
});
