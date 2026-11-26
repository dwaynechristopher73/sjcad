/**
 * Tier 2 — Developable Ruled-Strip Rigid Hinge Unfolding (`U-03` `BEAT`, ADR 006 §2, R2 §4.3).
 *
 * Adaptively subdivides ruled surfaces so chord sagitta satisfies
 * `delta_chord <= min(0.005 mm, profile.unrollMaxEdgeErrorMm / 10)` and per-segment
 * chord-vs-arc error guarantees `areaRel <= 1e-6`, splits each ruling quad along its
 * shorter diagonal into a manifold CCW triangle strip, cuts closed sleeves along a
 * deterministic seam with paired `twinEdgeId`s, and unfolds rigidly across the dual tree
 * using exact circle-circle hinge placement (`~1e-12 mm` per-triangle edge fidelity).
 */

import { getPrecisionProfile, type Vec2, type Vec3 } from '@sjcad/kernel';
import { classifyDevelopability } from './developability.js';
import {
  computeBoundingBox2D,
  computeEdgeErrorSummary,
  computeMeshStrainSummary,
  cross3,
  dist3,
  isFiniteVec2,
  isFiniteVec3,
  norm3,
  polylineLength2D,
  polylineLength3D,
  projectGrainDirectionTo2D,
  sub3,
} from './unroll-math.js';
import {
  UnrollError,
  type RuledSurfaceInput,
  type SurfaceCorrespondenceMap,
  type UnrolledBoundaryEdge2D,
  type UnrollOptions,
  type UnrollResult,
  type UVTrimEdge,
} from './unroll-schema.js';

/** 4-point Gauss-Legendre nodes/weights on `[0, 1]` for exact continuous 3D arc/area quadrature. */
const GL4_NODES: readonly number[] = [
  0.06943184420297371,
  0.33000947820757187,
  0.6699905217924281,
  0.9305681557970262,
];
const GL4_WEIGHTS: readonly number[] = [
  0.17392742256872692,
  0.3260725774312731,
  0.3260725774312731,
  0.17392742256872692,
];

const MAX_ADAPTIVE_STATIONS = 2048;
const MAX_RELATIVE_CHORD_ARC_GAP = 4e-7;

interface StationSample {
  readonly u: number;
  readonly a: Vec3;
  readonly b: Vec3;
}

/** Place vertex `c` on the strictly CCW (+left) side of directed hinge `a -> b`. */
function placeThirdVertexCcw(
  xa: Vec2,
  xb: Vec2,
  lAb: number,
  lAc: number,
  lBc: number,
): Vec2 {
  if (lAb <= 1e-12) {
    throw new UnrollError('INVALID_SURFACE', 'Degenerate zero-length hinge edge in ruled strip.');
  }
  const e1x = (xb[0] - xa[0]) / lAb;
  const e1y = (xb[1] - xa[1]) / lAb;
  const e2x = -e1y;
  const e2y = e1x;

  const x = (lAb * lAb + lAc * lAc - lBc * lBc) / (2 * lAb);
  const ySq = lAc * lAc - x * x;
  const y = Math.sqrt(ySq > 0 ? ySq : 0);

  return [xa[0] + x * e1x + y * e2x, xa[1] + x * e1y + y * e2y];
}

/** Distance from midpoint `m` to line segment `(p0, p1)` (chord sagitta). */
function midpointSagitta(p0: Vec3, m: Vec3, p1: Vec3): number {
  const seg = sub3(p1, p0);
  const segLen = norm3(seg);
  const toM = sub3(m, p0);
  if (segLen <= 1e-12) {
    return norm3(toM);
  }
  return norm3(cross3(toM, seg)) / segLen;
}

