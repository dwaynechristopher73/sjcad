import { describe, expect, it } from 'vitest';
import {
  createDoglegSketchSolver,
  getPrecisionProfile,
  type SketchConstraint,
  type SketchEntity,
  type SketchPointEntity,
} from '../src/index.js';
import { solveSpdCholesky } from '../src/sketch/solver/linear-algebra.js';
import {
  analyzeSparseGramPattern,
  computeRcmOrdering,
  csrTransVecMul,
  csrVecMul,
  ldlNumeric,
  ldlSolveInPlace,
  ldlSymbolic,
  permuteSymmetricUpperCsc,
  solveSparseSpd,
  SparseGramSolver,
  transposeSparseCsr,
  transposeSparseCsrPattern,
  type SparseCsrMatrix,
  type SparseSymmetricUpperCsc,
} from '../src/sketch/solver/sparse-linear-algebra.js';

function createPrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function denseToUpperCsc(dense: Float64Array, n: number, tol = 0): SparseSymmetricUpperCsc {
  const colPtr = new Int32Array(n + 1);
  const rows: number[] = [];
  const vals: number[] = [];
  for (let k = 0; k < n; k++) {
    for (let i = 0; i <= k; i++) {
      const v = dense[i * n + k]!;
      if (i === k || !Number.isFinite(v) || Math.abs(v) > tol) {
        rows.push(i);
        vals.push(v);
      }
    }
    colPtr[k + 1] = rows.length;
  }
  return {
    size: n,
    colPtr,
    rowIdx: Int32Array.from(rows),
    values: Float64Array.from(vals),
  };
}

function upperCscToDense(mat: SparseSymmetricUpperCsc): Float64Array {
  const { size, colPtr, rowIdx, values } = mat;
  const dense = new Float64Array(size * size);
  for (let k = 0; k < size; k++) {
    for (let p = colPtr[k]!; p < colPtr[k + 1]!; p++) {
      const i = rowIdx[p]!;
      const v = values[p]!;
      dense[i * size + k] = v;
      dense[k * size + i] = v;
    }
  }
  return dense;
}

function denseToCsr(dense: Float64Array, rows: number, cols: number): SparseCsrMatrix {
  const rowPtr = new Int32Array(rows + 1);
  const colIdx: number[] = [];
  const values: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = dense[r * cols + c]!;
      if (v !== 0) {
        colIdx.push(c);
        values.push(v);
      }
    }
    rowPtr[r + 1] = colIdx.length;
  }
  return {
    rows,
    cols,
    rowPtr,
    colIdx: Int32Array.from(colIdx),
    values: Float64Array.from(values),
  };
}

function maxAbsDiff(a: Float64Array, b: Float64Array): number {
  expect(a.length).toBe(b.length);
  let maxErr = 0;
  for (let i = 0; i < a.length; i++) {
    const err = Math.abs(a[i]! - b[i]!);
    if (err > maxErr) {
      maxErr = err;
    }
  }
  return maxErr;
}

function computeUpperBandwidth(mat: SparseSymmetricUpperCsc): number {
  let bw = 0;
  for (let k = 0; k < mat.size; k++) {
    for (let p = mat.colPtr[k]!; p < mat.colPtr[k + 1]!; p++) {
      const diff = k - mat.rowIdx[p]!;
      if (diff > bw) {
        bw = diff;
      }
    }
  }
  return bw;
}

function buildAdjacencyFromUpperCsc(mat: SparseSymmetricUpperCsc): {
  adjPtr: Int32Array;
  adjIdx: Int32Array;
} {
  const n = mat.size;
  const deg = new Int32Array(n);
  for (let k = 0; k < n; k++) {
    for (let p = mat.colPtr[k]!; p < mat.colPtr[k + 1]!; p++) {
      const i = mat.rowIdx[p]!;
      if (i < k) {
        deg[i] = deg[i]! + 1;
        deg[k] = deg[k]! + 1;
      }
    }
  }
  const adjPtr = new Int32Array(n + 1);
  for (let k = 0; k < n; k++) {
    adjPtr[k + 1] = adjPtr[k]! + deg[k]!;
  }
  const adjIdx = new Int32Array(adjPtr[n]!);
  const cursor = new Int32Array(adjPtr);
  for (let k = 0; k < n; k++) {
    for (let p = mat.colPtr[k]!; p < mat.colPtr[k + 1]!; p++) {
      const i = mat.rowIdx[p]!;
      if (i < k) {
        adjIdx[cursor[i]!] = k;
        cursor[i] = cursor[i]! + 1;
        adjIdx[cursor[k]!] = i;
        cursor[k] = cursor[k]! + 1;
      }
    }
  }
  return { adjPtr, adjIdx };
}

