/**
 * Compact pure-TS `THREE.BufferGeometry` builders replacing 7 preview-only Three.js geometry
 * classes (`BoxGeometry`, `SphereGeometry`, `ShapeGeometry`, `ExtrudeGeometry`, `LatheGeometry`,
 * `WireframeGeometry`, `ArrowHelper`) + `Shape`/`Path` (ADR 017 / Analysis A3 Lever `1B`).
 */

import * as THREE from 'three';

export interface Vec2Point {
  readonly x: number;
  readonly y: number;
}

function signedArea2D(pts: readonly Vec2Point[]): number {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) {
    const p = pts[i]!;
    const q = pts[(i + 1) % n]!;
    a += p.x * q.y - q.x * p.y;
  }
  return a * 0.5;
}

function cross2(a: Vec2Point, b: Vec2Point, c: Vec2Point): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function pointInTri2D(p: Vec2Point, a: Vec2Point, b: Vec2Point, c: Vec2Point): boolean {
  const c1 = cross2(a, b, p);
  const c2 = cross2(b, c, p);
  const c3 = cross2(c, a, p);
  return c1 >= -1e-12 && c2 >= -1e-12 && c3 >= -1e-12;
}

function normalizeWinding(pts: readonly Vec2Point[], wantCcw: boolean): Vec2Point[] {
  const area = signedArea2D(pts);
  const isCcw = area >= 0;
  return isCcw === wantCcw ? pts.slice() : pts.slice().reverse();
}

/** Merge CW hole loops into a CCW outer loop using rightmost-vertex visibility bridges. */
function mergeHolesIntoPolygon(
  outerLoop: readonly Vec2Point[],
  holeLoops: readonly (readonly Vec2Point[])[],
): Vec2Point[] {
  let poly = normalizeWinding(outerLoop, true);
  if (holeLoops.length === 0) return poly;

  const holes = holeLoops
    .filter((h) => h.length >= 3)
    .map((h) => {
      const cw = normalizeWinding(h, false);
      let maxIdx = 0;
      for (let i = 1; i < cw.length; i++) {
        if (cw[i]!.x > cw[maxIdx]!.x) maxIdx = i;
      }
      return { pts: cw, maxIdx, maxX: cw[maxIdx]!.x };
    })
    .sort((a, b) => b.maxX - a.maxX);

  for (const hole of holes) {
    const m = hole.pts[hole.maxIdx]!;
    let bestT = Infinity;
    let bestEdgeIdx = -1;
    let bestX = Infinity;

    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      if ((a.y <= m.y && b.y > m.y) || (b.y <= m.y && a.y > m.y)) {
        const t = (m.y - a.y) / (b.y - a.y);
        const ix = a.x + t * (b.x - a.x);
        if (ix >= m.x - 1e-9 && ix < bestX) {
          bestX = ix;
          bestT = ix - m.x;
          bestEdgeIdx = i;
        }
      }
    }

    let bridgeIdx = 0;
    if (bestEdgeIdx >= 0 && Number.isFinite(bestT)) {
      const a = poly[bestEdgeIdx]!;
      const b = poly[(bestEdgeIdx + 1) % poly.length]!;
      const pIdx = a.x >= b.x ? bestEdgeIdx : (bestEdgeIdx + 1) % poly.length;
      const p = poly[pIdx]!;
      const hitPt: Vec2Point = { x: bestX, y: m.y };
      bridgeIdx = pIdx;
      let bestAngle = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const v = poly[i]!;
        if (v.x < m.x - 1e-9) continue;
        if (i === pIdx) continue;
        const prev = poly[(i + poly.length - 1) % poly.length]!;
        const next = poly[(i + 1) % poly.length]!;
        if (cross2(prev, v, next) >= 0) continue; // only reflex vertices can block
        const inTri =
          p.y >= m.y
            ? pointInTri2D(v, m, hitPt, p)
            : pointInTri2D(v, m, p, hitPt);
        if (inTri) {
          const ang = Math.abs(Math.atan2(v.y - m.y, v.x - m.x));
          if (ang < bestAngle) {
            bestAngle = ang;
            bridgeIdx = i;
          }
        }
      }
    } else {
      let minDist = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const d = Math.hypot(poly[i]!.x - m.x, poly[i]!.y - m.y);
        if (d < minDist) {
          minDist = d;
          bridgeIdx = i;
        }
      }
    }

    const rotatedHole: Vec2Point[] = [];
    for (let k = 0; k < hole.pts.length; k++) {
      rotatedHole.push(hole.pts[(hole.maxIdx + k) % hole.pts.length]!);
    }
    poly = [
      ...poly.slice(0, bridgeIdx + 1),
      ...rotatedHole,
      m,
      poly[bridgeIdx]!,
      ...poly.slice(bridgeIdx + 1),
    ];
  }
  return poly;
}

