import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AffineMatrix3x4, TessellatedMesh } from '@sjcad/kernel';
import { toCanonicalMm } from '@sjcad/kernel/precision';
import {
  createInitialAssemblyExplodeState,
  formatAssemblyExplodeLength,
  formatAssemblyExplodeReadout,
  pushExplodeSnapshot,
  redoExplodeSnapshot,
  undoExplodeSnapshot,
} from '../src/ui/assembly-panel.js';
import { AssemblyViewportRenderer } from '../src/viewport/assembly-renderer.js';

function makeUnitBoxMesh(): TessellatedMesh {
  return {
    positions: new Float32Array([0, 0, 0, 10, 0, 0, 0, 10, 0]),
    normals: new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]),
    indices: new Uint32Array([0, 1, 2]),
    vertexCount: 3,
    triangleCount: 1,
  };
}

function translationMatrix3x4(tx: number, ty: number, tz: number): AffineMatrix3x4 {
  return [1, 0, 0, tx, 0, 1, 0, ty, 0, 0, 1, tz];
}

describe('W14-APP-INTEGRATION: Assembly Exploded View UI Helpers & GPU Renderer', () => {
  it('preserves 0.000 um display parity across mm, um, and in units', () => {
    const samplesMm = [0, 12.7, 25.4, 38.1, 101.6, 0.05];
    for (const mm of samplesMm) {
      const mmText = formatAssemblyExplodeLength(mm, 'mm');
      const umText = formatAssemblyExplodeLength(mm, 'um');
      const inText = formatAssemblyExplodeLength(mm, 'in');

      expect(mmText).toBe(`${mm.toFixed(3)} mm`);
      expect(umText).toBe(`${(mm * 1000).toFixed(1)} µm`);
      expect(inText).toBe(`${(mm / 25.4).toFixed(4)} in`);

      const parsedUmToMm = toCanonicalMm(Number.parseFloat(umText), 'um');
      expect(Math.abs(parsedUmToMm - mm)).toBeLessThanOrEqual(1e-12);
      const parsedInToMm = toCanonicalMm(Number.parseFloat(inText), 'in');
      expect(Math.abs(parsedInToMm - mm)).toBeLessThanOrEqual(2e-3);
    }

    expect(formatAssemblyExplodeLength(-0, 'mm')).toBe('0.000 mm');
    expect(formatAssemblyExplodeLength(Number.NaN, 'mm')).toBe('0.000 mm');

    const collapsed = createInitialAssemblyExplodeState();
    expect(formatAssemblyExplodeReadout(collapsed, 'mm')).toContain('Collapsed (0%)');
    expect(formatAssemblyExplodeReadout(collapsed, 'mm')).toContain('canonical STEP/BOM');

    const exploded = {
      ...pushExplodeSnapshot(collapsed, { factor: 1, strategy: 'radial', showTraceLines: true }),
      maxDisplacementMm: 50.8,
    };
    expect(formatAssemblyExplodeReadout(exploded, 'mm')).toContain('Exploded 100% (radial)');
    expect(formatAssemblyExplodeReadout(exploded, 'mm')).toContain('50.800 mm');
    expect(formatAssemblyExplodeReadout(exploded, 'um')).toContain('50800.0 µm');
    expect(formatAssemblyExplodeReadout(exploded, 'in')).toContain('2.0000 in');
  });

  it('maintains deterministic bounded explode undo/redo history and clamps factor bounds', () => {
    let st = createInitialAssemblyExplodeState();
    expect(st.current).toEqual({ factor: 0, strategy: 'auto', showTraceLines: true });
    expect(undoExplodeSnapshot(st)).toBe(st);
    expect(redoExplodeSnapshot(st)).toBe(st);
    expect(pushExplodeSnapshot(st, { factor: 0, strategy: 'auto', showTraceLines: true })).toBe(st);

    st = pushExplodeSnapshot(st, { factor: 2.5, strategy: 'axial-z', showTraceLines: true });
    expect(st.current.factor).toBe(1);
    expect(st.current.strategy).toBe('axial-z');
    expect(st.undoStack).toHaveLength(1);

    st = pushExplodeSnapshot(st, { factor: 0.5, strategy: 'radial', showTraceLines: false });
    expect(st.current).toEqual({ factor: 0.5, strategy: 'radial', showTraceLines: false });
    expect(st.undoStack).toHaveLength(2);

    st = undoExplodeSnapshot(st);
    expect(st.current).toEqual({ factor: 1, strategy: 'axial-z', showTraceLines: true });
    expect(st.redoStack).toHaveLength(1);

    st = undoExplodeSnapshot(st);
    expect(st.current).toEqual({ factor: 0, strategy: 'auto', showTraceLines: true });
    expect(st.maxDisplacementMm).toBe(0);
    expect(st.redoStack).toHaveLength(2);

    st = redoExplodeSnapshot(st);
    expect(st.current).toEqual({ factor: 1, strategy: 'axial-z', showTraceLines: true });

    let capped = createInitialAssemblyExplodeState();
    for (let i = 1; i <= 60; i += 1) {
      capped = pushExplodeSnapshot(capped, {
        factor: (i % 100) / 100,
        strategy: i % 2 === 0 ? 'axial-z' : 'radial',
        showTraceLines: true,
      });
    }
    expect(capped.undoStack).toHaveLength(50);
    expect(capped.redoStack).toHaveLength(0);

    const nanCollapsed = pushExplodeSnapshot(capped, {
      factor: Number.NaN,
      strategy: 'auto',
      showTraceLines: true,
    });
    expect(nanCollapsed.current.factor).toBe(0);
    expect(nanCollapsed.maxDisplacementMm).toBe(0);
  });

  it('updates InstancedMesh matrices in-place with 1 LineSegments overlay and disposes cleanly', () => {
    const renderer = new AssemblyViewportRenderer();
    const stats = renderer.setAssemblyScene([
      {
        partId: 'part-a',
        mesh: makeUnitBoxMesh(),
        instances: [
          { instanceId: 'root/inst-0', matrix3x4: translationMatrix3x4(0, 0, 0) },
          { instanceId: 'root/inst-1', matrix3x4: translationMatrix3x4(0, 0, 20) },
        ],
      },
    ]);
    expect(stats.prototypeCount).toBe(1);
    expect(stats.instanceCount).toBe(2);
    expect(renderer.group.children).toHaveLength(1);
    const meshBefore = renderer.group.children[0] as THREE.InstancedMesh;

    const traces = new Float32Array([0, 0, 20, 0, 0, 75]);
    renderer.applyExplodedView(
      [
        { pathKey: 'root/inst-0', explodedMatrix3x4: translationMatrix3x4(0, 0, 0) },
        { pathKey: 'root/inst-1', explodedMatrix3x4: translationMatrix3x4(0, 0, 75) },
        { pathKey: 'root/nonexistent', explodedMatrix3x4: translationMatrix3x4(99, 99, 99) },
      ],
      traces,
    );

    expect(renderer.group.children).toHaveLength(2);
    expect(renderer.group.children[0]).toBe(meshBefore);
    const lineObj = renderer.group.children[1] as THREE.LineSegments;
    expect(lineObj.isLineSegments).toBe(true);
    expect(lineObj.name).toBe('assembly-explode-trace-lines');
    const posAttr = lineObj.geometry.getAttribute('position') as THREE.BufferAttribute;
    expect(posAttr.count).toBe(2);
    expect(posAttr.getZ(0)).toBeCloseTo(20, 5);
    expect(posAttr.getZ(1)).toBeCloseTo(75, 5);

    const mat4 = new THREE.Matrix4();
    meshBefore.getMatrixAt(1, mat4);
    expect(mat4.elements[14]).toBeCloseTo(75, 6);

    renderer.resetExplodedView();
    expect(renderer.group.children).toHaveLength(1);
    meshBefore.getMatrixAt(1, mat4);
    expect(mat4.elements[14]).toBeCloseTo(20, 6);

    renderer.applyExplodedView(
      [{ pathKey: 'root/inst-1', explodedMatrix3x4: translationMatrix3x4(0, 0, 60) }],
      traces,
    );
    expect(renderer.group.children).toHaveLength(2);
    renderer.dispose();
    expect(renderer.group.children).toHaveLength(0);
    expect(renderer.getStats().instanceCount).toBe(0);
  });
});
