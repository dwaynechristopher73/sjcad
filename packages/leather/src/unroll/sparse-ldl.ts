/**
 * Self-contained pure-TypeScript sparse SPD linear algebra solver for `@sjcad/leather`:
 * - Upper-triangle Compressed Sparse Column (CSC) matrix builder
 * - George-Liu pseudo-peripheral Reverse Cuthill-McKee (RCM) fill-reducing ordering
 * - Tim Davis's exact symbolic & numeric sparse `LDL^T` factorization
 * - Reusable pre-factored solver handle so ARAP factors the invariant cotangent
 *   Laplacian once and executes `O(nnz(L))` triangular back-substitutions per iteration
 *
 * Zero external dependencies and zero internal `@sjcad/kernel` imports.
 */

export interface SparseSymmetricUpperCsc {
  readonly size: number;
  /** Column offsets, length `size + 1`. Column `k` stores rows `i <= k` sorted ascending, diagonal last. */
  readonly colPtr: Int32Array;
  /** Row indices `<= k` within column `k`, sorted strictly ascending. */
  readonly rowIdx: Int32Array;
  /** Numerical entries aligned with `rowIdx`. */
  readonly values: Float64Array;
}

export interface RcmOrdering {
  /** Maps permuted index -> original index (`perm[newIdx] = oldIdx`). */
  readonly perm: Int32Array;
  /** Maps original index -> permuted index (`invPerm[oldIdx] = newIdx`). */
  readonly invPerm: Int32Array;
}

export interface SparseLdlSymbolic {
  readonly size: number;
  /** Elimination tree parent of each column (`-1` for roots). */
  readonly parent: Int32Array;
  /** Column offsets of strictly lower-triangular factor `L`, length `size + 1`. */
  readonly lColPtr: Int32Array;
  /** Total off-diagonal nonzeros in `L`. */
  readonly lNnz: number;
}

export interface SparseLdlNumeric {
  readonly size: number;
  readonly lColPtr: Int32Array;
  readonly lRowIdx: Int32Array;
  readonly lValues: Float64Array;
  readonly diag: Float64Array;
  readonly minPivot: number;
}

/** Pre-factored sparse SPD solver handle (`P A P^T = L D L^T`) for fast repeated solves. */
export interface PreFactoredSparseSpdSolver {
  readonly size: number;
  readonly minPivot: number;
  readonly lNnz: number;
  /** Solve `A x = rhs`. Writes into `out` if supplied (or allocates a new `Float64Array`). */
  solve(rhs: Float64Array, out?: Float64Array): Float64Array | null;
}

/**
 * Triplet accumulator for symmetric matrices, assembling a canonical upper-triangle
 * CSC representation (`i <= k`, duplicate entries summed, diagonals always present).
 */
export class SparseUpperCscBuilder {
  readonly size: number;
  readonly #colMaps: Map<number, number>[];

  constructor(size: number) {
    this.size = size;
    this.#colMaps = new Array<Map<number, number>>(size);
    for (let k = 0; k < size; k++) {
      const col = new Map<number, number>();
      col.set(k, 0);
      this.#colMaps[k] = col;
    }
  }

  /** Add `value` to symmetric entry `(row, col)` (stored in upper triangle `min <= max`). */
  addSymmetric(row: number, col: number, value: number): void {
    if (value === 0) {
      return;
    }
    const r = row <= col ? row : col;
    const c = row <= col ? col : row;
    const colMap = this.#colMaps[c]!;
    colMap.set(r, (colMap.get(r) ?? 0) + value);
  }

  /** Add `value` directly to upper-triangle entry `(row, col)` where `row <= col`. */
  addUpper(row: number, col: number, value: number): void {
    if (value === 0 || row > col) {
      return;
    }
    const colMap = this.#colMaps[col]!;
    colMap.set(row, (colMap.get(row) ?? 0) + value);
  }

