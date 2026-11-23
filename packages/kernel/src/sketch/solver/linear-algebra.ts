/**
 * Zero-dependency IEEE-754 Float64Array dense linear algebra for the headless 2D sketch solver:
 * - One-Sided Jacobi SVD (thin or full orthonormal U/V bases)
 * - Column-Pivoted Householder QR with optional pinned leading columns
 * - Symmetric Positive Definite (SPD) Cholesky solver for Levenberg-Marquardt damping
 *
 * All matrices are stored in row-major order: entry (r, c) is at index `r * cols + c`.
 */

export interface SvdOptions {
  /** Compute full m x m orthonormal U (needed for left-nullspace conflict isolation). */
  readonly fullU?: boolean | undefined;
  /** Compute full n x n orthonormal V (needed for right-nullspace DOF & drag projection). */
  readonly fullV?: boolean | undefined;
  /** Maximum cyclic Jacobi sweeps (default 40). */
  readonly maxSweeps?: number | undefined;
}

export interface SvdResult {
  /** Row-major U matrix: shape `rows x uCols` (uCols = fullU ? rows : min(rows, cols)). */
  readonly u: Float64Array;
  readonly uCols: number;
  /** Singular values in descending order, length `min(rows, cols)`. */
  readonly s: Float64Array;
  /** Row-major V matrix: shape `cols x vCols` (vCols = fullV ? cols : min(rows, cols)). */
  readonly v: Float64Array;
  readonly vCols: number;
  readonly rows: number;
  readonly cols: number;
}

export interface ColumnPivotedQrResult {
  /** Upper-trapezoidal R factor (row-major `rows x cols`). */
  readonly r: Float64Array;
  /** Column permutation array of length `cols` such that A * P = Q * R. */
  readonly pivot: Int32Array;
  /** Absolute values |R[k, k]| for k = 0 .. min(rows, cols) - 1. */
  readonly diagAbs: Float64Array;
  readonly rows: number;
  readonly cols: number;
}

function createIdentityMatrix(size: number): Float64Array {
  const mat = new Float64Array(size * size);
  for (let i = 0; i < size; i++) {
    mat[i * size + i] = 1;
  }
  return mat;
}

/**
 * Complete columns `[filledCols .. dim - 1]` of a row-major `dim x targetCols` matrix
 * to an orthonormal set using two-pass Modified Gram-Schmidt against canonical basis vectors.
 */
function completeOrthonormalColumns(
  mat: Float64Array,
  dim: number,
  targetCols: number,
  filledCols: number,
): void {
  if (filledCols >= targetCols) {
    return;
  }

  const rowNormSq = new Float64Array(dim);
  for (let i = 0; i < dim; i++) {
    let sum = 0;
    const rowOffset = i * targetCols;
    for (let j = 0; j < filledCols; j++) {
      const val = mat[rowOffset + j]!;
      sum += val * val;
    }
    rowNormSq[i] = sum;
  }

  const col = new Float64Array(dim);
  for (let c = filledCols; c < targetCols; c++) {
    // Pick the standard basis vector e_best with smallest projection onto existing columns.
    let bestRow = 0;
    let minNormSq = rowNormSq[0]!;
    for (let i = 1; i < dim; i++) {
      const rn = rowNormSq[i]!;
      if (rn < minNormSq) {
        minNormSq = rn;
        bestRow = i;
      }
    }

    col.fill(0);
    col[bestRow] = 1;

    // Two-pass Modified Gram-Schmidt for full IEEE-754 double orthogonality.
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < c; j++) {
        let dot = 0;
        for (let i = 0; i < dim; i++) {
          dot += mat[i * targetCols + j]! * col[i]!;
        }
        for (let i = 0; i < dim; i++) {
          col[i] = col[i]! - dot * mat[i * targetCols + j]!;
        }
      }
    }

    let normSq = 0;
    for (let i = 0; i < dim; i++) {
      const v = col[i]!;
      normSq += v * v;
    }
    const norm = Math.sqrt(normSq);
    if (norm > 1e-15) {
      const invNorm = 1 / norm;
      for (let i = 0; i < dim; i++) {
        const val = col[i]! * invNorm;
        mat[i * targetCols + c] = val;
        rowNormSq[i] = rowNormSq[i]! + val * val;
      }
    } else {
      // Fallback exhaustive scan over basis vectors if numerical tie occurred.
      let placed = false;
      for (let candidate = 0; candidate < dim; candidate++) {
        col.fill(0);
        col[candidate] = 1;
        for (let pass = 0; pass < 2; pass++) {
          for (let j = 0; j < c; j++) {
            let dot = 0;
            for (let i = 0; i < dim; i++) {
              dot += mat[i * targetCols + j]! * col[i]!;
            }
            for (let i = 0; i < dim; i++) {
              col[i] = col[i]! - dot * mat[i * targetCols + j]!;
            }
          }
        }
        let cNormSq = 0;
        for (let i = 0; i < dim; i++) {
          const v = col[i]!;
          cNormSq += v * v;
        }
        const cNorm = Math.sqrt(cNormSq);
        if (cNorm > 1e-15) {
          const invNorm = 1 / cNorm;
          for (let i = 0; i < dim; i++) {
            const val = col[i]! * invNorm;
            mat[i * targetCols + c] = val;
            rowNormSq[i] = rowNormSq[i]! + val * val;
          }
          placed = true;
          break;
        }
      }
      if (!placed) {
        mat[c * targetCols + c] = 1;
      }
    }
  }
}

