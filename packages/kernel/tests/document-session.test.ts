import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, DocumentSession, type BRepKernel } from '../src/index.js';

describe('DocumentSession deterministic command & undo/redo pipeline', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
  });

  it('evaluates initial box, mutates via commands, and deterministically undoes/redoes', () => {
    const session = new DocumentSession(kernel, { width: 20, height: 30, depth: 40 });
    try {
      const initial = session.evaluate();
      expect(initial.state.box).toEqual({ width: 20, height: 30, depth: 40 });
      expect(Math.abs(initial.volume - 24_000)).toBeLessThan(1e-6);
      expect(initial.canUndo).toBe(false);
      expect(initial.canRedo).toBe(false);

      const updated = session.execute({
        type: 'SET_BOX_PARAMS',
        params: { width: 50, height: 10, depth: 10 },
      });
      expect(updated.state.box).toEqual({ width: 50, height: 10, depth: 10 });
      expect(Math.abs(updated.volume - 5_000)).toBeLessThan(1e-6);
      expect(updated.canUndo).toBe(true);
      expect(updated.canRedo).toBe(false);

      const undone = session.undo();
      expect(undone.state.box).toEqual({ width: 20, height: 30, depth: 40 });
      expect(Math.abs(undone.volume - 24_000)).toBeLessThan(1e-6);
      expect(undone.canUndo).toBe(false);
      expect(undone.canRedo).toBe(true);

      const stepAfterUndo = session.exportStep();
      expect(stepAfterUndo).toContain('ISO-10303-21;');
      expect(stepAfterUndo).toContain('END-ISO-10303-21;');

      const redone = session.redo();
      expect(redone.state.box).toEqual({ width: 50, height: 10, depth: 10 });
      expect(Math.abs(redone.volume - 5_000)).toBeLessThan(1e-6);
      expect(redone.canUndo).toBe(true);
      expect(redone.canRedo).toBe(false);

      // Executing a new command after undo clears the redo history deterministically.
      session.undo();
      const branched = session.execute({
        type: 'SET_BOX_PARAMS',
        params: { width: 12, height: 12, depth: 12 },
      });
      expect(Math.abs(branched.volume - 1_728)).toBeLessThan(1e-6);
      expect(branched.canUndo).toBe(true);
      expect(branched.canRedo).toBe(false);
    } finally {
      session.dispose(false);
    }
  });
});