  /** Assemble sorted upper-triangle CSC matrix. */
  build(): SparseSymmetricUpperCsc {
    const size = this.size;
    const colPtr = new Int32Array(size + 1);
    for (let k = 0; k < size; k++) {
      colPtr[k + 1] = colPtr[k]! + this.#colMaps[k]!.size;
    }
    const nnz = colPtr[size]!;
    const rowIdx = new Int32Array(nnz);
    const values = new Float64Array(nnz);

    for (let k = 0; k < size; k++) {
      const colMap = this.#colMaps[k]!;
      const rows = Array.from(colMap.keys());
      rows.sort((a, b) => a - b);
      let dst = colPtr[k]!;
      for (const r of rows) {
        rowIdx[dst] = r;
        values[dst] = colMap.get(r)!;
        dst += 1;
      }
    }

    return { size, colPtr, rowIdx, values };
  }
}

/**
 * Compute Reverse Cuthill-McKee (RCM) fill-reducing permutation for an undirected graph
 * encoded in symmetric CSR adjacency `(adjPtr, adjIdx)` without self-loops.
 */
export function computeRcmOrdering(
  size: number,
  adjPtr: Int32Array,
  adjIdx: Int32Array,
): RcmOrdering {
  const perm = new Int32Array(size);
  const invPerm = new Int32Array(size);
  if (size === 0) {
    return { perm, invPerm };
  }

  const degree = new Int32Array(size);
  for (let v = 0; v < size; v++) {
    degree[v] = adjPtr[v + 1]! - adjPtr[v]!;
  }

  const visited = new Uint8Array(size);
  const bfsLevel = new Int32Array(size);
  const bfsQueue = new Int32Array(size);
  const compQueue = new Int32Array(size);
  const neighborBuf = new Int32Array(size);
  let outPos = 0;

  const findPseudoPeripheral = (seed: number): number => {
    let start = seed;
    let bestDepth = -1;

    for (let iter = 0; iter < 5; iter++) {
      bfsLevel.fill(-1);
      let head = 0;
      let tail = 0;
      bfsQueue[tail++] = start;
      bfsLevel[start] = 0;
      let maxDepth = 0;

      while (head < tail) {
        const u = bfsQueue[head++]!;
        const nextDepth = bfsLevel[u]! + 1;
        const end = adjPtr[u + 1]!;
        for (let p = adjPtr[u]!; p < end; p++) {
          const w = adjIdx[p]!;
          if (bfsLevel[w] === -1) {
            bfsLevel[w] = nextDepth;
            if (nextDepth > maxDepth) {
              maxDepth = nextDepth;
            }
            bfsQueue[tail++] = w;
          }
        }
      }

      if (maxDepth <= bestDepth) {
        break;
      }
      bestDepth = maxDepth;

      let candidate = start;
      let minDeg = Number.MAX_SAFE_INTEGER;
      for (let i = tail - 1; i >= 0; i--) {
        const u = bfsQueue[i]!;
        if (bfsLevel[u]! < maxDepth) {
          break;
        }
        const du = degree[u]!;
        if (du < minDeg || (du === minDeg && u < candidate)) {
          minDeg = du;
          candidate = u;
        }
      }
      start = candidate;
    }

    return start;
  };

  while (outPos < size) {
    let seed = -1;
    let minSeedDeg = Number.MAX_SAFE_INTEGER;
    for (let v = 0; v < size; v++) {
      if (visited[v] === 0) {
        const dv = degree[v]!;
        if (dv < minSeedDeg) {
          minSeedDeg = dv;
          seed = v;
        }
      }
    }
    if (seed === -1) {
      break;
    }

    const start = findPseudoPeripheral(seed);
    let head = 0;
    let tail = 0;
    visited[start] = 1;
    compQueue[tail++] = start;

    while (head < tail) {
      const u = compQueue[head++]!;
      let nbCount = 0;
      const end = adjPtr[u + 1]!;
      for (let p = adjPtr[u]!; p < end; p++) {
        const w = adjIdx[p]!;
        if (visited[w] === 0) {
          visited[w] = 1;
          neighborBuf[nbCount++] = w;
        }
      }

      // Insertion sort neighbors by ascending degree (tie-break by vertex index).
      for (let i = 1; i < nbCount; i++) {
        const key = neighborBuf[i]!;
        const keyDeg = degree[key]!;
        let j = i - 1;
        while (j >= 0) {
          const prev = neighborBuf[j]!;
          const prevDeg = degree[prev]!;
          if (prevDeg < keyDeg || (prevDeg === keyDeg && prev < key)) {
            break;
          }
          neighborBuf[j + 1] = prev;
          j -= 1;
        }
        neighborBuf[j + 1] = key;
      }

      for (let i = 0; i < nbCount; i++) {
        compQueue[tail++] = neighborBuf[i]!;
      }
    }

    for (let i = tail - 1; i >= 0; i--) {
      const orig = compQueue[i]!;
      perm[outPos] = orig;
      invPerm[orig] = outPos;
      outPos += 1;
    }
  }

  return { perm, invPerm };
}

