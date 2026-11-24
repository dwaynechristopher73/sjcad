/**
 * Zero-dependency IEEE-754 TypedArray sparse linear algebra for the headless 2D sketch solver:
 * - Compressed Sparse Row (CSR) matrices and sparse matrix-vector products
 * - Reverse Cuthill-McKee (RCM) fill-reducing ordering with George-Liu pseudo-peripheral starts
 * - Exact symbolic and numeric sparse LDL^T factorization (Tim Davis's LDL) on upper-triangle CSC
 * - Reusable zero-allocation SparseGramSolver for repeated M M^T (+ diagonal shift) solves
 */

export interface SparseCsrMatrix {
  readonly rows: number;
  readonly cols: number;
  /** Row offsets, length `rows + 1`. Row `r` occupies `[rowPtr[r], rowPtr[r + 1])`. */
  readonly rowPtr: Int32Array;
  /** Column indices within each row, sorted strictly ascending. */
  readonly colIdx: Int32Array;
  /** Numerical entries aligned with `colIdx`. */
  readonly values: Float64Array;
}

export interface SparseSymmetricUpperCsc {
  readonly size: number;
  /** Column offsets, length `size + 1`. Column `k` stores rows `i <= k` sorted ascending, with diagonal `(k, k)` last. */
  readonly colPtr: Int32Array;
  /** Row indices `<= k` within column `k`, sorted strictly ascending. */
  readonly rowIdx: Int32Array;
  /** Numerical entries aligned with `rowIdx`. */
  readonly values: Float64Array;
}

