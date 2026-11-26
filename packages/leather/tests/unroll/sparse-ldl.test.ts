import { describe, expect, it } from 'vitest';
import {
  factorSparseSpd,
  solveSparseSpd,
  SparseUpperCscBuilder,
} from '../../src/unroll/index.js';

describe('pure-TS sparse LDL^T + RCM solver', () => {
  it('solves a 2D grid SPD Poisson system to machine precision and reuses pre-factored handle', () => {
    const nx = 16;
    const ny = 16;
    const n = nx * ny;
    const builder = new SparseUpperCscBuilder(n);

    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const idx = y * nx + x;
        let diag = 1.0; // Dirichlet grounding term for strict SPD
        if (x + 1 < nx) {
          diag += 1;
          builder.addSymmetric(idx, idx + 1, -1);
        }
        if (x > 0) diag += 1;
        if (y + 1 < ny) {
          diag += 1;
          builder.addSymmetric(idx, idx + nx, -1);
        }
        if (y > 0) diag += 1;
        builder.addUpper(idx, idx, diag);
      }
    }

    const mat = builder.build();
    const factored = factorSparseSpd(mat);
    expect(factored).not.toBeNull();
    expect(factored!.minPivot).toBeGreaterThan(0);

    // Multiply A * xTrue -> b and verify exact recovery across 2 distinct right-hand sides
    for (const freq of [1, 3]) {
      const xTrue = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        xTrue[i] = Math.sin((i + 1) * 0.13 * freq) + 0.5 * Math.cos(i * 0.07);
      }
      const b = new Float64Array(n);
      for (let k = 0; k < n; k++) {
        const end = mat.colPtr[k + 1]!;
        for (let p = mat.colPtr[k]!; p < end; p++) {
          const r = mat.rowIdx[p]!;
          const v = mat.values[p]!;
          b[r] = b[r]! + v * xTrue[k]!;
          if (r !== k) {
            b[k] = b[k]! + v * xTrue[r]!;
          }
        }
      }

      const xSolved = factored!.solve(b);
      expect(xSolved).not.toBeNull();
      let maxErr = 0;
      for (let i = 0; i < n; i++) {
        maxErr = Math.max(maxErr, Math.abs(xSolved![i]! - xTrue[i]!));
      }
      expect(maxErr).toBeLessThan(1e-11);
    }
  });

  it('returns null cleanly on singular or indefinite matrices without NaN', () => {
    const builder = new SparseUpperCscBuilder(3);
    builder.addUpper(0, 0, 1);
    builder.addSymmetric(0, 1, -1);
    builder.addUpper(1, 1, 1);
    builder.addUpper(2, 2, -2); // indefinite negative pivot
    const mat = builder.build();
    const rhs = new Float64Array([1, 2, 3]);
    expect(solveSparseSpd(mat, rhs)).toBeNull();
  });
});