/**
 * Permute an upper-triangle CSC symmetric matrix `A` into `P A P^T` (upper-triangle CSC).
 */
export function permuteSymmetricUpperCsc(
  mat: SparseSymmetricUpperCsc,
  ordering: RcmOrdering,
): SparseSymmetricUpperCsc {
  const { size, colPtr, rowIdx, values } = mat;
  const { invPerm } = ordering;

  const newColCounts = new Int32Array(size);
  for (let col = 0; col < size; col++) {
    const pCol = invPerm[col]!;
    const end = colPtr[col + 1]!;
    for (let p = colPtr[col]!; p < end; p++) {
      const pRow = invPerm[rowIdx[p]!]!;
      const hi = pRow > pCol ? pRow : pCol;
      newColCounts[hi] = newColCounts[hi]! + 1;
    }
  }

  const newColPtr = new Int32Array(size + 1);
  for (let k = 0; k < size; k++) {
    newColPtr[k + 1] = newColPtr[k]! + newColCounts[k]!;
  }

  const nnz = newColPtr[size]!;
  const newRowIdx = new Int32Array(nnz);
  const newValues = new Float64Array(nnz);
  const cursor = new Int32Array(newColPtr);

  for (let col = 0; col < size; col++) {
    const pCol = invPerm[col]!;
    const end = colPtr[col + 1]!;
    for (let p = colPtr[col]!; p < end; p++) {
      const pRow = invPerm[rowIdx[p]!]!;
      const lo = pRow < pCol ? pRow : pCol;
      const hi = pRow > pCol ? pRow : pCol;
      const dst = cursor[hi]!;
      cursor[hi] = dst + 1;
      newRowIdx[dst] = lo;
      newValues[dst] = values[p]!;
    }
  }

  for (let k = 0; k < size; k++) {
    const start = newColPtr[k]!;
    const end = newColPtr[k + 1]!;
    for (let i = start + 1; i < end; i++) {
      const rKey = newRowIdx[i]!;
      const vKey = newValues[i]!;
      let j = i - 1;
      while (j >= start && newRowIdx[j]! > rKey) {
        newRowIdx[j + 1] = newRowIdx[j]!;
        newValues[j + 1] = newValues[j]!;
        j -= 1;
      }
      newRowIdx[j + 1] = rKey;
      newValues[j + 1] = vKey;
    }
  }

  return {
    size,
    colPtr: newColPtr,
    rowIdx: newRowIdx,
    values: newValues,
  };
}

/**
 * Exact symbolic factorization for sparse `LDL^T` (Tim Davis's `ldl_symbolic`).
 * Input is an upper-triangle CSC matrix where column `k` holds rows `i <= k`.
 */