/**
 * Core One-Sided Jacobi SVD on a tall-or-square matrix `A` (`rows >= cols`).
 * Computes `A = U * diag(S) * V^T` where `V` is always `cols x cols` orthonormal
 * and `U` is `rows x (fullU ? rows : cols)`.
 */
function computeTallJacobiSvd(
  matrix: Float64Array,
  rows: number,
  cols: number,
  fullU: boolean,
  maxSweeps: number,
): { u: Float64Array; uCols: number; s: Float64Array; v: Float64Array } {
  const uCols = fullU ? rows : cols;
  const s = new Float64Array(cols);

  let maxAbs = 0;
  for (let i = 0; i < rows * cols; i++) {
    const a = Math.abs(matrix[i]!);
    if (a > maxAbs) {
      maxAbs = a;
    }
  }

  if (maxAbs === 0) {
    const u = new Float64Array(rows * uCols);
    for (let i = 0; i < uCols; i++) {
      u[i * uCols + i] = 1;
    }
    return {
      u,
      uCols,
      s,
      v: createIdentityMatrix(cols),
    };
  }

  const invScale = 1 / maxAbs;
  // Store W in column-major order for fast strided-free Jacobi column rotations!
  const wColMajor = new Float64Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const rowOff = r * cols;
    for (let c = 0; c < cols; c++) {
      wColMajor[c * rows + r] = matrix[rowOff + c]! * invScale;
    }
  }

  // Store V in column-major order as well during rotations.
  const vColMajor = new Float64Array(cols * cols);
  for (let c = 0; c < cols; c++) {
    vColMajor[c * cols + c] = 1;
  }

  const orthoTol = 1e-15;
  for (let sweep = 0; sweep < maxSweeps; sweep++) {
    let converged = true;

    for (let p = 0; p < cols - 1; p++) {
      const pWOff = p * rows;
      const pVOff = p * cols;

      for (let q = p + 1; q < cols; q++) {
        const qWOff = q * rows;
        const qVOff = q * cols;

        let app = 0;
        let aqq = 0;
        let apq = 0;
        for (let r = 0; r < rows; r++) {
          const wp = wColMajor[pWOff + r]!;
          const wq = wColMajor[qWOff + r]!;
          app += wp * wp;
          aqq += wq * wq;
          apq += wp * wq;
        }

        const scaleDiag = Math.sqrt(app * aqq);
        if (scaleDiag === 0 || Math.abs(apq) <= orthoTol * scaleDiag) {
          continue;
        }

        converged = false;
        const tau = (aqq - app) / (2 * apq);
        const t =
          tau >= 0
            ? 1 / (tau + Math.hypot(1, tau))
            : -1 / (-tau + Math.hypot(1, tau));
        const cs = 1 / Math.hypot(1, t);
        const sn = t * cs;

        for (let r = 0; r < rows; r++) {
          const wp = wColMajor[pWOff + r]!;
          const wq = wColMajor[qWOff + r]!;
          wColMajor[pWOff + r] = cs * wp - sn * wq;
          wColMajor[qWOff + r] = sn * wp + cs * wq;
        }

        for (let r = 0; r < cols; r++) {
          const vp = vColMajor[pVOff + r]!;
          const vq = vColMajor[qVOff + r]!;
          vColMajor[pVOff + r] = cs * vp - sn * vq;
          vColMajor[qVOff + r] = sn * vp + cs * vq;
        }
      }
    }

    if (converged) {
      break;
    }
  }

  // Compute unscaled column norms and sort descending.
  const rawNorms = new Float64Array(cols);
  const order = new Int32Array(cols);
  for (let c = 0; c < cols; c++) {
    const off = c * rows;
    let sumSq = 0;
    for (let r = 0; r < rows; r++) {
      const val = wColMajor[off + r]!;
      sumSq += val * val;
    }
    rawNorms[c] = Math.sqrt(sumSq);
    order[c] = c;
  }

  order.sort((a, b) => rawNorms[b]! - rawNorms[a]!);

  const u = new Float64Array(rows * uCols);
  const v = new Float64Array(cols * cols);

  const sigma0 = rawNorms[order[0]!]!;
  const zeroThresh = 1e-15 * Math.max(sigma0, 1);
  let validUCols = 0;

  for (let j = 0; j < cols; j++) {
    const srcCol = order[j]!;
    const norm = rawNorms[srcCol]!;
    s[j] = norm * maxAbs;

    const vSrcOff = srcCol * cols;
    for (let r = 0; r < cols; r++) {
      v[r * cols + j] = vColMajor[vSrcOff + r]!;
    }

    if (norm > zeroThresh) {
      const invNorm = 1 / norm;
      const wSrcOff = srcCol * rows;
      for (let r = 0; r < rows; r++) {
        u[r * uCols + validUCols] = wColMajor[wSrcOff + r]! * invNorm;
      }
      validUCols += 1;
    }
  }

  // Complete any zero-singular-value U columns and (when fullU) columns cols..rows-1.
  completeOrthonormalColumns(u, rows, uCols, validUCols);

  return { u, uCols, s, v };
}

