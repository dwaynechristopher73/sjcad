import type {
  SketchConstraintId,
  SketchEntity,
  SketchPointId,
} from '../sketch-schema.js';
import type { M4SketchConstraint, M4SketchEntity } from '../sketch-spline.js';
import {
  compileSketchSystem,
  evaluateDrivenValues,
  type CompiledEquation,
  type CompiledSketchSystem,
} from './constraints.js';
import { computeColumnPivotedQr, computeSvd, solveSpdCholesky } from './linear-algebra.js';
import {
  analyzeSparseGramPattern,
  csrTransVecMul,
  csrVecMul,
  SparseGramSolver,
  transposeSparseCsrPattern,
  type SparseCsrMatrix,
  type SparseCsrTransposePattern,
  type SparseGramSymbolic,
} from './sparse-linear-algebra.js';
import type {
  SketchDragTarget,
  SketchSolveOptions,
  SketchSolver,
  SketchSolveResult,
  SketchSolveStatus,
} from './sketch-solver.js';

/** Minimum coupled variable count in a component to route through the sparse LDL^T solver. */
const SPARSE_COMPONENT_MIN_VARS = 24;
/** Upper bound on variable count for dense Jacobi SVD + Column-Pivoted QR Phase 3 diagnostics (ADR 020). */
const DENSE_DIAGNOSTIC_MAX_VARS = 256;
/** Pivot threshold for exact unregularized LDL^T on unit-diagonal equilibrated normal equations. */
const SPARSE_EXACT_PIVOT_TOL = 1e-13;

interface SolverComponent {
  readonly varIndices: readonly number[];
  readonly equations: readonly CompiledEquation[];
  readonly internalCount: number;
  readonly localRadiusIndices: readonly number[];
  readonly globalToLocalVar: ReadonlyMap<number, number>;
}

function infNorm(vec: Float64Array): number {
  let max = 0;
  for (let i = 0; i < vec.length; i++) {
    const a = Math.abs(vec[i]!);
    if (!Number.isFinite(a)) {
      return Number.POSITIVE_INFINITY;
    }
    if (a > max) {
      max = a;
    }
  }
  return max;
}

function norm2(vec: Float64Array): number {
  let sumSq = 0;
  for (let i = 0; i < vec.length; i++) {
    const v = vec[i]!;
    sumSq += v * v;
  }
  return Math.sqrt(sumSq);
}

function dot(a: Float64Array, b: Float64Array): number {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    sum += a[i]! * b[i]!;
  }
  return sum;
}

function partitionComponents(system: CompiledSketchSystem): SolverComponent[] {
  const n = system.variableCount;
  const m = system.equations.length;
  const radiusVarSet = new Set<number>(system.radiusVarIndices);

  const varToEqs: number[][] = Array.from({ length: n }, () => []);
  for (let e = 0; e < m; e++) {
    for (const v of system.equations[e]!.varIndices) {
      varToEqs[v]!.push(e);
    }
  }

  const visitedVar = new Uint8Array(n);
  const visitedEq = new Uint8Array(m);
  const components: SolverComponent[] = [];

  for (let startVar = 0; startVar < n; startVar++) {
    if (visitedVar[startVar] === 1) {
      continue;
    }

    const compVars: number[] = [];
    const compEqIdx: number[] = [];
    const queueVars: number[] = [startVar];
    visitedVar[startVar] = 1;

    for (let head = 0; head < queueVars.length; head++) {
      const v = queueVars[head]!;
      compVars.push(v);
      const adjEqs = varToEqs[v]!;
      for (let i = 0; i < adjEqs.length; i++) {
        const eqIdx = adjEqs[i]!;
        if (visitedEq[eqIdx] === 1) {
          continue;
        }
        visitedEq[eqIdx] = 1;
        compEqIdx.push(eqIdx);
        const eqVars = system.equations[eqIdx]!.varIndices;
        for (let j = 0; j < eqVars.length; j++) {
          const nextV = eqVars[j]!;
          if (visitedVar[nextV] === 0) {
            visitedVar[nextV] = 1;
            queueVars.push(nextV);
          }
        }
      }
    }

    compVars.sort((a, b) => a - b);
    compEqIdx.sort((a, b) => a - b);

    // Keep internal equations pinned first inside each component for QR redundancy attribution.
    const internalEqs: CompiledEquation[] = [];
    const userEqs: CompiledEquation[] = [];
    for (const eqIdx of compEqIdx) {
      const eq = system.equations[eqIdx]!;
      if (eq.isInternal) {
        internalEqs.push(eq);
      } else {
        userEqs.push(eq);
      }
    }

    const globalToLocalVar = new Map<number, number>();
    const localRadiusIndices: number[] = [];
    for (let j = 0; j < compVars.length; j++) {
      const gVar = compVars[j]!;
      globalToLocalVar.set(gVar, j);
      if (radiusVarSet.has(gVar)) {
        localRadiusIndices.push(j);
      }
    }

    components.push({
      varIndices: compVars,
      equations: [...internalEqs, ...userEqs],
      internalCount: internalEqs.length,
      localRadiusIndices,
      globalToLocalVar,
    });
  }

  return components;
}

class ComponentEvaluator {
  readonly #comp: SolverComponent;
  readonly #xFull: Float64Array;
  readonly #rowGrad: Float64Array;
  readonly #nFull: number;

  constructor(comp: SolverComponent, xFull: Float64Array) {
    this.#comp = comp;
    this.#xFull = xFull;
    this.#nFull = xFull.length;
    this.#rowGrad = new Float64Array(this.#nFull);
  }