export function ldlSymbolic(
  size: number,
  colPtr: Int32Array,
  rowIdx: Int32Array,
): SparseLdlSymbolic {
  const parent = new Int32Array(size);
  const lNz = new Int32Array(size);
  const flag = new Int32Array(size);
  parent.fill(-1);
  flag.fill(-1);

  for (let k = 0; k < size; k++) {
    flag[k] = k;
    const end = colPtr[k + 1]!;
    for (let p = colPtr[k]!; p < end; p++) {
      let i = rowIdx[p]!;
      if (i >= k) {
        continue;
      }
      while (flag[i] !== k) {
        if (parent[i] === -1) {
          parent[i] = k;
        }
        lNz[i] = lNz[i]! + 1;
        flag[i] = k;
        i = parent[i]!;
      }
    }
  }

  const lColPtr = new Int32Array(size + 1);
  for (let k = 0; k < size; k++) {
    lColPtr[k + 1] = lColPtr[k]! + lNz[k]!;
  }

  return {
    size,
    parent,
    lColPtr,
    lNnz: lColPtr[size]!,
  };
}

/**
 * Exact numeric sparse `LDL^T` factorization on an upper-triangle CSC SPD matrix.
 * Returns `null` if any pivot is non-finite or `<= pivotTol`.
 */
export function ldlNumeric(
  mat: SparseSymmetricUpperCsc,
  symbolic: SparseLdlSymbolic,
  pivotTol = 1e-30,
): SparseLdlNumeric | null {
  const { size, colPtr, rowIdx, values } = mat;
  const { parent, lColPtr, lNnz } = symbolic;

  const lRowIdx = new Int32Array(lNnz);
  const lValues = new Float64Array(lNnz);
  const diag = new Float64Array(size);
  const lCount = new Int32Array(size);
  const yWork = new Float64Array(size);
  const pattern = new Int32Array(size);
  const flag = new Int32Array(size);
  flag.fill(-1);

  let minPivot = Number.POSITIVE_INFINITY;

  for (let k = 0; k < size; k++) {
    flag[k] = k;
    let top = size;
    const end = colPtr[k + 1]!;

    for (let p = colPtr[k]!; p < end; p++) {
      const i = rowIdx[p]!;
      if (i > k) {
        continue;
      }
      yWork[i] = yWork[i]! + values[p]!;
      if (i === k) {
        continue;
      }
      let len = 0;
      let j = i;
      while (flag[j] !== k) {
        pattern[len++] = j;
        flag[j] = k;
        j = parent[j]!;
      }
      while (len > 0) {
        pattern[--top] = pattern[--len]!;
      }
    }

    let d = yWork[k]!;
    yWork[k] = 0;

    for (let idx = top; idx < size; idx++) {
      const i = pattern[idx]!;
      const yi = yWork[i]!;
      yWork[i] = 0;

      const lStart = lColPtr[i]!;
      const lEnd = lStart + lCount[i]!;
      for (let p = lStart; p < lEnd; p++) {
        const r = lRowIdx[p]!;
        yWork[r] = yWork[r]! - lValues[p]! * yi;
      }

      const lki = yi / diag[i]!;
      d -= lki * yi;
      lRowIdx[lEnd] = k;
      lValues[lEnd] = lki;
      lCount[i] = lCount[i]! + 1;
    }

    if (!Number.isFinite(d) || d <= pivotTol) {
      return null;
    }
    if (d < minPivot) {
      minPivot = d;
    }
    diag[k] = d;
  }

  return {
    size,
    lColPtr,
    lRowIdx,
    lValues,
    diag,
    minPivot,
  };
}

/** In-place solve `L D L^T x = b`, replacing `x` (initially `b`) with the solution. */
export function ldlSolveInPlace(
  size: number,
  lColPtr: Int32Array,
  lRowIdx: Int32Array,
  lValues: Float64Array,
  diag: Float64Array,
  x: Float64Array,
): void {
  // Forward solve: L y = b
  for (let j = 0; j < size; j++) {
    const yj = x[j]!;
    if (yj === 0) {
      continue;
    }
    const end = lColPtr[j + 1]!;
    for (let p = lColPtr[j]!; p < end; p++) {
      const r = lRowIdx[p]!;
      x[r] = x[r]! - lValues[p]! * yj;
    }
  }

  // Diagonal solve: D z = y
  for (let j = 0; j < size; j++) {
    x[j] = x[j]! / diag[j]!;
  }

  // Backward solve: L^T x = z
  for (let j = size - 1; j >= 0; j--) {
    let xj = x[j]!;
    const end = lColPtr[j + 1]!;
    for (let p = lColPtr[j]!; p < end; p++) {
      xj -= lValues[p]! * x[lRowIdx[p]!]!;
    }
    x[j] = xj;
  }
}