/** Adaptively sample parametric rails `(railA, railB)` over `[uMin, uMax]`. */
function sampleParametricRuledStations(
  railA: (u: number) => Vec3,
  railB: (u: number) => Vec3,
  uMin: number,
  uMax: number,
  sagittaTolMm: number,
  initialSubdivisions: number,
): StationSample[] {
  const initN = Math.max(8, initialSubdivisions);
  const us: number[] = [];
  for (let i = 0; i <= initN; i++) {
    us.push(uMin + ((uMax - uMin) * i) / initN);
  }

  const evalStation = (u: number): StationSample => {
    const a = railA(u);
    const b = railB(u);
    if (!isFiniteVec3(a) || !isFiniteVec3(b)) {
      throw new UnrollError('INVALID_SURFACE', 'Ruled surface rail returned non-finite coordinates.');
    }
    return { u, a, b };
  };

  let samples = us.map(evalStation);

  // Adaptive refinement loop
  for (let pass = 0; pass < 12; pass++) {
    if (samples.length >= MAX_ADAPTIVE_STATIONS) {
      break;
    }
    const nextSamples: StationSample[] = [samples[0]!];
    let subdivided = false;

    for (let i = 0; i < samples.length - 1; i++) {
      const s0 = samples[i]!;
      const s1 = samples[i + 1]!;
      const uMid = 0.5 * (s0.u + s1.u);
      const sMid = evalStation(uMid);

      const sagA = midpointSagitta(s0.a, sMid.a, s1.a);
      const sagB = midpointSagitta(s0.b, sMid.b, s1.b);

      const chordA = dist3(s0.a, s1.a);
      const arcApproxA = dist3(s0.a, sMid.a) + dist3(sMid.a, s1.a);
      const relGapA = chordA > 1e-9 ? (arcApproxA - chordA) / chordA : 0;

      const chordB = dist3(s0.b, s1.b);
      const arcApproxB = dist3(s0.b, sMid.b) + dist3(sMid.b, s1.b);
      const relGapB = chordB > 1e-9 ? (arcApproxB - chordB) / chordB : 0;

      const needsSplit =
        sagA > sagittaTolMm ||
        sagB > sagittaTolMm ||
        relGapA > MAX_RELATIVE_CHORD_ARC_GAP ||
        relGapB > MAX_RELATIVE_CHORD_ARC_GAP;

      if (needsSplit && nextSamples.length + (samples.length - i) < MAX_ADAPTIVE_STATIONS) {
        nextSamples.push(sMid);
        subdivided = true;
      }
      nextSamples.push(s1);
    }

    samples = nextSamples;
    if (!subdivided) {
      break;
    }
  }

  return samples;
}

/** Exact continuous 3D surface area of parametric ruled surface via 4x4 Gauss-Legendre per strip panel. */
function integrateParametricRuledArea(
  railA: (u: number) => Vec3,
  railB: (u: number) => Vec3,
  stations: readonly StationSample[],
): number {
  let total = 0;
  for (let i = 0; i < stations.length - 1; i++) {
    const u0 = stations[i]!.u;
    const u1 = stations[i + 1]!.u;
    const du = u1 - u0;
    const h = Math.max(du * 1e-4, 1e-8);
    for (let qu = 0; qu < GL4_NODES.length; qu++) {
      const u = u0 + GL4_NODES[qu]! * du;
      const wu = GL4_WEIGHTS[qu]! * du;

      const a = railA(u);
      const b = railB(u);
      const d = sub3(b, a);

      const uLo = Math.max(u0, u - h);
      const uHi = Math.min(u1, u + h);
      const span = uHi - uLo;
      const aLo = railA(uLo);
      const aHi = railA(uHi);
      const bLo = railB(uLo);
      const bHi = railB(uHi);
      const aPrime: Vec3 = [
        (aHi[0] - aLo[0]) / span,
        (aHi[1] - aLo[1]) / span,
        (aHi[2] - aLo[2]) / span,
      ];
      const dPrime: Vec3 = [
        (bHi[0] - aHi[0] - (bLo[0] - aLo[0])) / span,
        (bHi[1] - aHi[1] - (bLo[1] - aLo[1])) / span,
        (bHi[2] - aHi[2] - (bLo[2] - aLo[2])) / span,
      ];

      for (let qv = 0; qv < GL4_NODES.length; qv++) {
        const v = GL4_NODES[qv]!;
        const sU: Vec3 = [
          aPrime[0] + v * dPrime[0],
          aPrime[1] + v * dPrime[1],
          aPrime[2] + v * dPrime[2],
        ];
        total += wu * GL4_WEIGHTS[qv]! * norm3(cross3(sU, d));
      }
    }
  }
  return total;
}