/**
 * Compute SVD `A = U * diag(S) * V^T` via One-Sided Jacobi rotations.
 * Handles arbitrary `rows x cols` shapes (under-, square-, and over-constrained).
 */
export function computeSvd(
  matrix: Float64Array,
  rows: number,
  cols: number,
  options?: SvdOptions,
): SvdResult {
  const fullU = options?.fullU ?? false;
  const fullV = options?.fullV ?? false;
  const maxSweeps = options?.maxSweeps ?? 40;

  if (rows === 0 || cols === 0) {
    const uCols = fullU ? rows : 0;
    const vCols = fullV ? cols : 0;
    return {
      u: fullU ? createIdentityMatrix(rows) : new Float64Array(0),
      uCols,
      s: new Float64Array(0),
      v: fullV ? createIdentityMatrix(cols) : new Float64Array(0),
      vCols,
      rows,
      cols,
    };
  }

  if (rows >= cols) {
    const res = computeTallJacobiSvd(matrix, rows, cols, fullU, maxSweeps);
    return {
      u: res.u,
      uCols: res.uCols,
      s: res.s,
      v: res.v,
      vCols: cols,
      rows,
      cols,
    };
  }

  // Wide matrix (rows < cols): transpose A -> A^T (cols x rows), compute tall SVD, then swap U and V.
  const transposed = new Float64Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const rOff = r * cols;
    for (let c = 0; c < cols; c++) {
      transposed[c * rows + r] = matrix[rOff + c]!;
    }
  }

  const res = computeTallJacobiSvd(transposed, cols, rows, fullV, maxSweeps);
  return {
    u: res.v,
    uCols: rows,
    s: res.s,
    v: res.u,
    vCols: res.uCols,
    rows,
    cols,
  };
}

/**
 * Column-Pivoted Householder QR factorization of `A` (`rows x cols`),
 * optionally pinning the leading `pinnedLeadingCols` columns ahead of unpinned columns.
 * Uses tie-preserving pivot selection so equally well-conditioned later columns
 * remain in trailing positions when identifying redundant constraints on J^T.
 */