/** Ear-clipping triangulation of a simple (possibly concave, holed) 2D polygon. */
export function triangulatePolygon2D(
  outerLoop: readonly Vec2Point[],
  holeLoops: readonly (readonly Vec2Point[])[] = [],
): { readonly vertices: readonly Vec2Point[]; readonly indices: readonly number[] } {
  const verts = mergeHolesIntoPolygon(outerLoop, holeLoops);
  const n = verts.length;
  if (n < 3) return { vertices: verts, indices: [] };

  const active: number[] = [];
  for (let i = 0; i < n; i++) active.push(i);
  const indices: number[] = [];

  let guard = n * n + 8;
  while (active.length > 3 && guard-- > 0) {
    const m = active.length;
    let clipped = false;
    for (let i = 0; i < m; i++) {
      const iPrev = active[(i + m - 1) % m]!;
      const iCurr = active[i]!;
      const iNext = active[(i + 1) % m]!;
      const a = verts[iPrev]!;
      const b = verts[iCurr]!;
      const c = verts[iNext]!;
      if (cross2(a, b, c) <= 1e-12) continue;

      let containsOther = false;
      for (let j = 0; j < m; j++) {
        const idx = active[j]!;
        if (idx === iPrev || idx === iCurr || idx === iNext) continue;
        const pt = verts[idx]!;
        // Skip duplicate bridge vertices coinciding with triangle corners
        if (
          (Math.abs(pt.x - a.x) < 1e-11 && Math.abs(pt.y - a.y) < 1e-11) ||
          (Math.abs(pt.x - b.x) < 1e-11 && Math.abs(pt.y - b.y) < 1e-11) ||
          (Math.abs(pt.x - c.x) < 1e-11 && Math.abs(pt.y - c.y) < 1e-11)
        ) {
          continue;
        }
        if (pointInTri2D(pt, a, b, c)) {
          containsOther = true;
          break;
        }
      }
      if (!containsOther) {
        indices.push(iPrev, iCurr, iNext);
        active.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) {
      // Degenerate/collinear fallback: clip best non-negative-area ear to guarantee termination
      let best = 0;
      let bestArea = -Infinity;
      for (let i = 0; i < m; i++) {
        const ar = cross2(
          verts[active[(i + m - 1) % m]!]!,
          verts[active[i]!]!,
          verts[active[(i + 1) % m]!]!,
        );
        if (ar > bestArea) {
          bestArea = ar;
          best = i;
        }
      }
      indices.push(active[(best + m - 1) % m]!, active[best]!, active[(best + 1) % m]!);
      active.splice(best, 1);
    }
  }

  if (active.length === 3) {
    indices.push(active[0]!, active[1]!, active[2]!);
  }
  return { vertices: verts, indices };
}

/** Pure-TS centered box `BufferGeometry` with sharp per-face normals (`BoxGeometry` replacement). */
export function createBoxPreviewGeometry(
  width: number,
  depth: number,
  height: number,
): THREE.BufferGeometry {
  const hx = width * 0.5;
  const hy = depth * 0.5;
  const hz = height * 0.5;
  const faces: readonly { readonly n: readonly [number, number, number]; readonly q: readonly (readonly [number, number, number])[] }[] = [
    { n: [1, 0, 0], q: [[hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [hx, -hy, hz]] },
    { n: [-1, 0, 0], q: [[-hx, hy, -hz], [-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz]] },
    { n: [0, 1, 0], q: [[hx, hy, -hz], [-hx, hy, -hz], [-hx, hy, hz], [hx, hy, hz]] },
    { n: [0, -1, 0], q: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    { n: [0, 0, 1], q: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
    { n: [0, 0, -1], q: [[-hx, hy, -hz], [hx, hy, -hz], [hx, -hy, -hz], [-hx, -hy, -hz]] },
  ];
  const positions = new Float32Array(72);
  const normals = new Float32Array(72);
  const indices: number[] = [];
  let vi = 0;
  for (const f of faces) {
    const base = vi;
    for (const p of f.q) {
      positions[vi * 3] = p[0];
      positions[vi * 3 + 1] = p[1];
      positions[vi * 3 + 2] = p[2];
      normals[vi * 3] = f.n[0];
      normals[vi * 3 + 1] = f.n[1];
      normals[vi * 3 + 2] = f.n[2];
      vi++;
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geom.setIndex(indices);
  return geom;
}

/** Pure-TS UV sphere `BufferGeometry` (`SphereGeometry` replacement). */
export function createSpherePreviewGeometry(
  radius: number,
  widthSegments = 32,
  heightSegments = 20,
): THREE.BufferGeometry {
  const ws = Math.max(3, Math.floor(widthSegments));
  const hs = Math.max(2, Math.floor(heightSegments));
  const vertCount = (hs + 1) * (ws + 1);
  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const indices: number[] = [];

  let ptr = 0;
  for (let iy = 0; iy <= hs; iy++) {
    const theta = (iy / hs) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let ix = 0; ix <= ws; ix++) {
      const phi = (ix / ws) * Math.PI * 2;
      const nx = -Math.cos(phi) * sinT;
      const ny = cosT;
      const nz = Math.sin(phi) * sinT;
      positions[ptr] = radius * nx;
      positions[ptr + 1] = radius * ny;
      positions[ptr + 2] = radius * nz;
      normals[ptr] = nx;
      normals[ptr + 1] = ny;
      normals[ptr + 2] = nz;
      ptr += 3;
    }
  }

  const stride = ws + 1;
  for (let iy = 0; iy < hs; iy++) {
    for (let ix = 0; ix < ws; ix++) {
      const a = iy * stride + ix + 1;
      const b = iy * stride + ix;
      const c = (iy + 1) * stride + ix;
      const d = (iy + 1) * stride + ix + 1;
      if (iy !== 0) indices.push(a, b, d);
      if (iy !== hs - 1) indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geom.setIndex(indices);
  return geom;
}

/** Pure-TS planar 2D profile `BufferGeometry` on `z = 0` (`ShapeGeometry` replacement). */
export function createShapePreviewGeometry(
  outerLoop: readonly Vec2Point[],
  holeLoops: readonly (readonly Vec2Point[])[] = [],
): THREE.BufferGeometry {
  const { vertices, indices } = triangulatePolygon2D(outerLoop, holeLoops);
  const positions = new Float32Array(vertices.length * 3);
  const normals = new Float32Array(vertices.length * 3);
  for (let i = 0; i < vertices.length; i++) {
    const p = vertices[i]!;
    positions[i * 3] = p.x;
    positions[i * 3 + 1] = p.y;
    positions[i * 3 + 2] = 0;
    normals[i * 3 + 2] = 1;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geom.setIndex(indices.slice());
  return geom;
}

/** Pure-TS extruded prism `BufferGeometry` along `+Z` from `0` to `depth` (`ExtrudeGeometry` replacement). */
export function createExtrudePreviewGeometry(
  outerLoop: readonly Vec2Point[],
  holeLoops: readonly (readonly Vec2Point[])[],
  depth: number,
): THREE.BufferGeometry {
  const { vertices, indices } = triangulatePolygon2D(outerLoop, holeLoops);
  const pos: number[] = [];
  const norm: number[] = [];
  const outIdx: number[] = [];

  // Bottom cap (z = 0, normal -Z)
  const botBase = 0;
  for (const p of vertices) {
    pos.push(p.x, p.y, 0);
    norm.push(0, 0, -1);
  }
  for (let i = 0; i < indices.length; i += 3) {
    outIdx.push(botBase + indices[i]!, botBase + indices[i + 2]!, botBase + indices[i + 1]!);
  }

  // Top cap (z = depth, normal +Z)
  const topBase = vertices.length;
  for (const p of vertices) {
    pos.push(p.x, p.y, depth);
    norm.push(0, 0, 1);
  }
  for (let i = 0; i < indices.length; i += 3) {
    outIdx.push(topBase + indices[i]!, topBase + indices[i + 1]!, topBase + indices[i + 2]!);
  }

  // Side walls for outer CCW loop and CW hole loops
  const wallLoops: readonly (readonly Vec2Point[])[] = [
    normalizeWinding(outerLoop, true),
    ...holeLoops.filter((h) => h.length >= 3).map((h) => normalizeWinding(h, false)),
  ];
  for (const loop of wallLoops) {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i]!;
      const b = loop[(i + 1) % loop.length]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-9) continue;
      const nx = dy / len;
      const ny = -dx / len;
      const base = pos.length / 3;
      pos.push(a.x, a.y, 0, b.x, b.y, 0, b.x, b.y, depth, a.x, a.y, depth);
      norm.push(nx, ny, 0, nx, ny, 0, nx, ny, 0, nx, ny, 0);
      outIdx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geom.setIndex(outIdx);
  return geom;
}

/** Pure-TS lathe surface of revolution around +Y (`LatheGeometry` replacement matching Three.js convention). */
export function createLathePreviewGeometry(
  points: readonly Vec2Point[],
  segments: number,
  phiStart: number,
  phiLength: number,
): THREE.BufferGeometry {
  const segs = Math.max(3, Math.floor(segments));
  const nPts = points.length;
  const positions = new Float32Array((segs + 1) * nPts * 3);
  const indices: number[] = [];

  let ptr = 0;
  for (let i = 0; i <= segs; i++) {
    const phi = phiStart + (i / segs) * phiLength;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);
    for (let j = 0; j < nPts; j++) {
      const p = points[j]!;
      positions[ptr++] = p.x * sinP;
      positions[ptr++] = p.y;
      positions[ptr++] = p.x * cosP;
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < nPts - 1; j++) {
      const a = i * nPts + j;
      const b = (i + 1) * nPts + j;
      const c = (i + 1) * nPts + (j + 1);
      const d = i * nPts + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/** Pure-TS triangle wireframe edge extractor (`WireframeGeometry` replacement). */
export function createWireframePreviewGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const posAttr = source.getAttribute('position');
  const out: number[] = [];
  if (posAttr === undefined) {
    const empty = new THREE.BufferGeometry();
    empty.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    return empty;
  }

  const seen = new Set<string>();
  const addEdge = (i0: number, i1: number): void => {
    const x0 = posAttr.getX(i0);
    const y0 = posAttr.getY(i0);
    const z0 = posAttr.getZ(i0);
    const x1 = posAttr.getX(i1);
    const y1 = posAttr.getY(i1);
    const z1 = posAttr.getZ(i1);
    const k0 = `${x0.toFixed(4)},${y0.toFixed(4)},${z0.toFixed(4)}`;
    const k1 = `${x1.toFixed(4)},${y1.toFixed(4)},${z1.toFixed(4)}`;
    const key = k0 < k1 ? `${k0}|${k1}` : `${k1}|${k0}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(x0, y0, z0, x1, y1, z1);
  };

  const idx = source.getIndex();
  if (idx !== null) {
    for (let i = 0; i + 2 < idx.count; i += 3) {
      const a = idx.getX(i);
      const b = idx.getX(i + 1);
      const c = idx.getX(i + 2);
      addEdge(a, b);
      addEdge(b, c);
      addEdge(c, a);
    }
  } else {
    for (let i = 0; i + 2 < posAttr.count; i += 3) {
      addEdge(i, i + 1);
      addEdge(i + 1, i + 2);
      addEdge(i + 2, i);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return geom;
}

/** Pure-TS centered XY quad `BufferGeometry` (`PlaneGeometry` replacement). */
export function createPlanePreviewGeometry(width: number, height: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-hw, hh, 0, hw, hh, 0, -hw, -hh, 0, hw, -hh, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setIndex([0, 2, 1, 2, 3, 1]);
  return g;
}

/** Pure-TS Y-aligned capped frustum/cylinder/cone `BufferGeometry` (`CylinderGeometry`/`ConeGeometry` replacement). */
export function createCylinderPreviewGeometry(
  rTop: number,
  rBot: number,
  height: number,
  radialSegments = 16,
): THREE.BufferGeometry {
  const segs = Math.max(3, Math.floor(radialSegments));
  const hh = height * 0.5;
  const pos: number[] = [];
  const norm: number[] = [];
  const idx: number[] = [];
  const slope = (rBot - rTop) / (height || 1);
  for (let iy = 0; iy <= 1; iy++) {
    const y = iy === 0 ? hh : -hh;
    const r = iy === 0 ? rTop : rBot;
    for (let ix = 0; ix <= segs; ix++) {
      const th = (ix / segs) * Math.PI * 2;
      const s = Math.sin(th);
      const c = Math.cos(th);
      const nl = Math.hypot(s, slope, c) || 1;
      pos.push(r * s, y, r * c);
      norm.push(s / nl, slope / nl, c / nl);
    }
  }
  const st = segs + 1;
  for (let ix = 0; ix < segs; ix++) idx.push(ix, st + ix, ix + 1, st + ix, st + ix + 1, ix + 1);
  for (const [top, r] of [[true, rTop], [false, rBot]] as const) {
    if (r <= 0) continue;
    const y = top ? hh : -hh;
    const ny = top ? 1 : -1;
    const ci = pos.length / 3;
    pos.push(0, y, 0);
    norm.push(0, ny, 0);
    for (let ix = 0; ix <= segs; ix++) {
      const th = (ix / segs) * Math.PI * 2;
      pos.push(r * Math.sin(th), y, r * Math.cos(th));
      norm.push(0, ny, 0);
    }
    for (let ix = 0; ix < segs; ix++) {
      idx.push(top ? ci + 1 + ix : ci + 2 + ix, top ? ci + 2 + ix : ci + 1 + ix, ci);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setIndex(idx);
  return g;
}

/**
 * Pure-TS 3D pull-direction arrow (`ArrowHelper` replacement preserving exact Three.js
 * `ArrowHelper` line + 5-sided cone geometry, orientation quaternion, and un-tonemapped color).
 */
export function createPullArrowGroup(
  dir: THREE.Vector3,
  origin: THREE.Vector3,
  length: number,
  color: number,
  headLength: number,
  headWidth: number,
): THREE.Group {
  const group = new THREE.Group();
  group.position.copy(origin);

  if (dir.y > 0.99999) {
    group.quaternion.set(0, 0, 0, 1);
  } else if (dir.y < -0.99999) {
    group.quaternion.set(1, 0, 0, 0);
  } else {
    const axis = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
    group.quaternion.setFromAxisAngle(axis, Math.acos(dir.y));
  }

  const lineGeom = new THREE.BufferGeometry();
  lineGeom.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 0], 3));
  const line = new THREE.Line(lineGeom, new THREE.LineBasicMaterial({ color, toneMapped: false }));
  line.scale.set(1, Math.max(0.0001, length - headLength), 1);
  line.updateMatrix();
  line.matrixAutoUpdate = false;
  group.add(line);

  const coneGeom = createCylinderPreviewGeometry(0, 0.5, 1, 5);
  coneGeom.translate(0, -0.5, 0);
  const cone = new THREE.Mesh(coneGeom, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
  cone.scale.set(headWidth, headLength, headWidth);
  cone.position.y = length;
  cone.updateMatrix();
  cone.matrixAutoUpdate = false;
  group.add(cone);

  return group;
}