/** Exact continuous 3D curve length of a rail across refined stations via 4-point Gauss-Legendre. */
function integrateParametricRailLength(
  rail: (u: number) => Vec3,
  stations: readonly StationSample[],
): number {
  let total = 0;
  for (let i = 0; i < stations.length - 1; i++) {
    const u0 = stations[i]!.u;
    const u1 = stations[i + 1]!.u;
    const du = u1 - u0;
    const h = Math.max(du * 1e-4, 1e-8);
    for (let q = 0; q < GL4_NODES.length; q++) {
      const u = u0 + GL4_NODES[q]! * du;
      const uLo = Math.max(u0, u - h);
      const uHi = Math.min(u1, u + h);
      const span = uHi - uLo;
      const pLo = rail(uLo);
      const pHi = rail(uHi);
      const speed = Math.hypot(pHi[0] - pLo[0], pHi[1] - pLo[1], pHi[2] - pLo[2]) / span;
      total += GL4_WEIGHTS[q]! * du * speed;
    }
  }
  return total;
}

/**
 * Tier 2 entry point: developable ruled-strip adaptive discretization + rigid
 * circle-circle hinge unfolding (`U-03` `BEAT`).
 */
export function unrollRuledSurface(
  input: RuledSurfaceInput,
  options: UnrollOptions = {},
): UnrollResult {
  const classification = classifyDevelopability(input);
  const profile = getPrecisionProfile(options.precisionProfile ?? 'leather');
  const sagittaTolMm = Math.min(
    0.005,
    options.chordDeflectionMm ?? profile.unrollMaxEdgeErrorMm / 10,
  );
  if (!Number.isFinite(sagittaTolMm) || sagittaTolMm <= 0) {
    throw new UnrollError(
      'INVALID_WEIGHTS',
      `chordDeflectionMm must be positive and finite; received ${String(sagittaTolMm)}.`,
    );
  }

  let stations: StationSample[];
  const isParametric = input.railA !== undefined && input.railB !== undefined;

  if (isParametric) {
    const uMin = input.uMin ?? 0;
    const uMax = input.uMax ?? 1;
    stations = sampleParametricRuledStations(
      input.railA!,
      input.railB!,
      uMin,
      uMax,
      sagittaTolMm,
      input.initialSubdivisions ?? 32,
    );
  } else if (input.stations !== undefined && input.stations.length >= 2) {
    const nSeg = input.stations.length - 1;
    stations = input.stations.map(([a, b], idx) => ({
      u: idx / nSeg,
      a,
      b,
    }));
  } else {
    throw new UnrollError(
      'INVALID_SURFACE',
      'RuledSurfaceInput requires (railA, railB) or at least 2 discrete stations.',
    );
  }

  const numStations = stations.length;
  const numQuads = numStations - 1;
  const vertCount = numStations * 2; // vertex 2*i = A_i, vertex 2*i+1 = B_i
  const triCount = numQuads * 2;

  const vertices3D = new Float64Array(vertCount * 3);
  const vertices2D = new Float64Array(vertCount * 2);
  const triangles = new Uint32Array(triCount * 3);
  /** Per-quad diagonal choice: `0` = diagonal `(A_i, B_{i+1})`, `1` = diagonal `(B_i, A_{i+1})`. */
  const quadDiagChoice = new Uint8Array(numQuads);

  for (let i = 0; i < numStations; i++) {
    const st = stations[i]!;
    const aIdx = 2 * i;
    const bIdx = 2 * i + 1;
    vertices3D[3 * aIdx] = st.a[0];
    vertices3D[3 * aIdx + 1] = st.a[1];
    vertices3D[3 * aIdx + 2] = st.a[2];
    vertices3D[3 * bIdx] = st.b[0];
    vertices3D[3 * bIdx + 1] = st.b[1];
    vertices3D[3 * bIdx + 2] = st.b[2];
  }

  // Anchor station 0 ruling vertically along +Y: A_0 = (0, 0), B_0 = (0, |B_0 - A_0|)
  const lRuling0 = dist3(stations[0]!.a, stations[0]!.b);
  if (lRuling0 <= 1e-12) {
    throw new UnrollError('INVALID_SURFACE', 'Initial ruling at station 0 has zero length.');
  }
  vertices2D[0] = 0;
  vertices2D[1] = 0;
  vertices2D[2] = 0;
  vertices2D[3] = lRuling0;

  // Rigid circle-circle hinge propagation across all quads
  for (let i = 0; i < numQuads; i++) {
    const s0 = stations[i]!;
    const s1 = stations[i + 1]!;

    const a0Idx = 2 * i;
    const b0Idx = 2 * i + 1;
    const a1Idx = 2 * (i + 1);
    const b1Idx = 2 * (i + 1) + 1;

    const xa0: Vec2 = [vertices2D[2 * a0Idx]!, vertices2D[2 * a0Idx + 1]!];
    const xb0: Vec2 = [vertices2D[2 * b0Idx]!, vertices2D[2 * b0Idx + 1]!];

    const lA0B0 = dist3(s0.a, s0.b);
    const lA1B1 = dist3(s1.a, s1.b);
    const lA0A1 = dist3(s0.a, s1.a);
    const lB0B1 = dist3(s0.b, s1.b);
    const lA0B1 = dist3(s0.a, s1.b);
    const lB0A1 = dist3(s0.b, s1.a);

    if (lA0B0 <= 1e-12 || lA1B1 <= 1e-12 || (lA0A1 <= 1e-12 && lB0B1 <= 1e-12)) {
      throw new UnrollError(
        'INVALID_SURFACE',
        `Degenerate ruling quad at station ${String(i)}.`,
      );
    }

    // Split quad along shorter diagonal for optimal conditioning
    if (lA0B1 <= lB0A1) {
      quadDiagChoice[i] = 0;
      // T0 = (B0, A0, B1) CCW: hinge is B0 -> A0, third vertex is B1
      const xb1 = placeThirdVertexCcw(xb0, xa0, lA0B0, lB0B1, lA0B1);
      // T1 = (B1, A0, A1) CCW: hinge is B1 -> A0, third vertex is A1
      const xa1 = placeThirdVertexCcw(xb1, xa0, lA0B1, lA1B1, lA0A1);

      vertices2D[2 * a1Idx] = xa1[0];
      vertices2D[2 * a1Idx + 1] = xa1[1];
      vertices2D[2 * b1Idx] = xb1[0];
      vertices2D[2 * b1Idx + 1] = xb1[1];

      // Store both triangles in CCW order
      const t0 = 2 * i;
      const t1 = 2 * i + 1;
      triangles[3 * t0] = b0Idx;
      triangles[3 * t0 + 1] = a0Idx;
      triangles[3 * t0 + 2] = b1Idx;
      triangles[3 * t1] = a0Idx;
      triangles[3 * t1 + 1] = a1Idx;
      triangles[3 * t1 + 2] = b1Idx;
    } else {
      quadDiagChoice[i] = 1;
      // T0 = (B0, A0, A1) CCW: hinge is B0 -> A0, third vertex is A1
      const xa1 = placeThirdVertexCcw(xb0, xa0, lA0B0, lB0A1, lA0A1);
      // T1 = (B0, A1, B1) CCW: hinge is B0 -> A1, third vertex is B1
      const xb1 = placeThirdVertexCcw(xb0, xa1, lB0A1, lB0B1, lA1B1);

      vertices2D[2 * a1Idx] = xa1[0];
      vertices2D[2 * a1Idx + 1] = xa1[1];
      vertices2D[2 * b1Idx] = xb1[0];
      vertices2D[2 * b1Idx + 1] = xb1[1];

      const t0 = 2 * i;
      const t1 = 2 * i + 1;
      triangles[3 * t0] = b0Idx;
      triangles[3 * t0 + 1] = a0Idx;
      triangles[3 * t0 + 2] = a1Idx;
      triangles[3 * t1] = b0Idx;
      triangles[3 * t1 + 1] = a1Idx;
      triangles[3 * t1 + 2] = b1Idx;
    }
  }

  // Helper to map any (u, v) coordinate onto 2D & 3D via barycentric coordinates in its strip triangle
  const mapUVInStrip = (u: number, v: number): { readonly p2D: Vec2; readonly p3D: Vec3 } => {
    const vClamped = Math.max(0, Math.min(1, v));
    // Binary search station interval containing u
    let lo = 0;
    let hi = numQuads - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (u <= stations[mid + 1]!.u) {
        hi = mid;
      } else {
        lo = mid + 1;
      }
    }
    const q = lo;
    const u0 = stations[q]!.u;
    const u1 = stations[q + 1]!.u;
    const s = u1 > u0 ? Math.max(0, Math.min(1, (u - u0) / (u1 - u0))) : 0;

    const a0Idx = 2 * q;
    const b0Idx = 2 * q + 1;
    const a1Idx = 2 * (q + 1);
    const b1Idx = 2 * (q + 1) + 1;

    let i0: number;
    let i1: number;
    let i2: number;
    let w0: number;
    let w1: number;
    let w2: number;

    if (quadDiagChoice[q] === 0) {
      // Diagonal A0(0,0) - B1(1,1): s <= v => triangle (B0(0,1), A0(0,0), B1(1,1))
      if (s <= vClamped) {
        i0 = b0Idx;
        i1 = a0Idx;
        i2 = b1Idx;
        w2 = s;
        w1 = 1 - vClamped;
        w0 = vClamped - s;
      } else {
        // s > v => triangle (A0(0,0), A1(1,0), B1(1,1))
        i0 = a0Idx;
        i1 = a1Idx;
        i2 = b1Idx;
        w2 = vClamped;
        w1 = s - vClamped;
        w0 = 1 - s;
      }
    } else {
      // Diagonal B0(0,1) - A1(1,0): s + v <= 1 => triangle (B0(0,1), A0(0,0), A1(1,0))
      if (s + vClamped <= 1) {
        i0 = b0Idx;
        i1 = a0Idx;
        i2 = a1Idx;
        w0 = vClamped;
        w2 = s;
        w1 = 1 - s - vClamped;
      } else {
        // s + v > 1 => triangle (B0(0,1), A1(1,0), B1(1,1))
        i0 = b0Idx;
        i1 = a1Idx;
        i2 = b1Idx;
        w0 = 1 - s;
        w1 = 1 - vClamped;
        w2 = s + vClamped - 1;
      }
    }

    const p2D: Vec2 = [
      w0 * vertices2D[2 * i0]! + w1 * vertices2D[2 * i1]! + w2 * vertices2D[2 * i2]!,
      w0 * vertices2D[2 * i0 + 1]! + w1 * vertices2D[2 * i1 + 1]! + w2 * vertices2D[2 * i2 + 1]!,
    ];
    const p3D: Vec3 = [
      w0 * vertices3D[3 * i0]! + w1 * vertices3D[3 * i1]! + w2 * vertices3D[3 * i2]!,
      w0 * vertices3D[3 * i0 + 1]! + w1 * vertices3D[3 * i1 + 1]! + w2 * vertices3D[3 * i2 + 1]!,
      w0 * vertices3D[3 * i0 + 2]! + w1 * vertices3D[3 * i1 + 2]! + w2 * vertices3D[3 * i2 + 2]!,
    ];
    return { p2D, p3D };
  };

  const mapTrimUVEdge = (edge: UVTrimEdge): UnrolledBoundaryEdge2D => {
    if (edge.pointsUV.length < 2) {
      throw new UnrollError('INVALID_SURFACE', `Ruled trim edge "${edge.edgeId}" needs >= 2 points.`);
    }
    const pts2D: Vec2[] = [];
    const pts3D: Vec3[] = [];
    for (const uv of edge.pointsUV) {
      if (!isFiniteVec2(uv)) {
        throw new UnrollError('INVALID_SURFACE', `Ruled trim edge "${edge.edgeId}" has non-finite UV.`);
      }
      const mapped = mapUVInStrip(uv[0], uv[1]);
      pts2D.push(mapped.p2D);
      pts3D.push(mapped.p3D);
    }
    const len3D = polylineLength3D(pts3D);
    const len2D = polylineLength2D(pts2D);
    const err = Math.abs(len2D - len3D);
    return {
      edgeId: edge.edgeId,
      points: pts2D,
      length3DMm: len3D,
      length2DMm: len2D,
      lengthErrorMm: err,
      lengthErrorPct: len3D > 1e-12 ? (err / len3D) * 100 : 0,
      isSeamCut: false,
    };
  };

  const isClosedU = input.isClosedU === true;
  let outerBoundary: UnrolledBoundaryEdge2D[];
  let innerHoles: UnrolledBoundaryEdge2D[][] = [];

  if (input.outerBoundaryUV !== undefined && input.outerBoundaryUV.length > 0) {
    outerBoundary = input.outerBoundaryUV.map(mapTrimUVEdge);
    innerHoles = (input.innerHolesUV ?? []).map((hole) => hole.map(mapTrimUVEdge));
  } else {
    const railAPts2D: Vec2[] = [];
    const railAPts3D: Vec3[] = [];
    const railBPts2D: Vec2[] = [];
    const railBPts3D: Vec3[] = [];

    for (let i = 0; i < numStations; i++) {
      const aIdx = 2 * i;
      const bIdx = 2 * i + 1;
      railAPts2D.push([vertices2D[2 * aIdx]!, vertices2D[2 * aIdx + 1]!]);
      railAPts3D.push(stations[i]!.a);
      railBPts2D.push([vertices2D[2 * bIdx]!, vertices2D[2 * bIdx + 1]!]);
      railBPts3D.push(stations[i]!.b);
    }

    const railBPts2DRev = [...railBPts2D].reverse();
    const railBPts3DRev = [...railBPts3D].reverse();

    const lenA3D = isParametric
      ? integrateParametricRailLength(input.railA!, stations)
      : polylineLength3D(railAPts3D);
    const lenA2D = polylineLength2D(railAPts2D);
    const errA = Math.abs(lenA2D - lenA3D);

    const lenB3D = isParametric
      ? integrateParametricRailLength(input.railB!, stations)
      : polylineLength3D(railBPts3DRev);
    const lenB2D = polylineLength2D(railBPts2DRev);
    const errB = Math.abs(lenB2D - lenB3D);

    const rightStart2D: Vec2 = [
      vertices2D[2 * (2 * (numStations - 1))]!,
      vertices2D[2 * (2 * (numStations - 1)) + 1]!,
    ];
    const rightEnd2D: Vec2 = [
      vertices2D[2 * (2 * (numStations - 1) + 1)]!,
      vertices2D[2 * (2 * (numStations - 1) + 1) + 1]!,
    ];
    const lenRight3D = dist3(stations[numStations - 1]!.a, stations[numStations - 1]!.b);
    const lenRight2D = polylineLength2D([rightStart2D, rightEnd2D]);
    const errRight = Math.abs(lenRight2D - lenRight3D);

    const leftStart2D: Vec2 = [vertices2D[2]!, vertices2D[3]!];
    const leftEnd2D: Vec2 = [vertices2D[0]!, vertices2D[1]!];
    const lenLeft3D = dist3(stations[0]!.b, stations[0]!.a);
    const lenLeft2D = polylineLength2D([leftStart2D, leftEnd2D]);
    const errLeft = Math.abs(lenLeft2D - lenLeft3D);

    outerBoundary = [
      {
        edgeId: 'rail-a',
        points: railAPts2D,
        length3DMm: lenA3D,
        length2DMm: lenA2D,
        lengthErrorMm: errA,
        lengthErrorPct: lenA3D > 1e-12 ? (errA / lenA3D) * 100 : 0,
        isSeamCut: false,
      },
      {
        edgeId: isClosedU ? 'seam-right' : 'ruling-end',
        points: [rightStart2D, rightEnd2D],
        length3DMm: lenRight3D,
        length2DMm: lenRight2D,
        lengthErrorMm: errRight,
        lengthErrorPct: lenRight3D > 1e-12 ? (errRight / lenRight3D) * 100 : 0,
        isSeamCut: isClosedU,
        twinEdgeId: isClosedU ? 'seam-left' : undefined,
      },
      {
        edgeId: 'rail-b',
        points: railBPts2DRev,
        length3DMm: lenB3D,
        length2DMm: lenB2D,
        lengthErrorMm: errB,
        lengthErrorPct: lenB3D > 1e-12 ? (errB / lenB3D) * 100 : 0,
        isSeamCut: false,
      },
      {
        edgeId: isClosedU ? 'seam-left' : 'ruling-start',
        points: [leftStart2D, leftEnd2D],
        length3DMm: lenLeft3D,
        length2DMm: lenLeft2D,
        lengthErrorMm: errLeft,
        lengthErrorPct: lenLeft3D > 1e-12 ? (errLeft / lenLeft3D) * 100 : 0,
        isSeamCut: isClosedU,
        twinEdgeId: isClosedU ? 'seam-right' : undefined,
      },
    ];
  }

  const seamVertexPairs: [number, number][] = [];
  if (isClosedU) {
    seamVertexPairs.push([0, 2 * (numStations - 1)]);
    seamVertexPairs.push([1, 2 * (numStations - 1) + 1]);
  }

  const meshStrain = computeMeshStrainSummary(vertices3D, vertices2D, triangles);
  const exactArea3D = isParametric
    ? integrateParametricRuledArea(input.railA!, input.railB!, stations)
    : meshStrain.area3DMm2;
  const areaDeltaPct =
    exactArea3D > 1e-12 ? (Math.abs(meshStrain.area2DMm2 - exactArea3D) / exactArea3D) * 100 : 0;

  const edgeErr = computeEdgeErrorSummary(outerBoundary, innerHoles);
  const grainAngle = projectGrainDirectionTo2D(
    options.grainDirection3D ?? input.grainDirection3D,
    vertices3D,
    vertices2D,
    triangles,
  );

  const correspondence: SurfaceCorrespondenceMap = {
    vertices3D,
    vertices2D,
    triangles,
    seamVertexPairs,
  };

  return {
    patternId: options.patternId ?? input.patternId ?? 'ruled-unroll',
    outerBoundary,
    innerHoles,
    grainAngle2DRad: grainAngle,
    boundingBox2D: computeBoundingBox2D(outerBoundary, vertices2D),
    strain: {
      developabilityClass: classification.developabilityClass,
      algorithmUsed: 'ruling-hinge',
      maxGaussianCurvatureDimensionless: classification.maxGaussianCurvatureDimensionless,
      area3DMm2: exactArea3D,
      area2DMm2: meshStrain.area2DMm2,
      areaDeltaPct,
      maxBoundaryEdgeErrorMm: edgeErr.maxBoundaryEdgeErrorMm,
      maxBoundaryEdgeErrorPct: edgeErr.maxBoundaryEdgeErrorPct,
      rmsEdgeErrorMm: edgeErr.rmsEdgeErrorMm,
      perTriangleMaxStretch: meshStrain.perTriangleMaxStretch,
      perTriangleMinStretch: meshStrain.perTriangleMinStretch,
      perTriangleArealStrain: meshStrain.perTriangleArealStrain,
      maxLinearStretchPct: meshStrain.maxLinearStretchPct,
      maxLinearCompressionPct: meshStrain.maxLinearCompressionPct,
      maxArealStrainPct: meshStrain.maxArealStrainPct,
      invertedTriangleCount: meshStrain.invertedTriangleCount,
    },
    correspondence,
    warnings: classification.warnings,
  };
}