describe('sparse-linear-algebra', () => {
  it('computes exact CSR matvec, transposed matvec, and CSR transpose round-trip', () => {
    const rows = 5;
    const cols = 7;
    const dense = new Float64Array([
      2, 0, -1, 0, 0, 3, 0,
      0, 0, 0, 0, 0, 0, 0,
      0, 4, 0, -2.5, 0, 0, 1,
      -3, 0, 0, 0, 5, 0, 0,
      0, 1.25, 0, 0, 0, -0.5, 2,
    ]);
    const csr = denseToCsr(dense, rows, cols);

    const x = Float64Array.from([1, -2, 3, 4, -5, 6, -7]);
    const ySparse = new Float64Array(rows);
    csrVecMul(csr, x, ySparse);

    const yDense = new Float64Array(rows);
    for (let r = 0; r < rows; r++) {
      let sum = 0;
      for (let c = 0; c < cols; c++) {
        sum += dense[r * cols + c]! * x[c]!;
      }
      yDense[r] = sum;
    }
    expect(maxAbsDiff(ySparse, yDense)).toBeLessThanOrEqual(1e-14);

    // Include an explicit zero entry in y to exercise the skip-zero fast path.
    const y = Float64Array.from([2, 0, -1.5, 0, 3]);
    const zSparse = new Float64Array(cols);
    zSparse.fill(999);
    csrTransVecMul(csr, y, zSparse);

    const zDense = new Float64Array(cols);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        zDense[c] = zDense[c]! + dense[r * cols + c]! * y[r]!;
      }
    }
    expect(maxAbsDiff(zSparse, zDense)).toBeLessThanOrEqual(1e-14);

    // Transpose pattern and double transpose round-trip.
    const tPat = transposeSparseCsrPattern(rows, cols, csr.rowPtr, csr.colIdx);
    expect(tPat.rows).toBe(cols);
    expect(tPat.cols).toBe(rows);
    const mt = transposeSparseCsr(csr);
    const mtt = transposeSparseCsr(mt);
    expect(Array.from(mtt.rowPtr)).toEqual(Array.from(csr.rowPtr));
    expect(Array.from(mtt.colIdx)).toEqual(Array.from(csr.colIdx));
    expect(Array.from(mtt.values)).toEqual(Array.from(csr.values));
  });

  it('computes valid RCM permutation round-trip, reduces bandwidth dramatically, and keeps star hubs fill-free', () => {
    // Empty graph.
    const empty = computeRcmOrdering(0, new Int32Array([0]), new Int32Array(0));
    expect(empty.perm.length).toBe(0);
    expect(empty.invPerm.length).toBe(0);

    // Scrambled 2-component graph: a 40-node path with scrambled numbering + a 10-node cycle.
    const n = 50;
    const rng = createPrng(0x2026_01);
    const shuffle = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = shuffle[i]!;
      shuffle[i] = shuffle[j]!;
      shuffle[j] = tmp;
    }

    const dense = new Float64Array(n * n);
    for (let i = 0; i < n; i++) {
      dense[i * n + i] = 10;
    }
    const addEdge = (u: number, v: number): void => {
      const a = shuffle[u]!;
      const b = shuffle[v]!;
      dense[a * n + b] = -1;
      dense[b * n + a] = -1;
    };
    for (let i = 0; i < 39; i++) {
      addEdge(i, i + 1);
      if (i + 2 < 40) {
        addEdge(i, i + 2);
      }
    }
    for (let i = 40; i < 49; i++) {
      addEdge(i, i + 1);
    }
    addEdge(49, 40);

    const upper = denseToUpperCsc(dense, n);
    const origBw = computeUpperBandwidth(upper);
    expect(origBw).toBeGreaterThan(25);

    const { adjPtr, adjIdx } = buildAdjacencyFromUpperCsc(upper);
    const rcm = computeRcmOrdering(n, adjPtr, adjIdx);

    // Permutation bijection round-trip check.
    const seen = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const p = rcm.perm[i]!;
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThan(n);
      expect(seen[p]).toBe(0);
      seen[p] = 1;
      expect(rcm.invPerm[p]).toBe(i);
      expect(rcm.perm[rcm.invPerm[i]!]).toBe(i);
    }

    const permuted = permuteSymmetricUpperCsc(upper, rcm);
    const rcmBw = computeUpperBandwidth(permuted);
    expect(rcmBw).toBeLessThanOrEqual(4);

    // Permuted entries must exactly match A[perm[i], perm[j]].
    const permDense = upperCscToDense(permuted);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        expect(permDense[i * n + j]).toBe(dense[rcm.perm[i]! * n + rcm.perm[j]!]);
      }
    }

    // Star graph: hub at index 0 connected to 20 leaves. RCM places hub near the end -> zero fill!
    const starN = 21;
    const starDense = new Float64Array(starN * starN);
    starDense[0] = 50;
    for (let i = 1; i < starN; i++) {
      starDense[i * starN + i] = 4;
      starDense[i] = -1;
      starDense[i * starN] = -1;
    }
    const starUpper = denseToUpperCsc(starDense, starN);
    const starAdj = buildAdjacencyFromUpperCsc(starUpper);
    const starRcm = computeRcmOrdering(starN, starAdj.adjPtr, starAdj.adjIdx);
    const starPerm = permuteSymmetricUpperCsc(starUpper, starRcm);
    const starSym = ldlSymbolic(starN, starPerm.colPtr, starPerm.rowIdx);
    // Unpermuted hub-first ordering would create 20*19/2 = 190 fill entries; RCM must have 0 fill!
    expect(starSym.lNnz).toBe(starN - 1);
  });

  it('matches dense solveSpdCholesky within 1e-12 on random sparse SPD matrices', () => {
    const rng = createPrng(0x505_cafe);

    for (const n of [1, 5, 24, 60]) {
      const m = n + 10;
      const bDense = new Float64Array(m * n);
      for (let r = 0; r < m; r++) {
        // 3 random nonzeros per row for a genuine sparse positive semi-definite base
        for (let k = 0; k < 3; k++) {
          const c = Math.floor(rng() * n);
          bDense[r * n + c] = bDense[r * n + c]! + (rng() * 2 - 1);
        }
      }

      // A = B^T B + 0.5 * I (guaranteed SPD)
      const aDense = new Float64Array(n * n);
      for (let i = 0; i < n; i++) {
        aDense[i * n + i] = 0.5;
        for (let j = i; j < n; j++) {
          let sum = 0;
          for (let r = 0; r < m; r++) {
            sum += bDense[r * n + i]! * bDense[r * n + j]!;
          }
          aDense[i * n + j] = aDense[i * n + j]! + sum;
          if (i !== j) {
            aDense[j * n + i] = aDense[i * n + j]!;
          }
        }
      }

      const rhs = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        rhs[i] = rng() * 10 - 5;
      }

      const xDense = solveSpdCholesky(aDense, rhs, n);
      expect(xDense).not.toBeNull();

      const aSparse = denseToUpperCsc(aDense, n, 0);
      const xSparse = solveSparseSpd(aSparse, rhs);
      expect(xSparse).not.toBeNull();
      expect(maxAbsDiff(xSparse!, xDense!)).toBeLessThanOrEqual(1e-12);

      // Verify zero NaN/Infinity values and residual norm.
      for (let i = 0; i < n; i++) {
        expect(Number.isFinite(xSparse![i]!)).toBe(true);
      }
      const residual = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let j = 0; j < n; j++) {
          sum += aDense[i * n + j]! * xSparse![j]!;
        }
        residual[i] = sum - rhs[i]!;
      }
      expect(maxAbsDiff(residual, new Float64Array(n))).toBeLessThanOrEqual(1e-11);
    }

    // Empty system edge case.
    const emptyMat: SparseSymmetricUpperCsc = {
      size: 0,
      colPtr: new Int32Array([0]),
      rowIdx: new Int32Array(0),
      values: new Float64Array(0),
    };
    const emptySol = solveSparseSpd(emptyMat, new Float64Array(0));
    expect(emptySol).not.toBeNull();
    expect(emptySol!.length).toBe(0);
  });

  it('rejects singular, indefinite, tiny-pivot, and non-finite matrices with null (zero NaN leaks)', () => {
    // 1. Singular matrix (row 1 = 2 * row 0)
    const singularDense = new Float64Array([
      4, 8, 0,
      8, 16, 0,
      0, 0, 5,
    ]);
    const singularRes = solveSparseSpd(denseToUpperCsc(singularDense, 3), Float64Array.from([1, 2, 3]));
    expect(singularRes).toBeNull();

    // 2. Indefinite matrix (negative eigenvalue)
    const indefDense = new Float64Array([
      1, 3, 0,
      3, 1, 0,
      0, 0, 4,
    ]);
    const indefRes = solveSparseSpd(denseToUpperCsc(indefDense, 3), Float64Array.from([1, 1, 1]));
    expect(indefRes).toBeNull();

    // 3. Tiny positive pivot below explicit pivotTol
    const tinyDense = new Float64Array([
      1, 0,
      0, 1e-14,
    ]);
    const tinyUpper = denseToUpperCsc(tinyDense, 2);
    expect(solveSparseSpd(tinyUpper, Float64Array.from([1, 1]), 1e-12)).toBeNull();
    const tinyOk = solveSparseSpd(tinyUpper, Float64Array.from([1, 1]), 1e-16);
    expect(tinyOk).not.toBeNull();
    expect(tinyOk![0]).toBeCloseTo(1, 12);
    expect(tinyOk![1]).toBeCloseTo(1e14, -4);

    // 4. NaN / Infinity entries
    const nanDense = new Float64Array([
      2, Number.NaN,
      Number.NaN, 2,
    ]);
    expect(solveSparseSpd(denseToUpperCsc(nanDense, 2), Float64Array.from([1, 1]))).toBeNull();

    const infRhs = Float64Array.from([Number.POSITIVE_INFINITY, 1]);
    const idDense = new Float64Array([2, 0, 0, 2]);
    expect(solveSparseSpd(denseToUpperCsc(idDense, 2), infRhs)).toBeNull();

    // Direct ldlSymbolic + ldlNumeric + ldlSolveInPlace verification on 3x3 example.
    const mat3 = denseToUpperCsc(
      new Float64Array([
        4, 2, 1,
        2, 5, 3,
        1, 3, 6,
      ]),
      3,
    );
    const sym3 = ldlSymbolic(3, mat3.colPtr, mat3.rowIdx);
    expect(sym3.lNnz).toBe(3);
    const num3 = ldlNumeric(mat3, sym3, 1e-30);
    expect(num3).not.toBeNull();
    expect(num3!.diag[0]).toBeCloseTo(4, 14);
    expect(num3!.diag[1]).toBeCloseTo(4, 14);
    expect(num3!.diag[2]).toBeCloseTo(4.1875, 14);
    const x3 = Float64Array.from([7, 10, 10]);
    ldlSolveInPlace(3, num3!.lColPtr, num3!.lRowIdx, num3!.lValues, num3!.diag, x3);
    expect(x3[0]).toBeCloseTo(1, 13);
    expect(x3[1]).toBeCloseTo(1, 13);
    expect(x3[2]).toBeCloseTo(1, 13);
  });

  it('SparseGramSolver matches dense normal equations across unweighted, weighted, scalar-shifted, vector-shifted, and recovery-after-singular solves', () => {
    const rows = 28;
    const cols = 32;
    const rng = createPrng(0x9a1b_2c3d);

    // Build sparse banded + cross-coupled Jacobian M (`rows x cols`)
    const mDense = new Float64Array(rows * cols);
    for (let r = 0; r < rows; r++) {
      mDense[r * cols + r] = 1.5 + rng();
      mDense[r * cols + ((r + 1) % cols)] = -0.8 + 0.4 * rng();
      mDense[r * cols + ((r + 3) % cols)] = 0.5 * (rng() - 0.5);
      if (r % 5 === 0) {
        mDense[r * cols + cols - 1] = 0.3 * (rng() - 0.5);
      }
    }
    const mCsr = denseToCsr(mDense, rows, cols);
    const gram = new SparseGramSolver(rows, cols, mCsr.rowPtr, mCsr.colIdx);

    const rhs = new Float64Array(rows);
    for (let r = 0; r < rows; r++) {
      rhs[r] = rng() * 6 - 3;
    }

    const computeDenseGram = (
      vals: Float64Array,
      weights: Float64Array | null,
      shift: number | Float64Array | null,
    ): Float64Array => {
      const g = new Float64Array(rows * rows);
      for (let i = 0; i < rows; i++) {
        const wi = weights !== null ? weights[i]! : 1;
        for (let j = i; j < rows; j++) {
          const wj = weights !== null ? weights[j]! : 1;
          let sum = 0;
          for (let c = 0; c < cols; c++) {
            sum += vals[i * cols + c]! * wi * vals[j * cols + c]! * wj;
          }
          g[i * rows + j] = sum;
          g[j * rows + i] = sum;
        }
        if (typeof shift === 'number') {
          g[i * rows + i] = g[i * rows + i]! + shift;
        } else if (shift !== null) {
          g[i * rows + i] = g[i * rows + i]! + shift[i]!;
        }
      }
      return g;
    };

    const out = new Float64Array(rows);

    // 1. Unweighted, unshifted
    const maxDiag1 = gram.assemble(mCsr.values, null);
    expect(maxDiag1).toBeGreaterThan(0);
    expect(gram.factor(null, 1e-14)).toBe(true);
    expect(gram.lastMinPivot).toBeGreaterThan(0);
    expect(gram.solveInto(rhs, out)).toBe(true);
    const ref1 = solveSpdCholesky(computeDenseGram(mDense, null, null), rhs, rows)!;
    expect(maxAbsDiff(out, ref1)).toBeLessThanOrEqual(1e-12);
    for (let r = 0; r < rows; r++) {
      expect(gram.getDiagonal(r)).toBeCloseTo(computeDenseGram(mDense, null, null)[r * rows + r]!, 12);
    }

    // 2. Scalar shift without re-assembling
    expect(gram.factor(0.35, 1e-14)).toBe(true);
    expect(gram.solveInto(rhs, out)).toBe(true);
    const ref2 = solveSpdCholesky(computeDenseGram(mDense, null, 0.35), rhs, rows)!;
    expect(maxAbsDiff(out, ref2)).toBeLessThanOrEqual(1e-12);

    // 3. Per-original-row vector shift without re-assembling (verifies perm indexing!)
    const vecShift = new Float64Array(rows);
    for (let r = 0; r < rows; r++) {
      vecShift[r] = 0.05 * (r + 1);
    }
    expect(gram.factor(vecShift, 1e-14)).toBe(true);
    expect(gram.solveInto(rhs, out)).toBe(true);
    const ref3 = solveSpdCholesky(computeDenseGram(mDense, null, vecShift), rhs, rows)!;
    expect(maxAbsDiff(out, ref3)).toBeLessThanOrEqual(1e-12);

    // 4. Row-weighted assembly
    const weights = new Float64Array(rows);
    for (let r = 0; r < rows; r++) {
      weights[r] = 0.25 + (r % 4) * 0.5;
    }
    gram.assemble(mCsr.values, weights);
    expect(gram.factor(0, 1e-14)).toBe(true);
    expect(gram.solveInto(rhs, out)).toBe(true);
    const ref4 = solveSpdCholesky(computeDenseGram(mDense, weights, null), rhs, rows)!;
    expect(maxAbsDiff(out, ref4)).toBeLessThanOrEqual(1e-12);

    // 5. Failed factorization on rank-deficient zeroed row, followed by clean recovery with shift!
    const zeroRowWeights = new Float64Array(weights);
    zeroRowWeights[7] = 0;
    gram.assemble(mCsr.values, zeroRowWeights);
    expect(gram.factor(null, 1e-12)).toBe(false);
    expect(Number.isNaN(gram.lastMinPivot)).toBe(true);

    // Recovery after failed factorization must have clean workspace and match dense solve!
    expect(gram.factor(0.1, 1e-14)).toBe(true);
    expect(gram.solveInto(rhs, out)).toBe(true);
    const ref5 = solveSpdCholesky(computeDenseGram(mDense, zeroRowWeights, 0.1), rhs, rows)!;
    expect(maxAbsDiff(out, ref5)).toBeLessThanOrEqual(1e-12);

    // Non-finite RHS must return false cleanly
    const badRhs = new Float64Array(rhs);
    badRhs[3] = Number.NaN;
    expect(gram.solveInto(badRhs, out)).toBe(false);

    // Direct analyzeSparseGramPattern -> SparseGramSolver(symbolic) constructor parity
    const sym = analyzeSparseGramPattern(rows, cols, mCsr.rowPtr, mCsr.colIdx);
    const gramFromSym = new SparseGramSolver(sym);
    gramFromSym.assemble(mCsr.values, null);
    expect(gramFromSym.factor(null, 1e-14)).toBe(true);
    const outSym = new Float64Array(rows);
    expect(gramFromSym.solveInto(rhs, outSym)).toBe(true);
    expect(maxAbsDiff(outSym, ref1)).toBeLessThanOrEqual(1e-12);
  });

  it('routes large coupled sketches (nc >= 24) through sparse Dogleg/drag while preserving exact S-04 redundant/conflicting IDs and zero branch flips', () => {
    const buildTruss = (
      targetVars: number,
      perturb = 0,
    ): {
      entities: SketchEntity[];
      constraints: SketchConstraint[];
      tipId: string;
      tipX: number;
    } => {
      const totalPoints = targetVars / 2;
      const bottomCount = Math.ceil(totalPoints / 2);
      const topCount = totalPoints - bottomCount;
      const pitch = 10;
      const height = 10;
      const diagLen = Math.hypot(pitch / 2, height);
      const entities: SketchEntity[] = [];
      const constraints: SketchConstraint[] = [];
      const bottomIds: string[] = [];
      const topIds: string[] = [];

      for (let i = 0; i < bottomCount; i++) {
        const id = `b_${i}`;
        bottomIds.push(id);
        const pt: SketchPointEntity = {
          id,
          kind: 'point',
          x: i * pitch + (i > 0 ? perturb * ((i % 2) * 2 - 1) : 0),
          y: i > 0 ? perturb * 0.5 : 0,
          construction: false,
          ...(i === 0 ? { fixed: true } : {}),
        };
        entities.push(pt);
      }
      for (let i = 0; i < topCount; i++) {
        const id = `t_${i}`;
        topIds.push(id);
        entities.push({
          id,
          kind: 'point',
          x: i * pitch + pitch / 2 - perturb * 0.5,
          y: height + perturb * 0.4,
          construction: false,
        });
      }

      let seq = 0;
      const addDist = (a: string, b: string, value: number, idOverride?: string): void => {
        seq += 1;
        constraints.push({
          id: idOverride ?? `d_${seq}`,
          kind: 'distance',
          driving: true,
          pointAId: a,
          targetKind: 'point',
          targetId: b,
          value,
        });
      };
      for (let i = 0; i < bottomCount - 1; i++) {
        addDist(bottomIds[i]!, bottomIds[i + 1]!, pitch);
      }
      for (let i = 0; i < topCount - 1; i++) {
        addDist(topIds[i]!, topIds[i + 1]!, pitch);
      }
      for (let i = 0; i < topCount; i++) {
        addDist(bottomIds[i]!, topIds[i]!, diagLen);
        if (i + 1 < bottomCount) {
          addDist(topIds[i]!, bottomIds[i + 1]!, diagLen);
        }
      }
      return {
        entities,
        constraints,
        tipId: bottomIds[bottomCount - 1]!,
        tipX: (bottomCount - 1) * pitch,
      };
    };

    const solver = createDoglegSketchSolver();
    const horology = getPrecisionProfile('horology');
    const machining = getPrecisionProfile('machining');

    // 1. Perturbed 30-var coupled truss solves tightly on horology (<= 1e-6 mm), DOF = 1
    const truss30 = buildTruss(30, 0.35);
    const initSolve = solver.solve(truss30.entities, truss30.constraints, { profile: horology });
    expect(initSolve.converged).toBe(true);
    expect(initSolve.status).toBe('under_constrained');
    expect(initSolve.variableCount).toBe(30);
    expect(initSolve.rank).toBe(29);
    expect(initSolve.dof).toBe(1);
    expect(initSolve.maxResidual).toBeLessThanOrEqual(horology.solverToleranceMm);
    expect(initSolve.underConstrainedPointIds).toContain(truss30.tipId);
    expect(initSolve.underConstrainedPointIds).not.toContain('b_0');

    // 2. Multi-frame continuous drag (exercises symbolic cache hit + Chord-Newton corrector)
    let dragged = initSolve.entities;
    for (let step = 1; step <= 4; step++) {
      const angle = step * 0.04;
      const stepRes = solver.solve(dragged, truss30.constraints, {
        profile: machining,
        dragTarget: {
          pointId: truss30.tipId,
          targetX: truss30.tipX * Math.cos(angle),
          targetY: truss30.tipX * Math.sin(angle),
        },
      });
      expect(stepRes.converged).toBe(true);
      expect(stepRes.dof).toBe(1);
      expect(stepRes.rank).toBe(29);
      expect(stepRes.maxResidual).toBeLessThanOrEqual(machining.solverToleranceMm);
      dragged = stepRes.entities;
    }
    const draggedTip = dragged.find((e) => e.id === truss30.tipId) as SketchPointEntity;
    expect(draggedTip.y).toBeGreaterThan(0.5);

    // 3. Fully constrained 30-var truss (mc === nc = 30, DOF = 0) + locked-point drag
    const lockedConstraints: SketchConstraint[] = [
      ...truss30.constraints,
      {
        id: 'lock_tip_y',
        kind: 'horizontal',
        entityId: 'bottom_base_line',
        driving: true,
      },
    ];
    const lockedEntities: SketchEntity[] = [
      ...truss30.entities,
      {
        id: 'bottom_base_line',
        kind: 'line',
        startPointId: 'b_0',
        endPointId: 'b_1',
        construction: false,
      },
    ];
    const fullRes = solver.solve(lockedEntities, lockedConstraints, { profile: horology });
    expect(fullRes.converged).toBe(true);
    expect(fullRes.status).toBe('fully_constrained');
    expect(fullRes.dof).toBe(0);
    expect(fullRes.rank).toBe(30);
    expect(fullRes.underConstrainedPointIds).toEqual([]);
    expect(fullRes.maxResidual).toBeLessThanOrEqual(horology.solverToleranceMm);

    const lockedDrag = solver.solve(fullRes.entities, lockedConstraints, {
      profile: horology,
      dragTarget: { pointId: truss30.tipId, targetX: truss30.tipX, targetY: 20 },
    });
    expect(lockedDrag.converged).toBe(true);
    expect(lockedDrag.dof).toBe(0);
    const lockedTipAfter = lockedDrag.entities.find((e) => e.id === truss30.tipId) as SketchPointEntity;
    expect(Math.abs(lockedTipAfter.y)).toBeLessThanOrEqual(1e-5);

    // 4. Over-constrained REDUNDANT (mc = 31 > nc = 30) -> sparse J^T J + exact dense QR ID
    const redundantConstraints: SketchConstraint[] = [
      ...lockedConstraints,
      {
        id: 'c_redundant_bar',
        kind: 'distance',
        driving: true,
        pointAId: 'b_0',
        targetKind: 'point',
        targetId: 'b_1',
        value: 10,
      },
    ];
    const redRes = solver.solve(lockedEntities, redundantConstraints, { profile: machining });
    expect(redRes.converged).toBe(true);
    expect(redRes.status).toBe('over_constrained_redundant');
    expect(redRes.dof).toBe(0);
    expect(redRes.redundantConstraintIds).toEqual(['c_redundant_bar']);

    // 5. Over-constrained CONFLICTING (mc = 31 > nc = 30) -> exact conflicting IDs
    const conflictingConstraints: SketchConstraint[] = [
      ...lockedConstraints,
      {
        id: 'c_conflict_bar',
        kind: 'distance',
        driving: true,
        pointAId: 'b_0',
        targetKind: 'point',
        targetId: 'b_1',
        value: 14,
      },
    ];
    const confRes = solver.solve(lockedEntities, conflictingConstraints, { profile: machining });
    expect(confRes.converged).toBe(false);
    expect(confRes.status).toBe('over_constrained_conflicting');
    expect(confRes.conflictingConstraintIds).toContain('c_conflict_bar');
    expect(confRes.conflictingConstraintIds).toContain('d_1');

    // 6. Rank-deficient mc <= nc (mc = 30, nc = 30, rank = 29, 1 duplicate bar) -> exact redundant ID + regularized drag
    const rankDefConstraints: SketchConstraint[] = [
      ...truss30.constraints,
      {
        id: 'c_dup_bar_under',
        kind: 'distance',
        driving: true,
        pointAId: 'b_0',
        targetKind: 'point',
        targetId: 'b_1',
        value: 10,
      },
    ];
    const rankDefRes = solver.solve(truss30.entities, rankDefConstraints, {
      profile: machining,
      dragTarget: { pointId: truss30.tipId, targetX: truss30.tipX, targetY: 2 },
    });
    expect(rankDefRes.converged).toBe(true);
    expect(rankDefRes.status).toBe('over_constrained_redundant');
    expect(rankDefRes.dof).toBe(1);
    expect(rankDefRes.redundantConstraintIds).toEqual(['c_dup_bar_under']);

    // 7. Multi-DOF (DOF = 3) + circle radius constraint on large 33-var sketch
    const truss32 = buildTruss(32, 0.15);
    const trimmedConstraints = truss32.constraints.slice(0, truss32.constraints.length - 2);
    const circleEntities: SketchEntity[] = [
      ...truss32.entities,
      { id: 'c_tip', kind: 'circle', centerPointId: truss32.tipId, radius: 3, construction: false },
    ];
    const circleConstraints: SketchConstraint[] = [
      ...trimmedConstraints,
      { id: 'r_tip', kind: 'radius', entityId: 'c_tip', value: 5, driving: true },
    ];
    const multiDofRes = solver.solve(circleEntities, circleConstraints, { profile: machining });
    expect(multiDofRes.converged).toBe(true);
    expect(multiDofRes.status).toBe('under_constrained');
    expect(multiDofRes.dof).toBe(3);
    expect(multiDofRes.rank).toBe(30);
    const solvedCircle = multiDofRes.entities.find((e) => e.id === 'c_tip');
    expect(solvedCircle?.kind === 'circle' ? solvedCircle.radius : 0).toBeCloseTo(5, 5);

    // 8. Large-displacement aggressive drag (forces Chord-Newton rejection, full Dogleg fallback,
    //    and backtrack factor invalidation without stale-factor or NaN corruption)
    const extremeDrag = solver.solve(initSolve.entities, truss30.constraints, {
      profile: horology,
      dragTarget: {
        pointId: truss30.tipId,
        targetX: -truss30.tipX * 2,
        targetY: truss30.tipX * 2,
      },
    });
    expect(extremeDrag.converged).toBe(true);
    expect(extremeDrag.maxResidual).toBeLessThanOrEqual(horology.solverToleranceMm);
    expect(extremeDrag.dof).toBe(1);
    for (const ent of extremeDrag.entities) {
      if (ent.kind === 'point') {
        expect(Number.isFinite(ent.x)).toBe(true);
        expect(Number.isFinite(ent.y)).toBe(true);
      }
    }
  });

  it('S-06 Phase 3 guardrail (DENSE_DIAGNOSTIC_MAX_VARS = 256): diagnoses 1,000-var redundant & conflicting sketches in < 50 ms without dense SVD stall', () => {
    const solver = createDoglegSketchSolver();
    const machining = getPrecisionProfile('machining');
    const horology = getPrecisionProfile('horology');

    const buildLargeTruss = (
      targetVars: number,
    ): {
      readonly entities: readonly SketchEntity[];
      readonly constraints: readonly SketchConstraint[];
      readonly tipId: string;
    } => {
      const totalPts = targetVars / 2;
      const bottomCount = Math.ceil(totalPts / 2);
      const topCount = totalPts - bottomCount;
      const pitch = 10;
      const height = 10;
      const diagLen = Math.hypot(pitch / 2, height);
      const entities: SketchEntity[] = [];
      const constraints: SketchConstraint[] = [];
      for (let i = 0; i < bottomCount; i++) {
        entities.push({
          id: `b_${i}`,
          kind: 'point',
          x: i * pitch,
          y: 0,
          construction: false,
          ...(i === 0 ? { fixed: true } : {}),
        });
      }
      for (let i = 0; i < topCount; i++) {
        entities.push({
          id: `t_${i}`,
          kind: 'point',
          x: i * pitch + pitch / 2,
          y: height,
          construction: false,
        });
      }
      let seq = 0;
      const addDist = (a: string, b: string, val: number): void => {
        seq += 1;
        constraints.push({
          id: `d_${seq}`,
          kind: 'distance',
          driving: true,
          pointAId: a,
          targetKind: 'point',
          targetId: b,
          value: val,
        });
      };
      for (let i = 0; i < bottomCount - 1; i++) addDist(`b_${i}`, `b_${i + 1}`, pitch);
      for (let i = 0; i < topCount - 1; i++) addDist(`t_${i}`, `t_${i + 1}`, pitch);
      for (let i = 0; i < topCount; i++) {
        addDist(`b_${i}`, `t_${i}`, diagLen);
        if (i + 1 < bottomCount) addDist(`t_${i}`, `b_${i + 1}`, diagLen);
      }
      return { entities, constraints, tipId: `b_${bottomCount - 1}` };
    };

    const truss1000 = buildLargeTruss(1000);
    // Warm up JIT + symbolic cache on clean 1,000-var truss
    const warm = solver.solve(truss1000.entities, truss1000.constraints, { profile: horology });
    expect(warm.converged).toBe(true);
    expect(warm.variableCount).toBe(1000);
    expect(warm.dof).toBe(1);
    expect(warm.maxResidual).toBeLessThanOrEqual(horology.solverToleranceMm);

    // (a) 1,000-var sketch with 1 redundant bar -> must finish in < 50 ms (no O(n^3) dense SVD!)
    const redundant1000: SketchConstraint[] = [
      ...truss1000.constraints,
      {
        id: 'c_redundant_1000',
        kind: 'distance',
        driving: true,
        pointAId: 'b_0',
        targetKind: 'point',
        targetId: 'b_1',
        value: 10,
      },
    ];
    const isStryker = '__stryker__' in globalThis;
    const isV8Coverage =
      process.env['SJCAD_COVERAGE'] === '1' ||
      (typeof process.env['NODE_V8_COVERAGE'] === 'string' &&
        process.env['NODE_V8_COVERAGE'].length > 0);
    // Uninstrumented verify/desktop stays strictly < 50 ms (matching S-06).
    // Under V8 block-coverage instrumentation on shared 2-vCPU CI runners, 250 ms remains
    // >= 100x faster than the 25,000+ ms O(n^3) dense SVD regression being guarded.
    // Under StrykerJS mutant instrumentation, inner loops carry per-expression coverage overhead
    // (~250 ms vs ~8 ms uninstrumented), still ~100x faster than the 25,000+ ms dense SVD stall.
    const guardrailLimitMs = isStryker ? 2000 : isV8Coverage ? 250 : 50;
    const measureMedian3 = <T,>(fn: () => T): { res: T; medianMs: number } => {
      const times: number[] = [];
      let last!: T;
      for (let i = 0; i < 3; i += 1) {
        const t0 = performance.now();
        last = fn();
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      return { res: last, medianMs: times[1]! };
    };

    // 1 warm-up + median-of-3 measured runs to eliminate one-time V8 compilation / GC jitter
    solver.solve(truss1000.entities, redundant1000, { profile: machining });
    const { res: redRes, medianMs: redMs } = measureMedian3(() =>
      solver.solve(truss1000.entities, redundant1000, { profile: machining }),
    );

    expect(redRes.converged).toBe(true);
    expect(redRes.status).toBe('over_constrained_redundant');
    expect(redRes.redundantConstraintIds).toContain('c_redundant_1000');
    expect(redMs).toBeLessThan(guardrailLimitMs);

    // (b) 1,000-var sketch with 1 conflicting bar -> must finish in < 50 ms (no O(n^3) dense SVD!)
    const conflicting1000: SketchConstraint[] = [
      ...truss1000.constraints,
      {
        id: 'c_conflict_1000',
        kind: 'distance',
        driving: true,
        pointAId: 'b_0',
        targetKind: 'point',
        targetId: 'b_1',
        value: 14,
      },
    ];
    solver.solve(truss1000.entities, conflicting1000, { profile: machining });
    const { res: confRes, medianMs: confMs } = measureMedian3(() =>
      solver.solve(truss1000.entities, conflicting1000, { profile: machining }),
    );

    expect(confRes.converged).toBe(false);
    expect(confRes.status).toBe('over_constrained_conflicting');
    expect(confRes.conflictingConstraintIds).toContain('c_conflict_1000');
    expect(confRes.conflictingConstraintIds).toContain('d_1');
    expect(confMs).toBeLessThan(guardrailLimitMs);
  });
});
