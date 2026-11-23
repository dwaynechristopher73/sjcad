import type {
  SketchConstraint,
  SketchConstraintId,
  SketchEntity,
  SketchPointId,
} from '../sketch-schema.js';
import {
  compileSketchSystem,
  evaluateDrivenValues,
  type CompiledEquation,
  type CompiledSketchSystem,
} from './constraints.js';
import { computeColumnPivotedQr, computeSvd, solveSpdCholesky } from './linear-algebra.js';
import type {
  SketchDragTarget,
  SketchSolveOptions,
  SketchSolver,
  SketchSolveResult,
  SketchSolveStatus,
} from './sketch-solver.js';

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

function applyNullspaceDrag(
  system: CompiledSketchSystem,
  components: readonly SolverComponent[],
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

    const evaluator = new ComponentEvaluator(comp, xFull);
    const r = new Float64Array(mc);
    const jMat = new Float64Array(mc * nc);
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
      evaluator.evaluate(xLocal, r, jMat);
      const svd = computeSvd(jMat, mc, nc, { fullU: false, fullV: true });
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

        const corr = solveComponent(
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
  constraints: readonly SketchConstraint[],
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

function materializeSolvedEntities(
  system: CompiledSketchSystem,
  xFull: Float64Array,
): readonly SketchEntity[] {
  return system.entities.map((entity): SketchEntity => {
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
    }
  });
}

class DoglegSketchSolver implements SketchSolver {
  solve(
    entities: readonly SketchEntity[],
    constraints: readonly SketchConstraint[],
    options: SketchSolveOptions,
  ): SketchSolveResult {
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

      for (let j = 0; j < nc; j++) {
        xFull[comp.varIndices[j]!] = xLocal[j]!;
      }
    }

    // 2. If interactive drag target is active, run step-subdivided nullspace continuation drag.
    if (options.dragTarget !== undefined) {
      totalIterations += applyNullspaceDrag(
        system,
        components,
        xFull,
        options.dragTarget,
        solverTol,
        stopTol,
        minRadius,
        maxIterations,
      );
    }

    // 3. Exact SVD / Column-Pivoted QR diagnostics across all connected components.
    let totalRank = 0;
    let totalDof = 0;
    let globalMaxResidual = 0;
    let hasLeftNullspaceConflict = false;

    const varNullNormSq = new Float64Array(n);
    const redundantSet = new Set<SketchConstraintId>();
    const conflictingSet = new Set<SketchConstraintId>();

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

    const solvedEntities = materializeSolvedEntities(system, xFull);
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