  evaluate(
    xLocal: Float64Array,
    residualsOut: Float64Array,
    jacobianOut: Float64Array | null,
  ): void {
    const vars = this.#comp.varIndices;
    const nc = vars.length;
    for (let j = 0; j < nc; j++) {
      this.#xFull[vars[j]!] = xLocal[j]!;
    }

    const eqs = this.#comp.equations;
    const mc = eqs.length;

    if (jacobianOut === null) {
      for (let r = 0; r < mc; r++) {
        residualsOut[r] = eqs[r]!.evaluate(this.#xFull, 0, this.#nFull, null);
      }
      return;
    }

    jacobianOut.fill(0);
    const map = this.#comp.globalToLocalVar;

    for (let r = 0; r < mc; r++) {
      const eq = eqs[r]!;
      const eqVars = eq.varIndices;
      for (let k = 0; k < eqVars.length; k++) {
        this.#rowGrad[eqVars[k]!] = 0;
      }
      residualsOut[r] = eq.evaluate(this.#xFull, 0, this.#nFull, this.#rowGrad);
      const rowOff = r * nc;
      for (let k = 0; k < eqVars.length; k++) {
        const gVar = eqVars[k]!;
        const localCol = map.get(gVar)!;
        jacobianOut[rowOff + localCol] = this.#rowGrad[gVar]!;
      }
    }
  }
}

function enforceRadiusFloor(
  xLocal: Float64Array,
  step: Float64Array,
  localRadiusIndices: readonly number[],
  minRadius: number,
): void {
  if (localRadiusIndices.length === 0) {
    return;
  }
  for (let shrink = 0; shrink < 30; shrink++) {
    let violated = false;
    for (let i = 0; i < localRadiusIndices.length; i++) {
      const idx = localRadiusIndices[i]!;
      if (xLocal[idx]! + step[idx]! < minRadius) {
        violated = true;
        break;
      }
    }
    if (!violated) {
      return;
    }
    for (let j = 0; j < step.length; j++) {
      step[j] = step[j]! * 0.5;
    }
  }
}

function matVecMul(
  mat: Float64Array,
  rows: number,
  cols: number,
  vec: Float64Array,
  out: Float64Array,
): void {
  for (let r = 0; r < rows; r++) {
    const off = r * cols;
    let sum = 0;
    for (let c = 0; c < cols; c++) {
      sum += mat[off + c]! * vec[c]!;
    }
    out[r] = sum;
  }
}

function matTransVecMul(
  mat: Float64Array,
  rows: number,
  cols: number,
  vec: Float64Array,
  out: Float64Array,
): void {
  out.fill(0);
  for (let r = 0; r < rows; r++) {
    const vr = vec[r]!;
    const off = r * cols;
    for (let c = 0; c < cols; c++) {
      out[c] = out[c]! + mat[off + c]! * vr;
    }
  }
}

function runDogleg(
  evaluator: ComponentEvaluator,
  xLocal: Float64Array,
  mc: number,
  nc: number,
  localRadiusIndices: readonly number[],
  charScale: number,
  stopTol: number,
  minRadius: number,
  maxIterations: number,
): { iterations: number; maxResidual: number; gradInf: number } {
  const r = new Float64Array(mc);
  const rTrial = new Float64Array(mc);
  const jMat = new Float64Array(mc * nc);
  const g = new Float64Array(nc);
  const jg = new Float64Array(mc);
  const jp = new Float64Array(mc);
  const pGn = new Float64Array(nc);
  const pU = new Float64Array(nc);
  const p = new Float64Array(nc);
  const xTrial = new Float64Array(nc);

  evaluator.evaluate(xLocal, r, jMat);
  let maxRes = infNorm(r);
  let phi = 0.5 * dot(r, r);
  let delta = 0.5 * charScale;
  let iterations = 0;
  let gradInf = 0;

  const minDelta = 1e-14 * Math.max(1, charScale);

  for (let iter = 0; iter < maxIterations; iter++) {
    if (maxRes <= stopTol) {
      break;
    }

    matTransVecMul(jMat, mc, nc, r, g);
    gradInf = infNorm(g);
    if (gradInf <= 1e-15) {
      break;
    }

    const svd = computeSvd(jMat, mc, nc, { fullU: false, fullV: false });
    const kDim = svd.s.length;
    const sigmaMax = kDim > 0 ? svd.s[0]! : 0;
    if (sigmaMax <= 1e-15) {
      break;
    }

    // Minimum-norm Gauss-Newton step: p_gn = -V * S^+ * U^T * r
    const svdCutoff = 1e-12 * sigmaMax;
    const utr = new Float64Array(kDim);
    for (let i = 0; i < kDim; i++) {
      let sum = 0;
      for (let row = 0; row < mc; row++) {
        sum += svd.u[row * svd.uCols + i]! * r[row]!;
      }
      utr[i] = sum;
    }

    pGn.fill(0);
    for (let i = 0; i < kDim; i++) {
      const sigma = svd.s[i]!;
      if (sigma <= svdCutoff) {
        continue;
      }
      const coeff = -utr[i]! / sigma;
      for (let col = 0; col < nc; col++) {
        pGn[col] = pGn[col]! + svd.v[col * svd.vCols + i]! * coeff;
      }
    }

    // Cauchy step: p_u = -(||g||^2 / ||J g||^2) * g
    matVecMul(jMat, mc, nc, g, jg);
    const gNormSq = dot(g, g);
    const jgNormSq = dot(jg, jg);
    const alpha = gNormSq / Math.max(jgNormSq, 1e-30);
    for (let col = 0; col < nc; col++) {
      pU[col] = -alpha * g[col]!;
    }

    const gnNorm = norm2(pGn);
    const uNorm = norm2(pU);

    let accepted = false;
    while (delta >= minDelta) {
      if (gnNorm <= delta) {
        p.set(pGn);
      } else if (uNorm >= delta) {
        const scale = delta / uNorm;
        for (let col = 0; col < nc; col++) {
          p[col] = scale * pU[col]!;
        }
      } else {
        let a = 0;
        let b = 0;
        for (let col = 0; col < nc; col++) {
          const d = pGn[col]! - pU[col]!;
          a += d * d;
          b += 2 * pU[col]! * d;
        }
        const c = uNorm * uNorm - delta * delta;
        const disc = Math.max(0, b * b - 4 * a * c);
        const tau = a > 1e-30 ? Math.max(0, Math.min(1, (-b + Math.sqrt(disc)) / (2 * a))) : 0;
        for (let col = 0; col < nc; col++) {
          p[col] = pU[col]! + tau * (pGn[col]! - pU[col]!);
        }
      }

      enforceRadiusFloor(xLocal, p, localRadiusIndices, minRadius);

      const pNorm = norm2(p);
      const pInf = infNorm(p);
      if (pInf <= 1e-13 && gradInf <= 1e-12) {
        return { iterations, maxResidual: maxRes, gradInf };
      }

      for (let col = 0; col < nc; col++) {
        xTrial[col] = xLocal[col]! + p[col]!;
      }

      evaluator.evaluate(xTrial, rTrial, null);
      const phiTrial = 0.5 * dot(rTrial, rTrial);
      const actRed = phi - phiTrial;

      matVecMul(jMat, mc, nc, p, jp);
      let modelNormSq = 0;
      for (let row = 0; row < mc; row++) {
        const mr = r[row]! + jp[row]!;
        modelNormSq += mr * mr;
      }
      const predRed = phi - 0.5 * modelNormSq;
      const rho = predRed > 1e-30 ? actRed / predRed : actRed > 0 ? 1 : -1;

      if (actRed > 0) {
        xLocal.set(xTrial);
        r.set(rTrial);
        phi = phiTrial;
        maxRes = infNorm(r);
        iterations += 1;

        if (rho > 0.75) {
          delta = Math.max(delta, 2 * pNorm);
        } else if (rho < 0.25) {
          delta = Math.max(minDelta, 0.25 * pNorm);
        }

        if (maxRes > stopTol) {
          evaluator.evaluate(xLocal, r, jMat);
        }
        accepted = true;
        break;
      }

      delta = 0.25 * Math.min(delta, pNorm);
      if (pNorm <= 1e-15) {
        break;
      }
    }

    if (!accepted) {
      break;
    }
  }

  return { iterations, maxResidual: maxRes, gradInf };
}

function runLevenbergMarquardt(
  evaluator: ComponentEvaluator,
  xLocal: Float64Array,
  mc: number,
  nc: number,
  localRadiusIndices: readonly number[],
  stopTol: number,
  minRadius: number,
  maxIterations: number,
): { iterations: number; maxResidual: number; gradInf: number } {
  const r = new Float64Array(mc);
  const rTrial = new Float64Array(mc);
  const jMat = new Float64Array(mc * nc);
  const g = new Float64Array(nc);
  const negG = new Float64Array(nc);
  const jtj = new Float64Array(nc * nc);
  const damped = new Float64Array(nc * nc);
  const d2 = new Float64Array(nc);
  const xTrial = new Float64Array(nc);

  evaluator.evaluate(xLocal, r, jMat);
  let maxRes = infNorm(r);
  let phi = 0.5 * dot(r, r);
  let lambda = 1e-3;
  let iterations = 0;
  let gradInf = 0;

  for (let iter = 0; iter < maxIterations; iter++) {
    if (maxRes <= stopTol) {
      break;
    }

    matTransVecMul(jMat, mc, nc, r, g);
    gradInf = infNorm(g);
    if (gradInf <= 1e-14) {
      break;
    }
    for (let i = 0; i < nc; i++) {
      negG[i] = -g[i]!;
    }

    // Form H = J^T J and column scale D_j^2 = max(||J_{:,j}||_2, 1e-6)^2.
    jtj.fill(0);
    for (let row = 0; row < mc; row++) {
      const off = row * nc;
      for (let i = 0; i < nc; i++) {
        const ji = jMat[off + i]!;
        if (ji === 0) continue;
        const iOff = i * nc;
        for (let j = i; j < nc; j++) {
          jtj[iOff + j] = jtj[iOff + j]! + ji * jMat[off + j]!;
        }
      }
    }
    for (let i = 0; i < nc; i++) {
      const diag = jtj[i * nc + i]!;
      d2[i] = Math.max(diag, 1e-12);
      for (let j = 0; j < i; j++) {
        jtj[i * nc + j] = jtj[j * nc + i]!;
      }
    }

    let accepted = false;
    for (let attempt = 0; attempt < 15; attempt++) {
      damped.set(jtj);
      for (let i = 0; i < nc; i++) {
        damped[i * nc + i] = damped[i * nc + i]! + lambda * d2[i]!;
      }

      const p = solveSpdCholesky(damped, negG, nc);
      if (p === null) {
        lambda = Math.min(1e12, lambda * 10);
        continue;
      }

      enforceRadiusFloor(xLocal, p, localRadiusIndices, minRadius);

      for (let i = 0; i < nc; i++) {
        xTrial[i] = xLocal[i]! + p[i]!;
      }

      evaluator.evaluate(xTrial, rTrial, null);
      const phiTrial = 0.5 * dot(rTrial, rTrial);
      if (phiTrial < phi) {
        xLocal.set(xTrial);
        r.set(rTrial);
        phi = phiTrial;
        maxRes = infNorm(r);
        lambda = Math.max(1e-12, lambda * 0.3);
        iterations += 1;
        if (maxRes > stopTol) {
          evaluator.evaluate(xLocal, r, jMat);
        }
        accepted = true;
        break;
      }

      lambda = Math.min(1e12, lambda * 5);
    }

    if (!accepted) {
      break;
    }
  }

  return { iterations, maxResidual: maxRes, gradInf };
}

function solveComponent(
  evaluator: ComponentEvaluator,
  xLocal: Float64Array,
  mc: number,
  nc: number,
  localRadiusIndices: readonly number[],
  charScale: number,
  solverTol: number,
  stopTol: number,
  minRadius: number,
  maxIterations: number,
): { iterations: number; maxResidual: number; gradInf: number } {
  const doglegRes = runDogleg(
    evaluator,
    xLocal,
    mc,
    nc,
    localRadiusIndices,
    charScale,
    stopTol,
    minRadius,
    maxIterations,
  );
  if (doglegRes.maxResidual <= solverTol) {
    return doglegRes;
  }

  // Fallback to adaptive column-scaled Levenberg-Marquardt.
  const lmRes = runLevenbergMarquardt(
    evaluator,
    xLocal,
    mc,
    nc,
    localRadiusIndices,
    stopTol,
    minRadius,
    Math.min(100, maxIterations),
  );
  return {
    iterations: doglegRes.iterations + lmRes.iterations,
    maxResidual: lmRes.maxResidual,
    gradInf: lmRes.gradInf,
  };
}

function isAllFinite(vec: Float64Array): boolean {
  for (let i = 0; i < vec.length; i++) {
    if (!Number.isFinite(vec[i]!)) {
      return false;
    }
  }
  return true;
}

function int32ArraysEqual(a: Int32Array, b: Int32Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

/** Bounded FIFO cache of immutable `SparseGramSymbolic` structures keyed by exact sparsity pattern. */
class SymbolicGramCache {
  readonly #entries: SparseGramSymbolic[] = [];
  readonly #maxEntries = 16;

  getOrAnalyze(
    rows: number,
    cols: number,
    rowPtr: Int32Array,
    colIdx: Int32Array,
  ): SparseGramSymbolic {
    const nnz = colIdx.length;
    for (let i = this.#entries.length - 1; i >= 0; i--) {
      const entry = this.#entries[i]!;
      if (
        entry.size === rows &&
        entry.innerDim === cols &&
        entry.mColIdx.length === nnz &&
        int32ArraysEqual(entry.mRowPtr, rowPtr) &&
        int32ArraysEqual(entry.mColIdx, colIdx)
      ) {
        return entry;
      }
    }
    const analyzed = analyzeSparseGramPattern(rows, cols, rowPtr, colIdx);
    if (this.#entries.length >= this.#maxEntries) {
      this.#entries.shift();
    }
    this.#entries.push(analyzed);
    return analyzed;
  }
}

/**
 * Reusable O(nnz) sparse Jacobian evaluator and normal-equation solver workspace for a single
 * large connected component (`nc >= SPARSE_COMPONENT_MIN_VARS`).
 *
 * Precomputes CSR sparsity, RCM permutation, and symbolic LDL^T once per `solve()` call (reusing
 * cached symbolic structures across identical-topology frames) and pools all numeric buffers
 * across initial solve, nullspace continuation drag, and Phase 3 diagnostics.
 */
class SparseComponentWorkspace {
  readonly comp: SolverComponent;
  readonly mc: number;
  readonly nc: number;
  readonly jCsr: SparseCsrMatrix;
  readonly #xFull: Float64Array;
  readonly #nFull: number;
  readonly #rowGrad: Float64Array;
  readonly #jGlobalColIdx: Int32Array;
  readonly #symbolicCache: SymbolicGramCache;
  #jjtSolver: SparseGramSolver | null = null;
  #jtPattern: SparseCsrTransposePattern | null = null;
  #jtValues: Float64Array | null = null;
  #jtjSolver: SparseGramSolver | null = null;
  #hasExactRowEquilibratedFactor = false;
  readonly #rowWeights: Float64Array;
  readonly #colWeights: Float64Array;
  readonly #rhsM: Float64Array;
  readonly #bCopyM: Float64Array;
  readonly #yM: Float64Array;
  readonly #wyM: Float64Array;
  readonly #jpM: Float64Array;
  readonly #refineM: Float64Array;
  readonly #deltaN: Float64Array;
  readonly #d2N: Float64Array;
  readonly #shiftN: Float64Array;
  readonly #rhsN: Float64Array;
  readonly #solN: Float64Array;
  // Pooled Dogleg & Chord-Newton scratch arrays (eliminates per-substep TypedArray allocations).
  readonly dlR: Float64Array;
  readonly dlRTrial: Float64Array;
  readonly dlG: Float64Array;
  readonly dlJg: Float64Array;
  readonly dlJp: Float64Array;
  readonly dlPGn: Float64Array;
  readonly dlPU: Float64Array;
  readonly dlP: Float64Array;
  readonly dlXTrial: Float64Array;

  constructor(comp: SolverComponent, xFull: Float64Array, symbolicCache: SymbolicGramCache) {
    this.comp = comp;
    this.mc = comp.equations.length;
    this.nc = comp.varIndices.length;
    this.#xFull = xFull;
    this.#nFull = xFull.length;
    this.#rowGrad = new Float64Array(this.#nFull);
    this.#symbolicCache = symbolicCache;

    // Build fixed sorted CSR sparsity pattern of J from CompiledEquation.varIndices.
    const rowPtr = new Int32Array(this.mc + 1);
    const map = comp.globalToLocalVar;
    let nnz = 0;

    for (let r = 0; r < this.mc; r++) {
      nnz += comp.equations[r]!.varIndices.length;
      rowPtr[r + 1] = nnz;
    }

    const colIdx = new Int32Array(nnz);
    const globalColIdx = new Int32Array(nnz);
    const values = new Float64Array(nnz);
    const compVars = comp.varIndices;

    for (let r = 0; r < this.mc; r++) {
      const eqVars = comp.equations[r]!.varIndices;
      const base = rowPtr[r]!;
      const len = eqVars.length;
      for (let k = 0; k < len; k++) {
        colIdx[base + k] = map.get(eqVars[k]!)!;
      }
      // Insertion sort local column indices ascending per row (len is typically 1..6).
      for (let i = base + 1; i < base + len; i++) {
        const key = colIdx[i]!;
        let j = i - 1;
        while (j >= base && colIdx[j]! > key) {
          colIdx[j + 1] = colIdx[j]!;
          j -= 1;
        }
        colIdx[j + 1] = key;
      }
      for (let k = 0; k < len; k++) {
        globalColIdx[base + k] = compVars[colIdx[base + k]!]!;
      }
    }

    this.#jGlobalColIdx = globalColIdx;
    this.jCsr = {
      rows: this.mc,
      cols: this.nc,
      rowPtr,
      colIdx,
      values,
    };

    this.#rowWeights = new Float64Array(this.mc);
    this.#colWeights = new Float64Array(this.nc);
    this.#rhsM = new Float64Array(this.mc);
    this.#bCopyM = new Float64Array(this.mc);
    this.#yM = new Float64Array(this.mc);
    this.#wyM = new Float64Array(this.mc);
    this.#jpM = new Float64Array(this.mc);
    this.#refineM = new Float64Array(this.mc);
    this.#deltaN = new Float64Array(this.nc);
    this.#d2N = new Float64Array(this.nc);
    this.#shiftN = new Float64Array(this.nc);
    this.#rhsN = new Float64Array(this.nc);
    this.#solN = new Float64Array(this.nc);
    this.dlR = new Float64Array(this.mc);
    this.dlRTrial = new Float64Array(this.mc);
    this.dlG = new Float64Array(this.nc);
    this.dlJg = new Float64Array(this.mc);
    this.dlJp = new Float64Array(this.mc);
    this.dlPGn = new Float64Array(this.nc);
    this.dlPU = new Float64Array(this.nc);
    this.dlP = new Float64Array(this.nc);
    this.dlXTrial = new Float64Array(this.nc);
  }

  #getJjtSolver(): SparseGramSolver {
    if (this.#jjtSolver === null) {
      const sym = this.#symbolicCache.getOrAnalyze(
        this.mc,
        this.nc,
        this.jCsr.rowPtr,
        this.jCsr.colIdx,
      );
      this.#jjtSolver = new SparseGramSolver(sym);
    }
    return this.#jjtSolver;
  }

  #getJtjSolver(): { solver: SparseGramSolver; jtValues: Float64Array } {
    if (this.#jtPattern === null || this.#jtValues === null || this.#jtjSolver === null) {
      this.#jtPattern = transposeSparseCsrPattern(
        this.mc,
        this.nc,
        this.jCsr.rowPtr,
        this.jCsr.colIdx,
      );
      this.#jtValues = new Float64Array(this.#jtPattern.srcIdx.length);
      const sym = this.#symbolicCache.getOrAnalyze(
        this.nc,
        this.mc,
        this.#jtPattern.rowPtr,
        this.#jtPattern.colIdx,
      );
      this.#jtjSolver = new SparseGramSolver(sym);
    }
    const srcIdx = this.#jtPattern.srcIdx;
    const jVals = this.jCsr.values;
    const jtVals = this.#jtValues;
    for (let p = 0; p < srcIdx.length; p++) {
      jtVals[p] = jVals[srcIdx[p]!]!;
    }
    return { solver: this.#jtjSolver, jtValues: jtVals };
  }

  evaluateResiduals(xLocal: Float64Array, residualsOut: Float64Array): void {
    const vars = this.comp.varIndices;
    for (let j = 0; j < this.nc; j++) {
      this.#xFull[vars[j]!] = xLocal[j]!;
    }
    const eqs = this.comp.equations;
    for (let r = 0; r < this.mc; r++) {
      residualsOut[r] = eqs[r]!.evaluate(this.#xFull, 0, this.#nFull, null);
    }
  }

  evaluateJacobian(xLocal: Float64Array, residualsOut: Float64Array): void {
    this.#hasExactRowEquilibratedFactor = false;
    const vars = this.comp.varIndices;
    for (let j = 0; j < this.nc; j++) {
      this.#xFull[vars[j]!] = xLocal[j]!;
    }
    const eqs = this.comp.equations;
    const rowPtr = this.jCsr.rowPtr;
    const gColIdx = this.#jGlobalColIdx;
    const jVals = this.jCsr.values;
    const rowGrad = this.#rowGrad;

    for (let r = 0; r < this.mc; r++) {
      const start = rowPtr[r]!;
      const end = rowPtr[r + 1]!;
      for (let p = start; p < end; p++) {
        rowGrad[gColIdx[p]!] = 0;
      }
      residualsOut[r] = eqs[r]!.evaluate(this.#xFull, 0, this.#nFull, rowGrad);
      for (let p = start; p < end; p++) {
        jVals[p] = rowGrad[gColIdx[p]!]!;
      }
    }
  }

  /** Compute row equilibration weights `w_r = 1 / ||J_{r,:}||_2`. Returns `true` iff any row is zero. */
  #computeRowWeights(): boolean {
    const rowPtr = this.jCsr.rowPtr;
    const vals = this.jCsr.values;
    const weights = this.#rowWeights;
    let hasZeroRow = false;

    for (let r = 0; r < this.mc; r++) {
      let sumSq = 0;
      const end = rowPtr[r + 1]!;
      for (let p = rowPtr[r]!; p < end; p++) {
        const v = vals[p]!;
        sumSq += v * v;
      }
      const norm = Math.sqrt(sumSq);
      if (norm > 1e-15) {
        weights[r] = 1 / norm;
      } else {
        weights[r] = 0;
        hasZeroRow = true;
      }
    }
    return hasZeroRow;
  }

  /** Solve `pOut = J^T (W * (W J J^T W)^{-1} * W * b)` with 1-step iterative refinement (assumes jjt already factored with `#rowWeights`). */
  #solveRefinedRowEquilibrated(
    jjt: SparseGramSolver,
    b: Float64Array,
    negateB: boolean,
    pOut: Float64Array,
  ): boolean {
    const mc = this.mc;
    const weights = this.#rowWeights;
    const rhsScaled = this.#rhsM;
    const yTmp = this.#yM;
    const wy = this.#wyM;
    const jp = this.#jpM;
    const refineRhs = this.#refineM;
    const deltaP = this.#deltaN;

    let rhsInf = 0;
    for (let i = 0; i < mc; i++) {
      const bi = negateB ? -b[i]! : b[i]!;
      const v = weights[i]! * bi;
      rhsScaled[i] = v;
      const av = Math.abs(v);
      if (av > rhsInf) {
        rhsInf = av;
      }
    }

    if (!jjt.solveInto(rhsScaled, yTmp)) {
      return false;
    }
    for (let i = 0; i < mc; i++) {
      wy[i] = weights[i]! * yTmp[i]!;
    }
    csrTransVecMul(this.jCsr, wy, pOut);
    if (!isAllFinite(pOut)) {
      return false;
    }

    // 1-step iterative refinement recovers full IEEE-754 accuracy on ill-conditioned trusses.
    csrVecMul(this.jCsr, pOut, jp);
    let errInf = 0;
    for (let i = 0; i < mc; i++) {
      const target = negateB ? -b[i]! : b[i]!;
      const e = weights[i]! * (target - jp[i]!);
      refineRhs[i] = e;
      const ae = Math.abs(e);
      if (ae > errInf) {
        errInf = ae;
      }
    }

    if (errInf > 1e-12 * Math.max(rhsInf, 1e-30) && jjt.solveInto(refineRhs, yTmp)) {
      for (let i = 0; i < mc; i++) {
        wy[i] = weights[i]! * yTmp[i]!;
      }
      csrTransVecMul(this.jCsr, wy, deltaP);
      if (isAllFinite(deltaP)) {
        for (let j = 0; j < this.nc; j++) {
          pOut[j] = pOut[j]! + deltaP[j]!;
        }
      }
    }

    return isAllFinite(pOut);
  }

  /**
   * Compute minimum-norm Gauss-Newton step `pOut = -J^+ r` via sparse LDL^T on normal equations,
   * automatically falling back to guaranteed-descent damped normal equations if rank-deficient.
   * Returns `'exact'` when unregularized equilibrated LDL^T succeeded, `'damped'` on regularized
   * fallback, or `'none'` if no descent step could be computed.
   */
  computeMinimumNormStep(
    r: Float64Array,
    g: Float64Array,
    pOut: Float64Array,
    preferDamped = false,
  ): 'exact' | 'damped' | 'none' {
    this.#hasExactRowEquilibratedFactor = false;
    if (this.mc <= this.nc) {
      const jjt = this.#getJjtSolver();
      if (!preferDamped) {
        const hasZeroRow = this.#computeRowWeights();

        if (!hasZeroRow) {
          jjt.assemble(this.jCsr.values, this.#rowWeights);
          if (
            jjt.factor(null, SPARSE_EXACT_PIVOT_TOL) &&
            this.#solveRefinedRowEquilibrated(jjt, r, true, pOut) &&
            dot(g, pOut) < 0
          ) {
            return 'exact';
          }
        }
      }

      // Rank-deficient / near-singular fallback: unscaled (J J^T + lambda I) y = -r, p = J^T y.
      const maxDiag = jjt.assemble(this.jCsr.values, null);
      if (maxDiag <= 1e-30) {
        return 'none';
      }
      for (let i = 0; i < this.mc; i++) {
        this.#rhsM[i] = -r[i]!;
      }
      let lambda = 1e-10 * maxDiag;
      for (let attempt = 0; attempt < 12; attempt++) {
        if (
          jjt.factor(lambda, 1e-15 * maxDiag) &&
          jjt.solveInto(this.#rhsM, this.#yM)
        ) {
          csrTransVecMul(this.jCsr, this.#yM, pOut);
          if (isAllFinite(pOut) && dot(g, pOut) < 0) {
            return 'damped';
          }
        }
        lambda *= 10;
      }
      return 'none';
    }

    // Over-constrained (mc > nc): solve J^T J p = -g with column equilibration + damped fallback.
    const { solver: jtj, jtValues } = this.#getJtjSolver();
    if (!preferDamped) {
      const jtRowPtr = this.#jtPattern!.rowPtr;
      const colWeights = this.#colWeights;
      let hasZeroCol = false;

      for (let c = 0; c < this.nc; c++) {
        let sumSq = 0;
        const end = jtRowPtr[c + 1]!;
        for (let p = jtRowPtr[c]!; p < end; p++) {
          const v = jtValues[p]!;
          sumSq += v * v;
        }
        const norm = Math.sqrt(sumSq);
        if (norm > 1e-15) {
          colWeights[c] = 1 / norm;
        } else {
          colWeights[c] = 0;
          hasZeroCol = true;
        }
      }

      if (!hasZeroCol) {
        jtj.assemble(jtValues, colWeights);
        if (jtj.factor(null, SPARSE_EXACT_PIVOT_TOL)) {
          for (let c = 0; c < this.nc; c++) {
            this.#rhsN[c] = -colWeights[c]! * g[c]!;
          }
          if (jtj.solveInto(this.#rhsN, this.#solN)) {
            for (let c = 0; c < this.nc; c++) {
              pOut[c] = colWeights[c]! * this.#solN[c]!;
            }
            if (isAllFinite(pOut) && dot(g, pOut) < 0) {
              return 'exact';
            }
          }
        }
      }
    }

    const maxDiag = jtj.assemble(jtValues, null);
    if (maxDiag <= 1e-30) {
      return 'none';
    }
    for (let c = 0; c < this.nc; c++) {
      this.#d2N[c] = Math.max(jtj.getDiagonal(c), 1e-12);
      this.#rhsN[c] = -g[c]!;
    }
    let lambda = 1e-10;
    for (let attempt = 0; attempt < 12; attempt++) {
      for (let c = 0; c < this.nc; c++) {
        this.#shiftN[c] = lambda * this.#d2N[c]!;
      }
      if (
        jtj.factor(this.#shiftN, 1e-30) &&
        jtj.solveInto(this.#rhsN, pOut) &&
        isAllFinite(pOut) &&
        dot(g, pOut) < 0
      ) {
        return 'damped';
      }
      lambda *= 10;
    }
    return 'none';
  }

  /**
   * Assemble sparse `J^T J` for Levenberg-Marquardt and solve `(J^T J + lambda * D^2) p = -g`.
   */
  assembleJtjForLm(): { solver: SparseGramSolver; d2: Float64Array } {
    const { solver, jtValues } = this.#getJtjSolver();
    solver.assemble(jtValues, null);
    for (let c = 0; c < this.nc; c++) {
      this.#d2N[c] = Math.max(solver.getDiagonal(c), 1e-12);
    }
    return { solver, d2: this.#d2N };
  }

  /**
   * Project `deltaRaw` orthogonally onto the right nullspace `ker(J)` using sparse LDL^T.
   * Returns `'zero_dof'` when full column rank (`mc === nc` SPD) is certified, else `'projected'`.
   */
  projectOntoNullspace(
    deltaRaw: Float64Array,
    deltaTanOut: Float64Array,
  ): 'zero_dof' | 'projected' {
    this.#hasExactRowEquilibratedFactor = false;
    const jjt = this.#getJjtSolver();
    csrVecMul(this.jCsr, deltaRaw, this.#bCopyM);

    if (this.mc <= this.nc) {
      const hasZeroRow = this.#computeRowWeights();
      if (!hasZeroRow) {
        jjt.assemble(this.jCsr.values, this.#rowWeights);
        if (jjt.factor(null, SPARSE_EXACT_PIVOT_TOL)) {
          if (this.mc === this.nc) {
            return 'zero_dof';
          }
          if (this.#solveRefinedRowEquilibrated(jjt, this.#bCopyM, false, this.#solN)) {
            this.#hasExactRowEquilibratedFactor = true;
            for (let j = 0; j < this.nc; j++) {
              deltaTanOut[j] = deltaRaw[j]! - this.#solN[j]!;
            }
            return 'projected';
          }
        }
      }
    }

    // Regularized projection for rank-deficient or over-constrained systems:
    // d_tan = d - J^T (J J^T + eps I)^{-1} J d.
    this.#hasExactRowEquilibratedFactor = false;
    const maxDiag = jjt.assemble(this.jCsr.values, null);
    if (maxDiag <= 1e-30) {
      deltaTanOut.set(deltaRaw);
      return 'projected';
    }

    let eps = 1e-11 * Math.max(maxDiag, 1);
    for (let attempt = 0; attempt < 8; attempt++) {
      if (jjt.factor(eps, 1e-16 * Math.max(maxDiag, 1)) && jjt.solveInto(this.#bCopyM, this.#yM)) {
        csrTransVecMul(this.jCsr, this.#yM, this.#solN);
        if (isAllFinite(this.#solN)) {
          for (let j = 0; j < this.nc; j++) {
            deltaTanOut[j] = deltaRaw[j]! - this.#solN[j]!;
          }
          return 'projected';
        }
      }
      eps *= 10;
    }

    deltaTanOut.fill(0);
    return 'projected';
  }

  /**
   * Fast Chord-Newton drag corrector reusing the just-factored row-equilibrated `J J^T`
   * from `projectOntoNullspace`. Only accepts when the TRUE nonlinear residual drops strictly
   * `<= stopTol` (zero accuracy compromise; returns `-1` to trigger full Dogleg/LM otherwise).
   */
  tryChordNewtonCorrector(
    xLocal: Float64Array,
    localRadiusIndices: readonly number[],
    minRadius: number,
    stopTol: number,
  ): number {
    this.evaluateResiduals(xLocal, this.dlR);
    if (infNorm(this.dlR) <= stopTol) {
      return 0;
    }
    if (!this.#hasExactRowEquilibratedFactor || this.#jjtSolver === null) {
      return -1;
    }
    if (!this.#solveRefinedRowEquilibrated(this.#jjtSolver, this.dlR, true, this.dlP)) {
      return -1;
    }
    enforceRadiusFloor(xLocal, this.dlP, localRadiusIndices, minRadius);
    for (let j = 0; j < this.nc; j++) {
      this.dlXTrial[j] = xLocal[j]! + this.dlP[j]!;
    }
    if (!isAllFinite(this.dlXTrial)) {
      return -1;
    }
    this.evaluateResiduals(this.dlXTrial, this.dlRTrial);
    if (isAllFinite(this.dlRTrial) && infNorm(this.dlRTrial) <= stopTol) {
      xLocal.set(this.dlXTrial);
      return 1;
    }
    return -1;
  }

  /**
   * Sparse Phase 3 rank & nullspace analyzer for a converged component (`mc <= nc`).
   * Certifies exact full row rank (`rank === mc`, zero redundant/conflicting constraints) via
   * unregularized sparse LDL^T and computes per-variable right-nullspace norms via deterministic
   * orthogonal probes without allocating dense O(n^2) matrices.
   *
   * Returns `null` if rank-deficiency is detected or full dense diagnostics are required,
   * signaling the caller to fall back to exact dense SVD + Column-Pivoted QR.
   */
  analyzeConvergedFullRank(
    varNullNormSqOut: Float64Array,
    isDragSolve: boolean,
  ): { readonly rank: number; readonly dof: number } | null {
    this.#hasExactRowEquilibratedFactor = false;
    if (this.mc > this.nc) {
      return null;
    }
    const hasZeroRow = this.#computeRowWeights();
    if (hasZeroRow) {
      return null;
    }
    const jjt = this.#getJjtSolver();
    jjt.assemble(this.jCsr.values, this.#rowWeights);
    if (!jjt.factor(null, SPARSE_EXACT_PIVOT_TOL)) {
      return null;
    }

    const dof = this.nc - this.mc;
    const compVars = this.comp.varIndices;
    for (let j = 0; j < this.nc; j++) {
      varNullNormSqOut[compVars[j]!] = 0;
    }

    if (dof === 0) {
      return { rank: this.mc, dof: 0 };
    }

    // For large DOF (> 8) on non-drag moderate sketches (nc <= 128), delegate to exact dense SVD.
    if (dof > 8 && !isDragSolve && this.nc <= 128) {
      return null;
    }

    const targetBasis = Math.min(dof, isDragSolve ? 8 : 12);
    const basis: Float64Array[] = [];
    const probe = new Float64Array(this.nc);
    const proj = new Float64Array(this.nc);
    const bVec = new Float64Array(this.mc);
    const maxAttempts = targetBasis + 4;

    for (let attempt = 0; attempt < maxAttempts && basis.length < targetBasis; attempt++) {
      const freq = 1.618033988749895 + attempt * 0.7320508075688772;
      const phase = attempt * 0.5235987755982988;
      for (let j = 0; j < this.nc; j++) {
        probe[j] = Math.sin((j + 1) * freq + phase);
      }

      // Project probe orthogonally onto ker(J) using the already-factored row-equilibrated jjt.
      csrVecMul(this.jCsr, probe, bVec);
      if (!this.#solveRefinedRowEquilibrated(jjt, bVec, false, proj)) {
        return null;
      }
      const q = new Float64Array(this.nc);
      for (let j = 0; j < this.nc; j++) {
        q[j] = probe[j]! - proj[j]!;
      }

      // Two-pass Modified Gram-Schmidt against previously collected nullspace basis vectors.
      for (let pass = 0; pass < 2; pass++) {
        for (let bi = 0; bi < basis.length; bi++) {
          const prev = basis[bi]!;
          const overlap = dot(prev, q);
          for (let j = 0; j < this.nc; j++) {
            q[j] = q[j]! - overlap * prev[j]!;
          }
        }
      }

      const qNorm = norm2(q);
      if (qNorm > 1e-6) {
        const invNorm = 1 / qNorm;
        for (let j = 0; j < this.nc; j++) {
          q[j] = q[j]! * invNorm;
        }
        basis.push(q);
      }
    }

    if (dof <= 8 && basis.length < dof) {
      return null;
    }

    for (let bi = 0; bi < basis.length; bi++) {
      const q = basis[bi]!;
      for (let j = 0; j < this.nc; j++) {
        const v = q[j]!;
        const gIdx = compVars[j]!;
        varNullNormSqOut[gIdx] = varNullNormSqOut[gIdx]! + v * v;
      }
    }

    return { rank: this.mc, dof };
  }

  /**
   * O(nnz) sparse Phase 3 diagnostic fallback for large components (`nc > DENSE_DIAGNOSTIC_MAX_VARS`)
   * when `analyzeConvergedFullRank()` returns `null` or the component has non-zero residual.
   * Never allocates dense `mc * nc` matrices or invokes `O(n^3)` Jacobi SVD.
   */
  analyzeLargeFallback(
    rSparse: Float64Array,
    solverTol: number,
    compMaxRes: number,
    varNullNormSqOut: Float64Array,
    redundantSet: Set<SketchConstraintId>,
    conflictingSet: Set<SketchConstraintId>,
  ): { readonly rank: number; readonly dof: number; readonly hasConflict: boolean } {
    const mc = this.mc;
    const nc = this.nc;
    const rowPtr = this.jCsr.rowPtr;
    const colIdx = this.jCsr.colIdx;
    const vals = this.jCsr.values;

    if (compMaxRes > solverTol) {
      let activeRows = 0;
      for (let row = 0; row < mc; row++) {
        const start = rowPtr[row]!;
        const end = rowPtr[row + 1]!;
        let normSq = 0;
        for (let p = start; p < end; p++) {
          const v = vals[p]!;
          normSq += v * v;
        }
        if (normSq > 1e-24) {
          activeRows += 1;
        }
        if (Math.abs(rSparse[row]!) > solverTol) {
          const owner = this.comp.equations[row]!.ownerConstraintId;
          if (owner !== null) {
            conflictingSet.add(owner);
          }
        }
      }
      const rank = Math.min(nc, activeRows);
      const dof = Math.max(0, nc - rank);
      if (dof > 0) {
        const compVars = this.comp.varIndices;
        for (let j = 0; j < nc; j++) {
          varNullNormSqOut[compVars[j]!] = 1;
        }
      }
      return {
        rank,
        dof,
        hasConflict: conflictingSet.size > 0 || mc > nc,
      };
    }

    // Converged (`compMaxRes <= solverTol`) but rank-deficient or `mc > nc`:
    // O(nnz) zero-row and canonical collinear-row redundancy scan (internal equations pinned first).
    const isRedundantRow = new Uint8Array(mc);
    let redundantCount = 0;
    const buckets = new Map<string, number[]>();
    const rowInvNorm = new Float64Array(mc);

    for (let row = 0; row < mc; row++) {
      const start = rowPtr[row]!;
      const end = rowPtr[row + 1]!;
      let normSq = 0;
      for (let p = start; p < end; p++) {
        const v = vals[p]!;
        normSq += v * v;
      }
      if (normSq <= 1e-24) {
        isRedundantRow[row] = 1;
        redundantCount += 1;
        continue;
      }
      const invNorm = 1 / Math.sqrt(normSq);
      rowInvNorm[row] = invNorm;

      let key = '';
      for (let p = start; p < end; p++) {
        key += p === start ? String(colIdx[p]!) : `,${String(colIdx[p]!)}`;
      }
      const priorRows = buckets.get(key);
      if (priorRows === undefined) {
        buckets.set(key, [row]);
        continue;
      }

      let isCollinear = false;
      for (let bi = 0; bi < priorRows.length; bi++) {
        const prev = priorRows[bi]!;
        const pStart = rowPtr[prev]!;
        const len = end - start;
        let dotVal = 0;
        for (let k = 0; k < len; k++) {
          dotVal += vals[start + k]! * vals[pStart + k]!;
        }
        const cosAbs = Math.abs(dotVal * invNorm * rowInvNorm[prev]!);
        if (cosAbs >= 1 - 1e-10) {
          isCollinear = true;
          break;
        }
      }

      if (isCollinear) {
        isRedundantRow[row] = 1;
        redundantCount += 1;
      } else {
        priorRows.push(row);
      }
    }

    // Flag trailing unflagged user-owned rows if excess rows remain or multi-row linear dependence occurred.
    const minRedundantNeeded = Math.max(1, mc - nc);
    for (let row = mc - 1; row >= this.comp.internalCount && redundantCount < minRedundantNeeded; row--) {
      if (isRedundantRow[row] === 0 && this.comp.equations[row]!.ownerConstraintId !== null) {
        isRedundantRow[row] = 1;
        redundantCount += 1;
      }
    }

    for (let row = 0; row < mc; row++) {
      if (isRedundantRow[row] === 1) {
        const owner = this.comp.equations[row]!.ownerConstraintId;
        if (owner !== null) {
          redundantSet.add(owner);
        }
      }
    }

    const rank = Math.min(nc, Math.max(0, mc - redundantCount));
    const dof = Math.max(0, nc - rank);
    const compVars = this.comp.varIndices;
    for (let j = 0; j < nc; j++) {
      varNullNormSqOut[compVars[j]!] = dof > 0 ? 1 : 0;
    }

    return { rank, dof, hasConflict: false };
  }
}

const SPARSE_REL_COST_TOL = 1e-12;

function runSparseDogleg(
  ws: SparseComponentWorkspace,
  xLocal: Float64Array,
  localRadiusIndices: readonly number[],
  charScale: number,
  solverTol: number,
  stopTol: number,
  minRadius: number,
  maxIterations: number,
): { iterations: number; maxResidual: number; gradInf: number; stationary: boolean } {
  const mc = ws.mc;
  const nc = ws.nc;
  const r = ws.dlR;
  const rTrial = ws.dlRTrial;
  const g = ws.dlG;
  const jg = ws.dlJg;
  const jp = ws.dlJp;
  const pGn = ws.dlPGn;
  const pU = ws.dlPU;
  const p = ws.dlP;
  const xTrial = ws.dlXTrial;

  // Fast residual-only check: skip Jacobian assembly completely when already converged.
  ws.evaluateResiduals(xLocal, r);
  let maxRes = infNorm(r);
  if (maxRes <= stopTol) {
    return { iterations: 0, maxResidual: maxRes, gradInf: 0, stationary: false };
  }

  ws.evaluateJacobian(xLocal, r);
  maxRes = infNorm(r);
  let phi = 0.5 * dot(r, r);
  let delta = 0.5 * charScale;
  let iterations = 0;
  let gradInf = 0;
  let exactFailStreak = 0;
  let lastExactFailRes = Infinity;

  const minDelta = 1e-14 * Math.max(1, charScale);
  const gradScaleTol = Math.min(solverTol, 1e-4);

  for (let iter = 0; iter < maxIterations; iter++) {
    if (maxRes <= stopTol) {
      break;
    }

    csrTransVecMul(ws.jCsr, r, g);
    gradInf = infNorm(g);
    if (gradInf <= 1e-15) {
      return { iterations, maxResidual: maxRes, gradInf, stationary: true };
    }

    // Cauchy step: p_u = -(||g||^2 / ||J g||^2) * g
    csrVecMul(ws.jCsr, g, jg);
    const gNormSq = dot(g, g);
    const jgNormSq = dot(jg, jg);
    const alpha = gNormSq / Math.max(jgNormSq, 1e-30);
    for (let col = 0; col < nc; col++) {
      pU[col] = -alpha * g[col]!;
    }

    const preferDamped = exactFailStreak >= 2 && maxRes > 0.1 * lastExactFailRes;
    const gnMode = ws.computeMinimumNormStep(r, g, pGn, preferDamped);
    const hasGn = gnMode !== 'none';
    if (gnMode === 'exact') {
      exactFailStreak = 0;
      lastExactFailRes = Infinity;
    } else if (!preferDamped) {
      exactFailStreak += 1;
      lastExactFailRes = maxRes;
    }
    if (!hasGn) {
      pGn.set(pU);
    }

    const gnNorm = norm2(pGn);
    const uNorm = norm2(pU);

    let accepted = false;
    while (delta >= minDelta) {
      const isFullGn = hasGn && gnNorm <= delta;
      if (gnNorm <= delta) {
        p.set(pGn);
      } else if (uNorm >= delta) {
        const scale = delta / uNorm;
        for (let col = 0; col < nc; col++) {
          p[col] = scale * pU[col]!;
        }
      } else {
        let a = 0;
        let b = 0;
        for (let col = 0; col < nc; col++) {
          const d = pGn[col]! - pU[col]!;
          a += d * d;
          b += 2 * pU[col]! * d;
        }
        const c = uNorm * uNorm - delta * delta;
        const disc = Math.max(0, b * b - 4 * a * c);
        const tau = a > 1e-30 ? Math.max(0, Math.min(1, (-b + Math.sqrt(disc)) / (2 * a))) : 0;
        for (let col = 0; col < nc; col++) {
          p[col] = pU[col]! + tau * (pGn[col]! - pU[col]!);
        }
      }

      enforceRadiusFloor(xLocal, p, localRadiusIndices, minRadius);

      const pNorm = norm2(p);
      const pInf = infNorm(p);
      if (pInf <= 1e-13 && gradInf <= 1e-12) {
        return { iterations, maxResidual: maxRes, gradInf, stationary: true };
      }

      for (let col = 0; col < nc; col++) {
        xTrial[col] = xLocal[col]! + p[col]!;
      }

      ws.evaluateResiduals(xTrial, rTrial);
      const phiTrial = 0.5 * dot(rTrial, rTrial);
      const actRed = phi - phiTrial;

      csrVecMul(ws.jCsr, p, jp);
      let modelNormSq = 0;
      for (let row = 0; row < mc; row++) {
        const mr = r[row]! + jp[row]!;
        modelNormSq += mr * mr;
      }
      const predRed = phi - 0.5 * modelNormSq;
      const rho = predRed > 1e-30 ? actRed / predRed : actRed > 0 ? 1 : -1;

      const relCostBound = SPARSE_REL_COST_TOL * phi;
      const gradStationary = gradInf <= gradScaleTol * Math.sqrt(phi);

      if (actRed > 0) {
        xLocal.set(xTrial);
        r.set(rTrial);
        phi = phiTrial;
        maxRes = infNorm(r);
        iterations += 1;

        if (maxRes <= stopTol) {
          accepted = true;
          break;
        }

        // Certified non-zero least-squares stationary point (MINPACK ftol + scaled gradient):
        // full unconstrained Gauss-Newton step yields <= 1e-12 relative cost reduction in both
        // actual and linearized models with first-order gradient within profile tolerance.
        if (
          isFullGn &&
          actRed <= relCostBound &&
          predRed <= relCostBound &&
          rho <= 2 &&
          gradStationary
        ) {
          return { iterations, maxResidual: maxRes, gradInf, stationary: true };
        }

        if (rho > 0.75) {
          delta = Math.max(delta, 2 * pNorm);
        } else if (rho < 0.25) {
          delta = Math.max(minDelta, 0.25 * pNorm);
        }

        ws.evaluateJacobian(xLocal, r);
        accepted = true;
        break;
      }

      if (isFullGn && predRed <= relCostBound && gradStationary) {
        return { iterations, maxResidual: maxRes, gradInf, stationary: true };
      }

      delta = 0.25 * Math.min(delta, pNorm);
      if (pNorm <= 1e-15) {
        break;
      }
    }

    if (!accepted) {
      break;
    }
  }

  return { iterations, maxResidual: maxRes, gradInf, stationary: false };
}

function runSparseLevenbergMarquardt(
  ws: SparseComponentWorkspace,
  xLocal: Float64Array,
  localRadiusIndices: readonly number[],
  solverTol: number,
  stopTol: number,
  minRadius: number,
  maxIterations: number,
): { iterations: number; maxResidual: number; gradInf: number } {
  const mc = ws.mc;
  const nc = ws.nc;
  const r = new Float64Array(mc);
  const rTrial = new Float64Array(mc);
  const g = new Float64Array(nc);
  const negG = new Float64Array(nc);
  const shift = new Float64Array(nc);
  const p = new Float64Array(nc);
  const xTrial = new Float64Array(nc);

  ws.evaluateJacobian(xLocal, r);
  let maxRes = infNorm(r);
  let phi = 0.5 * dot(r, r);
  let lambda = 1e-3;
  let iterations = 0;
  let gradInf = 0;
  const gradScaleTol = Math.min(solverTol, 1e-4);

  for (let iter = 0; iter < maxIterations; iter++) {
    if (maxRes <= stopTol) {
      break;
    }

    csrTransVecMul(ws.jCsr, r, g);
    gradInf = infNorm(g);
    if (gradInf <= 1e-14) {
      break;
    }
    for (let i = 0; i < nc; i++) {
      negG[i] = -g[i]!;
    }

    const xInf = infNorm(xLocal);
    const { solver: jtj, d2 } = ws.assembleJtjForLm();

    let accepted = false;
    for (let attempt = 0; attempt < 15; attempt++) {
      for (let i = 0; i < nc; i++) {
        shift[i] = lambda * d2[i]!;
      }

      if (!jtj.factor(shift, 1e-30) || !jtj.solveInto(negG, p) || !isAllFinite(p)) {
        lambda = Math.min(1e12, lambda * 10);
        continue;
      }

      enforceRadiusFloor(xLocal, p, localRadiusIndices, minRadius);

      const pInf = infNorm(p);
      if (pInf <= 1e-12 && gradInf <= 1e-10) {
        return { iterations, maxResidual: maxRes, gradInf };
      }

      for (let i = 0; i < nc; i++) {
        xTrial[i] = xLocal[i]! + p[i]!;
      }

      ws.evaluateResiduals(xTrial, rTrial);
      const phiTrial = 0.5 * dot(rTrial, rTrial);
      const actRed = phi - phiTrial;
      if (actRed > 0) {
        const prevPhi = phi;
        xLocal.set(xTrial);
        r.set(rTrial);
        phi = phiTrial;
        maxRes = infNorm(r);
        lambda = Math.max(1e-12, lambda * 0.3);
        iterations += 1;
        if (maxRes <= stopTol) {
          accepted = true;
          break;
        }
        if (
          actRed <= SPARSE_REL_COST_TOL * prevPhi &&
          gradInf <= gradScaleTol * Math.sqrt(phi)
        ) {
          return { iterations, maxResidual: maxRes, gradInf };
        }
        ws.evaluateJacobian(xLocal, r);
        accepted = true;
        break;
      }

      if (pInf <= 1e-14 * Math.max(1, xInf)) {
        break;
      }

      lambda = Math.min(1e12, lambda * 5);
    }

    if (!accepted) {
      break;
    }
  }

  return { iterations, maxResidual: maxRes, gradInf };
}

function solveSparseComponent(
  ws: SparseComponentWorkspace,
  xLocal: Float64Array,
  localRadiusIndices: readonly number[],
  charScale: number,
  solverTol: number,
  stopTol: number,
  minRadius: number,
  maxIterations: number,
): { iterations: number; maxResidual: number; gradInf: number } {
  const doglegRes = runSparseDogleg(
    ws,
    xLocal,
    localRadiusIndices,
    charScale,
    solverTol,
    stopTol,
    minRadius,
    maxIterations,
  );
  if (doglegRes.maxResidual <= solverTol || doglegRes.gradInf <= 1e-12 || doglegRes.stationary) {
    return doglegRes;
  }

  const lmRes = runSparseLevenbergMarquardt(
    ws,
    xLocal,
    localRadiusIndices,
    solverTol,
    stopTol,
    minRadius,
    Math.min(100, maxIterations),
  );
  return {
    iterations: doglegRes.iterations + lmRes.iterations,
    maxResidual: lmRes.maxResidual,
    gradInf: lmRes.gradInf,
  };
}

function applyNullspaceDrag(
  system: CompiledSketchSystem,
  components: readonly SolverComponent[],
  sparseWorkspaces: ReadonlyMap<SolverComponent, SparseComponentWorkspace>,
  xFull: Float64Array,
  dragTarget: SketchDragTarget,
  solverTol: number,
  stopTol: number,
  minRadius: number,
  maxIterations: number,
): number {
  const pIdx = system.pointVarIndex.get(dragTarget.pointId);
  if (pIdx === undefined) {
    throw new Error(`Drag target references unknown point "${dragTarget.pointId}"`);
  }
  if (!Number.isFinite(dragTarget.targetX) || !Number.isFinite(dragTarget.targetY)) {
    throw new RangeError('Drag target coordinates must be finite numbers');
  }

  const dragVars = [pIdx, pIdx + 1] as const;
  const targetVals = [dragTarget.targetX, dragTarget.targetY] as const;

  let totalDragIterations = 0;
  const maxStepLen = 0.2 * system.charScale;

  for (const comp of components) {
    const localDragIndices: number[] = [];
    const localDragTargets: number[] = [];
    for (let d = 0; d < 2; d++) {
      const localCol = comp.globalToLocalVar.get(dragVars[d]!);
      if (localCol !== undefined) {
        localDragIndices.push(localCol);
        localDragTargets.push(targetVals[d]!);
      }
    }
    if (localDragIndices.length === 0) {
      continue;
    }

    const nc = comp.varIndices.length;
    const mc = comp.equations.length;
    const xLocal = new Float64Array(nc);
    for (let j = 0; j < nc; j++) {
      xLocal[j] = xFull[comp.varIndices[j]!]!;
    }

    if (mc === 0) {
      for (let d = 0; d < localDragIndices.length; d++) {
        xLocal[localDragIndices[d]!] = localDragTargets[d]!;
      }
      for (let j = 0; j < nc; j++) {
        xFull[comp.varIndices[j]!] = xLocal[j]!;
      }
      continue;
    }

    const sparseWs = sparseWorkspaces.get(comp);
    const evaluator = sparseWs === undefined ? new ComponentEvaluator(comp, xFull) : null;
    const r = new Float64Array(mc);
    const jMat = sparseWs === undefined ? new Float64Array(mc * nc) : null;
    const deltaRaw = new Float64Array(nc);
    const deltaTan = new Float64Array(nc);
    const xSaved = new Float64Array(nc);

    let initDistSq = 0;
    for (let d = 0; d < localDragIndices.length; d++) {
      const diff = localDragTargets[d]! - xLocal[localDragIndices[d]!]!;
      initDistSq += diff * diff;
    }
    const initDist = Math.sqrt(initDistSq);
    if (initDist <= 1e-12) {
      continue;
    }

    const plannedSteps = Math.max(1, Math.ceil(initDist / maxStepLen));
    const maxSubSteps = Math.max(plannedSteps + 6, 12);

    for (let step = 0; step < maxSubSteps; step++) {
      deltaRaw.fill(0);
      let remSq = 0;
      for (let d = 0; d < localDragIndices.length; d++) {
        const idx = localDragIndices[d]!;
        const diff = localDragTargets[d]! - xLocal[idx]!;
        deltaRaw[idx] = diff;
        remSq += diff * diff;
      }
      if (Math.sqrt(remSq) <= 1e-9 * Math.max(1, system.charScale)) {
        break;
      }

      if (sparseWs !== undefined) {
        sparseWs.evaluateJacobian(xLocal, r);
        const projStatus = sparseWs.projectOntoNullspace(deltaRaw, deltaTan);
        if (projStatus === 'zero_dof') {
          break;
        }
      } else {
        evaluator!.evaluate(xLocal, r, jMat);
        const svd = computeSvd(jMat!, mc, nc, { fullU: false, fullV: true });
        const sigmaMax = svd.s.length > 0 ? svd.s[0]! : 0;
        const tauRank = Math.max(Math.max(mc, nc) * 1e-10 * sigmaMax, 1e-12);
        let rank = 0;
        for (let i = 0; i < svd.s.length; i++) {
          if (svd.s[i]! > tauRank) {
            rank += 1;
          }
        }
        const nullDim = nc - rank;
        if (nullDim <= 0) {
          break;
        }

        // Project remaining drag delta onto right nullspace V_0 = V[:, rank..nc-1].
        deltaTan.fill(0);
        for (let c = rank; c < nc; c++) {
          let proj = 0;
          for (let d = 0; d < localDragIndices.length; d++) {
            const idx = localDragIndices[d]!;
            proj += svd.v[idx * nc + c]! * deltaRaw[idx]!;
          }
          for (let j = 0; j < nc; j++) {
            deltaTan[j] = deltaTan[j]! + proj * svd.v[j * nc + c]!;
          }
        }
      }

      const tanNorm = norm2(deltaTan);
      if (tanNorm <= 1e-7 * Math.max(1, system.charScale)) {
        break;
      }

      // Cap predictor step length to 0.2 * L_char so curved linkages never jump branches.
      if (tanNorm > maxStepLen) {
        const scale = maxStepLen / tanNorm;
        for (let j = 0; j < nc; j++) {
          deltaTan[j] = deltaTan[j]! * scale;
        }
      }

      xSaved.set(xLocal);
      let stepAccepted = false;

      for (let backtrack = 0; backtrack < 6; backtrack++) {
        enforceRadiusFloor(xSaved, deltaTan, comp.localRadiusIndices, minRadius);
        for (let j = 0; j < nc; j++) {
          xLocal[j] = xSaved[j]! + deltaTan[j]!;
        }

        if (sparseWs !== undefined) {
          const chordIters = sparseWs.tryChordNewtonCorrector(
            xLocal,
            comp.localRadiusIndices,
            minRadius,
            stopTol,
          );
          if (chordIters >= 0) {
            totalDragIterations += chordIters;
            stepAccepted = true;
            break;
          }
        }

        const corr =
          sparseWs !== undefined
            ? solveSparseComponent(
                sparseWs,
                xLocal,
                comp.localRadiusIndices,
                system.charScale,
                solverTol,
                stopTol,
                minRadius,
                maxIterations,
              )
            : solveComponent(
                evaluator!,
                xLocal,
                mc,
                nc,
                comp.localRadiusIndices,
                system.charScale,
                solverTol,
                stopTol,
                minRadius,
                maxIterations,
              );
        totalDragIterations += corr.iterations;

        if (corr.maxResidual <= solverTol) {
          stepAccepted = true;
          break;
        }

        // Halve tangent step and retry from saved valid manifold point.
        for (let j = 0; j < nc; j++) {
          deltaTan[j] = deltaTan[j]! * 0.5;
        }
      }

      if (!stepAccepted) {
        xLocal.set(xSaved);
        break;
      }
    }

    for (let j = 0; j < nc; j++) {
      xFull[comp.varIndices[j]!] = xLocal[j]!;
    }
  }

  return totalDragIterations;
}

function snapCoincidentClusters(
  system: CompiledSketchSystem,
  constraints: readonly M4SketchConstraint[],
  xFull: Float64Array,
): void {
  if (system.coincidentPairs.length === 0) {
    return;
  }

  // Track explicitly fixed points so clusters containing a fixed point anchor bit-for-bit to it.
  const fixedCoords = new Map<SketchPointId, readonly [number, number]>();
  for (const pt of system.pointMap.values()) {
    if (pt.fixed === true) {
      fixedCoords.set(pt.id, [pt.x, pt.y]);
    }
  }
  for (const c of constraints) {
    if (c.driving && c.kind === 'fix') {
      fixedCoords.set(c.pointId, [c.x, c.y]);
    }
  }

  const parent = new Map<SketchPointId, SketchPointId>();
  const find = (id: SketchPointId): SketchPointId => {
    let curr = id;
    while (true) {
      const p = parent.get(curr);
      if (p === undefined || p === curr) break;
      curr = p;
    }
    let node = id;
    while (node !== curr) {
      const next = parent.get(node)!;
      parent.set(node, curr);
      node = next;
    }
    return curr;
  };

  for (const [a, b] of system.coincidentPairs) {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) {
      parent.set(rb, ra);
    }
  }

  const clusters = new Map<SketchPointId, SketchPointId[]>();
  const touched = new Set<SketchPointId>();
  for (const [a, b] of system.coincidentPairs) {
    touched.add(a);
    touched.add(b);
  }
  for (const id of touched) {
    const root = find(id);
    let list = clusters.get(root);
    if (list === undefined) {
      list = [];
      clusters.set(root, list);
    }
    list.push(id);
  }

  for (const members of clusters.values()) {
    if (members.length < 2) continue;
    let anchor: readonly [number, number] | undefined;
    for (const id of members) {
      const fc = fixedCoords.get(id);
      if (fc !== undefined) {
        anchor = fc;
        break;
      }
    }

    let targetX: number;
    let targetY: number;
    if (anchor !== undefined) {
      targetX = anchor[0];
      targetY = anchor[1];
    } else {
      let sumX = 0;
      let sumY = 0;
      for (const id of members) {
        const idx = system.pointVarIndex.get(id)!;
        sumX += xFull[idx]!;
        sumY += xFull[idx + 1]!;
      }
      targetX = sumX / members.length;
      targetY = sumY / members.length;
    }

    for (const id of members) {
      const idx = system.pointVarIndex.get(id)!;
      xFull[idx] = targetX;
      xFull[idx + 1] = targetY;
    }
  }
}

function materializeSolvedEntities<TEntity extends M4SketchEntity>(
  system: CompiledSketchSystem,
  entities: readonly TEntity[],
  xFull: Float64Array,
): readonly TEntity[] {
  return entities.map((entity): TEntity => {
    switch (entity.kind) {
      case 'point': {
        const idx = system.pointVarIndex.get(entity.id)!;
        return {
          ...entity,
          x: xFull[idx]!,
          y: xFull[idx + 1]!,
        };
      }
      case 'line':
        return { ...entity };
      case 'circle': {
        const rIdx = system.radiusVarIndex.get(entity.id)!;
        return {
          ...entity,
          radius: xFull[rIdx]!,
        };
      }
      case 'arc': {
        const rIdx = system.radiusVarIndex.get(entity.id)!;
        return {
          ...entity,
          radius: xFull[rIdx]!,
        };
      }
      case 'ellipse':
        return { ...entity };
      case 'spline':
        return { ...entity };
    }
  });
}

class DoglegSketchSolver implements SketchSolver {
  readonly #symbolicCache = new SymbolicGramCache();

  solve<TEntity extends M4SketchEntity = SketchEntity>(
    entities: readonly TEntity[],
    constraints: readonly M4SketchConstraint[],
    options: SketchSolveOptions,
  ): SketchSolveResult<TEntity> {
    const system = compileSketchSystem(entities, constraints);
    const n = system.variableCount;
    const m = system.equations.length;
    const profile = options.profile;
    const solverTol = profile.solverToleranceMm;
    const stopTol = profile.solverInternalStopMm;
    const minRadius = Math.max(profile.minFeatureSizeMm * 0.1, 1e-4);
    const maxIterations = options.maxIterations ?? 100;

    const xFull = new Float64Array(system.initialState);
    const components = partitionComponents(system);
    const sparseWorkspaces = new Map<SolverComponent, SparseComponentWorkspace>();

    let totalIterations = 0;

    // 1. Solve every connected component independently.
    for (const comp of components) {
      const nc = comp.varIndices.length;
      const mc = comp.equations.length;
      if (mc === 0 || nc === 0) {
        continue;
      }

      const xLocal = new Float64Array(nc);
      for (let j = 0; j < nc; j++) {
        xLocal[j] = xFull[comp.varIndices[j]!]!;
      }

      if (nc >= SPARSE_COMPONENT_MIN_VARS) {
        const ws = new SparseComponentWorkspace(comp, xFull, this.#symbolicCache);
        sparseWorkspaces.set(comp, ws);
        const res = solveSparseComponent(
          ws,
          xLocal,
          comp.localRadiusIndices,
          system.charScale,
          solverTol,
          stopTol,
          minRadius,
          maxIterations,
        );
        totalIterations += res.iterations;
      } else {
        const evaluator = new ComponentEvaluator(comp, xFull);
        const res = solveComponent(
          evaluator,
          xLocal,
          mc,
          nc,
          comp.localRadiusIndices,
          system.charScale,
          solverTol,
          stopTol,
          minRadius,
          maxIterations,
        );
        totalIterations += res.iterations;
      }

      for (let j = 0; j < nc; j++) {
        xFull[comp.varIndices[j]!] = xLocal[j]!;
      }
    }

    // 2. If interactive drag target is active, run step-subdivided nullspace continuation drag.
    if (options.dragTarget !== undefined) {
      totalIterations += applyNullspaceDrag(
        system,
        components,
        sparseWorkspaces,
        xFull,
        options.dragTarget,
        solverTol,
        stopTol,
        minRadius,
        maxIterations,
      );
    }

    // 3. Exact rank/nullspace diagnostics across all connected components (sparse fast path for
    //    converged full-row-rank large components; dense SVD + Column-Pivoted QR for small,
    //    rank-deficient, redundant, or conflicting components so S-04 IDs remain 100% exact).
    let totalRank = 0;
    let totalDof = 0;
    let globalMaxResidual = 0;
    let hasLeftNullspaceConflict = false;

    const varNullNormSq = new Float64Array(n);
    const redundantSet = new Set<SketchConstraintId>();
    const conflictingSet = new Set<SketchConstraintId>();
    const isDragSolve = options.dragTarget !== undefined;

    for (const comp of components) {
      const nc = comp.varIndices.length;
      const mc = comp.equations.length;

      if (mc === 0) {
        totalDof += nc;
        for (let j = 0; j < nc; j++) {
          varNullNormSq[comp.varIndices[j]!] = 1;
        }
        continue;
      }

      const xLocal = new Float64Array(nc);
      for (let j = 0; j < nc; j++) {
        xLocal[j] = xFull[comp.varIndices[j]!]!;
      }

      const sparseWs = sparseWorkspaces.get(comp);
      if (sparseWs !== undefined) {
        const rSparse = new Float64Array(mc);
        sparseWs.evaluateJacobian(xLocal, rSparse);
        const compMaxRes = infNorm(rSparse);
        if (compMaxRes > globalMaxResidual) {
          globalMaxResidual = compMaxRes;
        }
        if (compMaxRes <= solverTol) {
          const sparseDiag = sparseWs.analyzeConvergedFullRank(varNullNormSq, isDragSolve);
          if (sparseDiag !== null) {
            totalRank += sparseDiag.rank;
            totalDof += sparseDiag.dof;
            continue;
          }
        }
        if (nc > DENSE_DIAGNOSTIC_MAX_VARS) {
          const fallback = sparseWs.analyzeLargeFallback(
            rSparse,
            solverTol,
            compMaxRes,
            varNullNormSq,
            redundantSet,
            conflictingSet,
          );
          totalRank += fallback.rank;
          totalDof += fallback.dof;
          if (fallback.hasConflict) {
            hasLeftNullspaceConflict = true;
          }
          continue;
        }
      }

      const evaluator = new ComponentEvaluator(comp, xFull);
      const r = new Float64Array(mc);
      const jMat = new Float64Array(mc * nc);
      evaluator.evaluate(xLocal, r, jMat);

      const compMaxRes = infNorm(r);
      if (compMaxRes > globalMaxResidual) {
        globalMaxResidual = compMaxRes;
      }

      const svd = computeSvd(jMat, mc, nc, { fullU: true, fullV: true });
      const sigmaMax = svd.s.length > 0 ? svd.s[0]! : 0;
      const tauRank = Math.max(Math.max(mc, nc) * 1e-10 * sigmaMax, 1e-12);

      let compRank = 0;
      for (let i = 0; i < svd.s.length; i++) {
        if (svd.s[i]! > tauRank) {
          compRank += 1;
        }
      }

      totalRank += compRank;
      totalDof += nc - compRank;

      // Right nullspace V_0 = V[:, compRank..nc-1] -> per-variable under-constrained freedom.
      for (let j = 0; j < nc; j++) {
        let sumSq = 0;
        const rowOff = j * nc;
        for (let c = compRank; c < nc; c++) {
          const val = svd.v[rowOff + c]!;
          sumSq += val * val;
        }
        varNullNormSq[comp.varIndices[j]!] = sumSq;
      }

      if (compMaxRes > solverTol) {
        // Left nullspace U_0 = U[:, compRank..mc-1] -> minimal conflicting constraint set.
        const leftNullDim = mc - compRank;
        const w = new Float64Array(mc);
        if (leftNullDim > 0) {
          for (let c = compRank; c < mc; c++) {
            let dotUr = 0;
            for (let row = 0; row < mc; row++) {
              dotUr += svd.u[row * mc + c]! * r[row]!;
            }
            for (let row = 0; row < mc; row++) {
              w[row] = w[row]! + svd.u[row * mc + c]! * dotUr;
            }
          }
        }
        const wInf = infNorm(w);
        if (leftNullDim > 0 && wInf > solverTol * 0.1) {
          hasLeftNullspaceConflict = true;
        }

        for (let row = 0; row < mc; row++) {
          const owner = comp.equations[row]!.ownerConstraintId;
          if (owner === null) {
            continue;
          }
          if (
            Math.abs(r[row]!) > solverTol ||
            (wInf > 1e-12 && Math.abs(w[row]!) > 1e-3 * wInf)
          ) {
            conflictingSet.add(owner);
          }
        }
      } else if (compRank < mc) {
        // Column-Pivoted Householder QR on J^T (nc x mc) with internal equations pinned first.
        const jt = new Float64Array(nc * mc);
        for (let row = 0; row < mc; row++) {
          const jOff = row * nc;
          for (let col = 0; col < nc; col++) {
            jt[col * mc + row] = jMat[jOff + col]!;
          }
        }
        const qr = computeColumnPivotedQr(jt, nc, mc, comp.internalCount);
        for (let j = compRank; j < mc; j++) {
          const eqLocalIdx = qr.pivot[j]!;
          const owner = comp.equations[eqLocalIdx]!.ownerConstraintId;
          if (owner !== null) {
            redundantSet.add(owner);
          }
        }
      }
    }

    // 4. Collect under-constrained point IDs in deterministic entity order.
    const underConstrainedPointIds: SketchPointId[] = [];
    for (const entity of system.entities) {
      if (entity.kind !== 'point') {
        continue;
      }
      const pIdx = system.pointVarIndex.get(entity.id)!;
      const norm = Math.sqrt(varNullNormSq[pIdx]! + varNullNormSq[pIdx + 1]!);
      if (norm > 1e-6) {
        underConstrainedPointIds.push(entity.id);
      }
    }

    const converged = globalMaxResidual <= solverTol;
    const redundantConstraintIds = Array.from(redundantSet);
    const rawConflictingIds = Array.from(conflictingSet);

    let status: SketchSolveStatus;
    if (!converged) {
      status =
        hasLeftNullspaceConflict && rawConflictingIds.length > 0
          ? 'over_constrained_conflicting'
          : 'failed_to_converge';
    } else if (redundantConstraintIds.length > 0) {
      status = 'over_constrained_redundant';
    } else if (totalDof === 0) {
      status = 'fully_constrained';
    } else {
      status = 'under_constrained';
    }

    const conflictingConstraintIds =
      status === 'over_constrained_conflicting' ? rawConflictingIds : [];

    // 5. Post-solve exact Union-Find cluster snapping for converged Coincident clusters.
    if (converged) {
      snapCoincidentClusters(system, constraints, xFull);
    }

    const solvedEntities = materializeSolvedEntities(system, entities, xFull);
    const drivenValues = evaluateDrivenValues(system, xFull);

    return {
      status,
      converged,
      dof: totalDof,
      rank: totalRank,
      variableCount: n,
      equationCount: m,
      maxResidual: globalMaxResidual,
      iterations: totalIterations,
      entities: solvedEntities,
      redundantConstraintIds,
      conflictingConstraintIds,
      underConstrainedPointIds,
      drivenValues,
    };
  }
}

/** Create SJ Cad's default pure-TypeScript Hybrid Powell Dogleg / LM 2D SketchSolver. */
export function createDoglegSketchSolver(): SketchSolver {
  return new DoglegSketchSolver();
}