export interface SparseCsrTransposePattern {
  readonly rows: number;
  readonly cols: number;
  readonly rowPtr: Int32Array;
  readonly colIdx: Int32Array;
  /** Index in the source matrix's `values` array corresponding to each transposed entry. */
  readonly srcIdx: Int32Array;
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

/** Compute `out = mat * x` for CSR matrix `mat` (`rows x cols`). */
export function csrVecMul(mat: SparseCsrMatrix, x: Float64Array, out: Float64Array): void {
  const { rows, rowPtr, colIdx, values } = mat;
  for (let r = 0; r < rows; r++) {
    let sum = 0;
    const end = rowPtr[r + 1]!;
    for (let p = rowPtr[r]!; p < end; p++) {
      sum += values[p]! * x[colIdx[p]!]!;
    }
    out[r] = sum;
  }
}

/** Compute `out = mat^T * y` for CSR matrix `mat` (`rows x cols`). */
export function csrTransVecMul(mat: SparseCsrMatrix, y: Float64Array, out: Float64Array): void {
  const { rows, rowPtr, colIdx, values } = mat;
  out.fill(0);
  for (let r = 0; r < rows; r++) {
    const yr = y[r]!;
    if (yr === 0) {
      continue;
    }
    const end = rowPtr[r + 1]!;
    for (let p = rowPtr[r]!; p < end; p++) {
      const c = colIdx[p]!;
      out[c] = out[c]! + values[p]! * yr;
    }
  }
}

/**
 * Compute the transpose sparsity pattern of a CSR matrix (`rows x cols` -> `cols x rows`),
 * preserving strictly ascending column indices in each transposed row and recording `srcIdx`.
 */
export function transposeSparseCsrPattern(
  rows: number,
  cols: number,
  rowPtr: Int32Array,
  colIdx: Int32Array,
): SparseCsrTransposePattern {
  const nnz = rowPtr[rows]!;
  const outRowPtr = new Int32Array(cols + 1);

  for (let p = 0; p < nnz; p++) {
    const c = colIdx[p]!;
    outRowPtr[c + 1] = outRowPtr[c + 1]! + 1;
  }
  for (let c = 0; c < cols; c++) {
    outRowPtr[c + 1] = outRowPtr[c + 1]! + outRowPtr[c]!;
  }

  const cursor = new Int32Array(outRowPtr);
  const outColIdx = new Int32Array(nnz);
  const srcIdx = new Int32Array(nnz);

  for (let r = 0; r < rows; r++) {
    const end = rowPtr[r + 1]!;
    for (let p = rowPtr[r]!; p < end; p++) {
      const c = colIdx[p]!;
      const dst = cursor[c]!;
      cursor[c] = dst + 1;
      outColIdx[dst] = r;
      srcIdx[dst] = p;
    }
  }

  return {
    rows: cols,
    cols: rows,
    rowPtr: outRowPtr,
    colIdx: outColIdx,
    srcIdx,
  };
}

/** Transpose a numerical CSR matrix `M` into CSR matrix `M^T`. */
export function transposeSparseCsr(mat: SparseCsrMatrix): SparseCsrMatrix {
  const pat = transposeSparseCsrPattern(mat.rows, mat.cols, mat.rowPtr, mat.colIdx);
  const nnz = pat.srcIdx.length;
  const values = new Float64Array(nnz);
  for (let p = 0; p < nnz; p++) {
    values[p] = mat.values[pat.srcIdx[p]!]!;
  }
  return {
    rows: pat.rows,
    cols: pat.cols,
    rowPtr: pat.rowPtr,
    colIdx: pat.colIdx,
    values,
  };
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

  // George-Liu pseudo-peripheral start finder within one connected component.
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
    // Pick unvisited vertex with smallest degree as component seed.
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

      // Insertion sort unvisited neighbors by ascending degree (tie-break by vertex index).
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

    // Reverse Cuthill-McKee ordering for this connected component.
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
 * Exact symbolic factorization for sparse LDL^T (Tim Davis's `ldl_symbolic`).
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
 * Core numeric LDL^T kernel writing into caller-supplied workspace buffers (zero allocations).
 * Returns `minPivot` if all pivots are finite and strictly greater than `pivotTol`, or `NaN` on failure.
 */
function runLdlNumericInto(
  size: number,
  colPtr: Int32Array,
  rowIdx: Int32Array,
  values: Float64Array,
  parent: Int32Array,
  lColPtr: Int32Array,
  pivotTol: number,
  lRowIdx: Int32Array,
  lValues: Float64Array,
  diag: Float64Array,
  lCount: Int32Array,
  yWork: Float64Array,
  pattern: Int32Array,
  flag: Int32Array,
): number {
  lCount.fill(0);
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
      return Number.NaN;
    }
    if (d < minPivot) {
      minPivot = d;
    }
    diag[k] = d;
  }

  return size === 0 ? Number.POSITIVE_INFINITY : minPivot;
}

/**
 * Exact numeric sparse LDL^T factorization on an upper-triangle CSC SPD matrix.
 * Returns `null` if any pivot is non-finite or `<= pivotTol`.
 */
export function ldlNumeric(
  mat: SparseSymmetricUpperCsc,
  symbolic: SparseLdlSymbolic,
  pivotTol = 1e-30,
): SparseLdlNumeric | null {
  const { size } = mat;
  const lRowIdx = new Int32Array(symbolic.lNnz);
  const lValues = new Float64Array(symbolic.lNnz);
  const diag = new Float64Array(size);
  const lCount = new Int32Array(size);
  const yWork = new Float64Array(size);
  const pattern = new Int32Array(size);
  const flag = new Int32Array(size);

  const minPivot = runLdlNumericInto(
    size,
    mat.colPtr,
    mat.rowIdx,
    mat.values,
    symbolic.parent,
    symbolic.lColPtr,
    pivotTol,
    lRowIdx,
    lValues,
    diag,
    lCount,
    yWork,
    pattern,
    flag,
  );

  if (!Number.isFinite(minPivot) && size > 0) {
    return null;
  }

  return {
    size,
    lColPtr: symbolic.lColPtr,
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
 * Permute an upper-triangle CSC symmetric matrix `A` into `P A P^T` (upper-triangle CSC)
 * using ordering `(perm, invPerm)`.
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

  // Insertion sort each column by ascending row index.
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
 * One-shot sparse SPD linear solver `A x = b` using RCM fill-reducing ordering + sparse LDL^T.
 * Returns `null` if `A` is singular, indefinite, or contains non-finite pivots.
 */
export function solveSparseSpd(
  mat: SparseSymmetricUpperCsc,
  rhs: Float64Array,
  pivotTol = 1e-30,
): Float64Array | null {
  const { size, colPtr, rowIdx } = mat;
  if (size === 0) {
    return new Float64Array(0);
  }

  // Build symmetric undirected adjacency graph (excluding diagonal self-loops) for RCM.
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

  const xPerm = new Float64Array(size);
  for (let k = 0; k < size; k++) {
    xPerm[k] = rhs[ordering.perm[k]!]!;
  }
  ldlSolveInPlace(
    size,
    factor.lColPtr,
    factor.lRowIdx,
    factor.lValues,
    factor.diag,
    xPerm,
  );

  const x = new Float64Array(size);
  for (let k = 0; k < size; k++) {
    const val = xPerm[k]!;
    if (!Number.isFinite(val)) {
      return null;
    }
    x[ordering.perm[k]!] = val;
  }
  return x;
}

export interface SparseGramSymbolic {
  readonly size: number;
  readonly innerDim: number;
  readonly mRowPtr: Int32Array;
  readonly mColIdx: Int32Array;
  readonly perm: Int32Array;
  readonly invPerm: Int32Array;
  readonly tRowPtr: Int32Array;
  readonly tColIdx: Int32Array;
  readonly tSrcIdx: Int32Array;
  readonly gramColPtr: Int32Array;
  readonly gramRowIdx: Int32Array;
  readonly symbolic: SparseLdlSymbolic;
}

/**
 * Precompute the fixed symbolic structure for `G = P (M M^T) P^T`:
 * transpose pattern of `M`, RCM fill-reducing ordering, upper-triangle Gram CSC pattern,
 * and exact LDL^T elimination tree. Immutable and reusable across repeated solves with
 * identical sparsity patterns.
 */
export function analyzeSparseGramPattern(
  rows: number,
  cols: number,
  mRowPtr: Int32Array,
  mColIdx: Int32Array,
): SparseGramSymbolic {
  // 1. Transpose sparsity pattern of M -> maps each inner column `c` to rows touching `c`.
  const trans = transposeSparseCsrPattern(rows, cols, mRowPtr, mColIdx);
  const tRowPtr = trans.rowPtr;
  const tColIdx = trans.colIdx;
  const tSrcIdx = trans.srcIdx;

  // 2. Build symmetric off-diagonal adjacency graph of M M^T (`rows x rows`) for RCM.
  const mark = new Int32Array(rows);
  mark.fill(-1);
  const adjPtr = new Int32Array(rows + 1);

  for (let r1 = 0; r1 < rows; r1++) {
    mark[r1] = r1;
    let deg = 0;
    const rEnd = mRowPtr[r1 + 1]!;
    for (let p = mRowPtr[r1]!; p < rEnd; p++) {
      const c = mColIdx[p]!;
      const cEnd = tRowPtr[c + 1]!;
      for (let q = tRowPtr[c]!; q < cEnd; q++) {
        const r2 = tColIdx[q]!;
        if (mark[r2] !== r1) {
          mark[r2] = r1;
          deg += 1;
        }
      }
    }
    adjPtr[r1 + 1] = adjPtr[r1]! + deg;
  }

  const adjIdx = new Int32Array(adjPtr[rows]!);
  mark.fill(-1);
  for (let r1 = 0; r1 < rows; r1++) {
    mark[r1] = r1;
    let cursor = adjPtr[r1]!;
    const rEnd = mRowPtr[r1 + 1]!;
    for (let p = mRowPtr[r1]!; p < rEnd; p++) {
      const c = mColIdx[p]!;
      const cEnd = tRowPtr[c + 1]!;
      for (let q = tRowPtr[c]!; q < cEnd; q++) {
        const r2 = tColIdx[q]!;
        if (mark[r2] !== r1) {
          mark[r2] = r1;
          adjIdx[cursor++] = r2;
        }
      }
    }
  }

  // 3. Compute RCM permutation.
  const ordering = computeRcmOrdering(rows, adjPtr, adjIdx);
  const { perm, invPerm } = ordering;

  // 4. Build upper-triangle CSC sparsity pattern of P (M M^T) P^T (with diagonal always present last).
  const gramColPtr = new Int32Array(rows + 1);
  for (let k = 0; k < rows; k++) {
    const origR = perm[k]!;
    let count = 1; // diagonal (k, k)
    const aEnd = adjPtr[origR + 1]!;
    for (let p = adjPtr[origR]!; p < aEnd; p++) {
      if (invPerm[adjIdx[p]!]! < k) {
        count += 1;
      }
    }
    gramColPtr[k + 1] = gramColPtr[k]! + count;
  }

  const gramRowIdx = new Int32Array(gramColPtr[rows]!);
  for (let k = 0; k < rows; k++) {
    const origR = perm[k]!;
    const start = gramColPtr[k]!;
    let cursor = start;
    const aEnd = adjPtr[origR + 1]!;
    for (let p = adjPtr[origR]!; p < aEnd; p++) {
      const pi = invPerm[adjIdx[p]!]!;
      if (pi < k) {
        gramRowIdx[cursor++] = pi;
      }
    }
    // Insertion sort off-diagonal rows ascending within column k.
    for (let i = start + 1; i < cursor; i++) {
      const key = gramRowIdx[i]!;
      let j = i - 1;
      while (j >= start && gramRowIdx[j]! > key) {
        gramRowIdx[j + 1] = gramRowIdx[j]!;
        j -= 1;
      }
      gramRowIdx[j + 1] = key;
    }
    gramRowIdx[cursor] = k;
  }

  // 5. Symbolic LDL^T factorization once for the fixed sparsity pattern.
  const symbolic = ldlSymbolic(rows, gramColPtr, gramRowIdx);

  return {
    size: rows,
    innerDim: cols,
    mRowPtr,
    mColIdx,
    perm,
    invPerm,
    tRowPtr,
    tColIdx,
    tSrcIdx,
    gramColPtr,
    gramRowIdx,
    symbolic,
  };
}

/**
 * Reusable zero-allocation sparse normal-equation solver for `G = (W M) (W M)^T + diagShift`
 * where `M` has a fixed CSR sparsity pattern (`rows x cols`).
 *
 * Precomputes the transpose pattern, RCM ordering, upper-triangle Gram sparsity pattern,
 * and symbolic LDL^T elimination tree ONCE per component (or reuses a cached `SparseGramSymbolic`),
 * then supports repeated microsecond numerical assemblies, diagonal-shifted refactorizations, and solves.
 */
export class SparseGramSolver {
  readonly size: number;
  readonly innerDim: number;
  readonly perm: Int32Array;
  readonly invPerm: Int32Array;
  readonly #mRowPtr: Int32Array;
  readonly #mColIdx: Int32Array;
  readonly #tRowPtr: Int32Array;
  readonly #tColIdx: Int32Array;
  readonly #tSrcIdx: Int32Array;
  readonly #gramColPtr: Int32Array;
  readonly #gramRowIdx: Int32Array;
  readonly #gramValues: Float64Array;
  readonly #baseDiag: Float64Array;
  readonly #symbolic: SparseLdlSymbolic;
  readonly #lRowIdx: Int32Array;
  readonly #lValues: Float64Array;
  readonly #diag: Float64Array;
  readonly #lCount: Int32Array;
  readonly #yWork: Float64Array;
  readonly #pattern: Int32Array;
  readonly #flag: Int32Array;
  readonly #colAccum: Float64Array;
  readonly #permVec: Float64Array;
  #lastMinPivot = Number.NaN;

  constructor(
    rowsOrSymbolic: number | SparseGramSymbolic,
    cols?: number,
    mRowPtr?: Int32Array,
    mColIdx?: Int32Array,
  ) {
    const sym =
      typeof rowsOrSymbolic === 'number'
        ? analyzeSparseGramPattern(rowsOrSymbolic, cols!, mRowPtr!, mColIdx!)
        : rowsOrSymbolic;

    const rows = sym.size;
    this.size = rows;
    this.innerDim = sym.innerDim;
    this.perm = sym.perm;
    this.invPerm = sym.invPerm;
    this.#mRowPtr = sym.mRowPtr;
    this.#mColIdx = sym.mColIdx;
    this.#tRowPtr = sym.tRowPtr;
    this.#tColIdx = sym.tColIdx;
    this.#tSrcIdx = sym.tSrcIdx;
    this.#gramColPtr = sym.gramColPtr;
    this.#gramRowIdx = sym.gramRowIdx;
    this.#gramValues = new Float64Array(sym.gramRowIdx.length);
    this.#baseDiag = new Float64Array(rows);
    this.#symbolic = sym.symbolic;
    this.#lRowIdx = new Int32Array(sym.symbolic.lNnz);
    this.#lValues = new Float64Array(sym.symbolic.lNnz);
    this.#diag = new Float64Array(rows);
    this.#lCount = new Int32Array(rows);
    this.#yWork = new Float64Array(rows);
    this.#pattern = new Int32Array(rows);
    this.#flag = new Int32Array(rows);
    this.#colAccum = new Float64Array(rows);
    this.#permVec = new Float64Array(rows);
  }

  get lastMinPivot(): number {
    return this.#lastMinPivot;
  }

  /**
   * Assemble numerical entries of `P (W M M^T W) P^T` into the preallocated upper-triangle CSC buffer.
   * Returns the maximum diagonal entry (useful for relative damping / pivot thresholds).
   */
  assemble(mValues: Float64Array, rowWeights?: Float64Array | null): number {
    const n = this.size;
    const perm = this.perm;
    const invPerm = this.invPerm;
    const mRowPtr = this.#mRowPtr;
    const mColIdx = this.#mColIdx;
    const tRowPtr = this.#tRowPtr;
    const tColIdx = this.#tColIdx;
    const tSrcIdx = this.#tSrcIdx;
    const gramColPtr = this.#gramColPtr;
    const gramRowIdx = this.#gramRowIdx;
    const gramValues = this.#gramValues;
    const baseDiag = this.#baseDiag;
    const accum = this.#colAccum;

    let maxDiag = 0;

    for (let k = 0; k < n; k++) {
      const rk = perm[k]!;
      const wk = rowWeights != null ? rowWeights[rk]! : 1;
      const rEnd = mRowPtr[rk + 1]!;

      if (wk !== 0) {
        for (let p = mRowPtr[rk]!; p < rEnd; p++) {
          const vk = mValues[p]! * wk;
          if (vk === 0) {
            continue;
          }
          const c = mColIdx[p]!;
          const cEnd = tRowPtr[c + 1]!;
          for (let q = tRowPtr[c]!; q < cEnd; q++) {
            const ri = tColIdx[q]!;
            const i = invPerm[ri]!;
            if (i <= k) {
              const wi = rowWeights != null ? rowWeights[ri]! : 1;
              accum[i] = accum[i]! + vk * mValues[tSrcIdx[q]!]! * wi;
            }
          }
        }
      }

      const gStart = gramColPtr[k]!;
      const gEnd = gramColPtr[k + 1]!;
      for (let p = gStart; p < gEnd; p++) {
        const r = gramRowIdx[p]!;
        gramValues[p] = accum[r]!;
        accum[r] = 0;
      }

      const diagVal = gramValues[gEnd - 1]!;
      baseDiag[k] = diagVal;
      if (diagVal > maxDiag) {
        maxDiag = diagVal;
      }
    }

    return maxDiag;
  }

  /**
   * Read the unshifted original-order diagonal entry `G[origRow, origRow]` from the last `assemble()`.
   */
  getDiagonal(origRow: number): number {
    return this.#baseDiag[this.invPerm[origRow]!]!;
  }

  /**
   * Factor the currently assembled Gram matrix plus an optional diagonal shift:
   * - `diagShift === null` or `0`: unshifted exact factorization
   * - `typeof diagShift === 'number'`: uniform shift `G + diagShift * I`
   * - `diagShift instanceof Float64Array`: per-original-row shift `G + diag(diagShift)`
   */
  factor(diagShift: number | Float64Array | null, pivotTol: number): boolean {
    const n = this.size;
    const gramColPtr = this.#gramColPtr;
    const gramValues = this.#gramValues;
    const baseDiag = this.#baseDiag;

    if (diagShift === null || diagShift === 0) {
      for (let k = 0; k < n; k++) {
        gramValues[gramColPtr[k + 1]! - 1] = baseDiag[k]!;
      }
    } else if (typeof diagShift === 'number') {
      for (let k = 0; k < n; k++) {
        gramValues[gramColPtr[k + 1]! - 1] = baseDiag[k]! + diagShift;
      }
    } else {
      const perm = this.perm;
      for (let k = 0; k < n; k++) {
        gramValues[gramColPtr[k + 1]! - 1] = baseDiag[k]! + diagShift[perm[k]!]!;
      }
    }

    const minPivot = runLdlNumericInto(
      n,
      gramColPtr,
      this.#gramRowIdx,
      gramValues,
      this.#symbolic.parent,
      this.#symbolic.lColPtr,
      pivotTol,
      this.#lRowIdx,
      this.#lValues,
      this.#diag,
      this.#lCount,
      this.#yWork,
      this.#pattern,
      this.#flag,
    );

    this.#lastMinPivot = minPivot;
    return n === 0 || Number.isFinite(minPivot);
  }

  /**
   * Solve the last factored system `(G + shift) x = rhs` into `out` (returns `false` on non-finite output).
   */
  solveInto(rhs: Float64Array, out: Float64Array): boolean {
    const n = this.size;
    const perm = this.perm;
    const xPerm = this.#permVec;

    for (let k = 0; k < n; k++) {
      xPerm[k] = rhs[perm[k]!]!;
    }

    ldlSolveInPlace(n, this.#symbolic.lColPtr, this.#lRowIdx, this.#lValues, this.#diag, xPerm);

    for (let k = 0; k < n; k++) {
      const val = xPerm[k]!;
      if (!Number.isFinite(val)) {
        return false;
      }
      out[perm[k]!] = val;
    }
    return true;
  }
}