export function computeColumnPivotedQr(
  matrix: Float64Array,
  rows: number,
  cols: number,
  pinnedLeadingCols = 0,
): ColumnPivotedQrResult {
  const r = new Float64Array(matrix);
  const pivot = new Int32Array(cols);
  for (let j = 0; j < cols; j++) {
    pivot[j] = j;
  }

  const pinned = Math.max(0, Math.min(pinnedLeadingCols, cols));
  const minDim = Math.min(rows, cols);
  const diagAbs = new Float64Array(minDim);
  const colNormSq = new Float64Array(cols);

  for (let j = 0; j < cols; j++) {
    let sumSq = 0;
    for (let i = 0; i < rows; i++) {
      const val = r[i * cols + j]!;
      sumSq += val * val;
    }
    colNormSq[j] = sumSq;
  }

  const v = new Float64Array(rows);
  const tieFactor = 1 + 1e-12;

  for (let k = 0; k < minDim; k++) {
    const searchEnd = k < pinned ? pinned : cols;
    let bestCol = k;
    let bestNormSq = colNormSq[k]!;

    for (let j = k + 1; j < searchEnd; j++) {
      const cand = colNormSq[j]!;
      if (cand > bestNormSq * tieFactor) {
        bestNormSq = cand;
        bestCol = j;
      }
    }

    if (bestCol !== k) {
      for (let i = 0; i < rows; i++) {
        const idxA = i * cols + k;
        const idxB = i * cols + bestCol;
        const tmp = r[idxA]!;
        r[idxA] = r[idxB]!;
        r[idxB] = tmp;
      }
      const tmpPivot = pivot[k]!;
      pivot[k] = pivot[bestCol]!;
      pivot[bestCol] = tmpPivot;

      const tmpNorm = colNormSq[k]!;
      colNormSq[k] = colNormSq[bestCol]!;
      colNormSq[bestCol] = tmpNorm;
    }

    let xNormSq = 0;
    for (let i = k; i < rows; i++) {
      const val = r[i * cols + k]!;
      xNormSq += val * val;
    }
    const xNorm = Math.sqrt(xNormSq);

    if (xNorm <= 1e-15) {
      r[k * cols + k] = 0;
      for (let i = k + 1; i < rows; i++) {
        r[i * cols + k] = 0;
      }
      diagAbs[k] = 0;
      colNormSq[k] = 0;
      continue;
    }

    const x0 = r[k * cols + k]!;
    const alpha = x0 >= 0 ? -xNorm : xNorm;
    v[k] = x0 - alpha;
    let vNormSq = v[k]! * v[k]!;
    for (let i = k + 1; i < rows; i++) {
      const val = r[i * cols + k]!;
      v[i] = val;
      vNormSq += val * val;
    }

    const beta = 2 / vNormSq;
    r[k * cols + k] = alpha;
    for (let i = k + 1; i < rows; i++) {
      r[i * cols + k] = 0;
    }
    diagAbs[k] = Math.abs(alpha);
    colNormSq[k] = 0;

    for (let j = k + 1; j < cols; j++) {
      let dot = 0;
      for (let i = k; i < rows; i++) {
        dot += v[i]! * r[i * cols + j]!;
      }
      const scale = beta * dot;
      let remNormSq = 0;
      for (let i = k; i < rows; i++) {
        const updated = r[i * cols + j]! - scale * v[i]!;
        r[i * cols + j] = updated;
        if (i > k) {
          remNormSq += updated * updated;
        }
      }
      colNormSq[j] = remNormSq;
    }
  }

  return { r, pivot, diagAbs, rows, cols };
}

/**
 * Solve an `n x n` Symmetric Positive Definite (SPD) system `A x = b` via Cholesky factorization.
 * Returns `null` if `A` is not numerically positive definite (e.g., pivot <= 1e-30).
 */
export function solveSpdCholesky(
  a: Float64Array,
  b: Float64Array,
  n: number,
): Float64Array | null {
  if (n === 0) {
    return new Float64Array(0);
  }

  const l = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    const iOff = i * n;
    for (let j = 0; j <= i; j++) {
      const jOff = j * n;
      let sum = a[iOff + j]!;
      for (let k = 0; k < j; k++) {
        sum -= l[iOff + k]! * l[jOff + k]!;
      }
      if (i === j) {
        if (!Number.isFinite(sum) || sum <= 1e-30) {
          return null;
        }
        l[iOff + j] = Math.sqrt(sum);
      } else {
        l[iOff + j] = sum / l[jOff + j]!;
      }
    }
  }

  // Forward substitution: L y = b
  const y = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const iOff = i * n;
    let sum = b[i]!;
    for (let k = 0; k < i; k++) {
      sum -= l[iOff + k]! * y[k]!;
    }
    y[i] = sum / l[iOff + i]!;
  }

  // Back substitution: L^T x = y
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let sum = y[i]!;
    for (let k = i + 1; k < n; k++) {
      sum -= l[k * n + i]! * x[k]!;
    }
    x[i] = sum / l[i * n + i]!;
  }

  return x;
}