/**
 * Factor a symmetric positive definite sparse matrix once using RCM ordering + `LDL^T`,
 * returning a reusable zero-allocation solver handle for repeated right-hand sides.
 */
export function factorSparseSpd(
  mat: SparseSymmetricUpperCsc,
  pivotTol = 1e-30,
): PreFactoredSparseSpdSolver | null {
  const { size, colPtr, rowIdx } = mat;
  if (size === 0) {
    return {
      size: 0,
      minPivot: Number.POSITIVE_INFINITY,
      lNnz: 0,
      solve: (_rhs, out) => out ?? new Float64Array(0),
    };
  }

  // Build undirected adjacency graph (excluding diagonal) for RCM ordering.
  const deg = new Int32Array(size);
  for (let k = 0; k < size; k++) {
    const end = colPtr[k + 1]!;
    for (let p = colPtr[k]!; p < end; p++) {
      const i = rowIdx[p]!;
      if (i < k) {
        deg[i] = deg[i]! + 1;
        deg[k] = deg[k]! + 1;
      }
    }
  }

  const adjPtr = new Int32Array(size + 1);
  for (let k = 0; k < size; k++) {
    adjPtr[k + 1] = adjPtr[k]! + deg[k]!;
  }
  const adjIdx = new Int32Array(adjPtr[size]!);
  const cursor = new Int32Array(adjPtr);
  for (let k = 0; k < size; k++) {
    const end = colPtr[k + 1]!;
    for (let p = colPtr[k]!; p < end; p++) {
      const i = rowIdx[p]!;
      if (i < k) {
        adjIdx[cursor[i]!] = k;
        cursor[i] = cursor[i]! + 1;
        adjIdx[cursor[k]!] = i;
        cursor[k] = cursor[k]! + 1;
      }
    }
  }

  const ordering = computeRcmOrdering(size, adjPtr, adjIdx);
  const permuted = permuteSymmetricUpperCsc(mat, ordering);
  const symbolic = ldlSymbolic(size, permuted.colPtr, permuted.rowIdx);
  const factor = ldlNumeric(permuted, symbolic, pivotTol);
  if (factor === null) {
    return null;
  }

  const perm = ordering.perm;
  const xPerm = new Float64Array(size);

  return {
    size,
    minPivot: factor.minPivot,
    lNnz: symbolic.lNnz,
    solve(rhs: Float64Array, out?: Float64Array): Float64Array | null {
      for (let k = 0; k < size; k++) {
        xPerm[k] = rhs[perm[k]!]!;
      }
      ldlSolveInPlace(
        size,
        factor.lColPtr,
        factor.lRowIdx,
        factor.lValues,
        factor.diag,
        xPerm,
      );
      const target = out ?? new Float64Array(size);
      for (let k = 0; k < size; k++) {
        const val = xPerm[k]!;
        if (!Number.isFinite(val)) {
          return null;
        }
        target[perm[k]!] = val;
      }
      return target;
    },
  };
}

/**
 * One-shot sparse SPD linear solver `A x = b` using RCM fill-reducing ordering + sparse `LDL^T`.
 * Returns `null` if `A` is singular, indefinite, or yields non-finite values.
 */
export function solveSparseSpd(
  mat: SparseSymmetricUpperCsc,
  rhs: Float64Array,
  pivotTol = 1e-30,
): Float64Array | null {
  const factored = factorSparseSpd(mat, pivotTol);
  if (factored === null) {
    return null;
  }
  return factored.solve(rhs);
}
