import type { BRepKernel, ShapeId, Vec3 } from '../port/brep-kernel.js';
import { getPrecisionProfile } from '../precision/precision-profile.js';
import type { SketchProfileLoop, SketchProfileRegion, SketchProfileSegment } from '../sketch/profile-extractor.js';
import type { SketchPlaneFrame, Vec2 } from '../sketch/sketch-schema.js';
import {
  computeHemParameters,
  computeParentEdgeTangentOffset,
  evaluateSheetMetalDfm,
  resolveBendParametersForFlange,
  type ComputedBendParameters,
  type ComputedHemParameters,
} from './bend-math.js';
import {
  SheetMetalError,
  type BendReliefKind,
  type CornerReliefKind,
  type FlatPatternBendLine,
  type FlatPatternHoleContour,
  type SheetMetalBuildResult,
  type SheetMetalCutoutSpec,
  type SheetMetalEdgeFlangeSpec,
  type SheetMetalFlatPattern,
  type SheetMetalHemSpec,
  type SheetMetalPartSpec,
} from './sheet-metal-schema.js';

interface Frame2D {
  readonly origin: Vec2;
  readonly xAxis: Vec2;
  readonly yAxis: Vec2;
}

interface Frame3D {
  readonly origin: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly normal: Vec3;
}

interface BuiltFlangeNode {
  readonly id: string;
  /** Trimmed CCW polygon of this flange's straight web in its own local 2D frame. */
  readonly trimmedPolygon: readonly Vec2[];
  readonly flatFrame: Frame2D;
  readonly frame3D: Frame3D;
  /** Map from parentEdgeIndex -> child attachment (flange or hem). */
  readonly childByEdge: Map<number, ChildAttachment>;
}

type ChildAttachment =
  | {
      readonly kind: 'flange';
      readonly spec: SheetMetalEdgeFlangeSpec;
      readonly bend: ComputedBendParameters;
      readonly parentEdgeOffsetMm: number;
      readonly webLengthMm: number;
      readonly node: BuiltFlangeNode;
      readonly t1Start: Vec2;
      readonly t1End: Vec2;
      readonly miterStartShiftMm: number;
      readonly miterEndShiftMm: number;
      readonly miterGapMm: number;
    }
  | {
      readonly kind: 'hem';
      readonly spec: SheetMetalHemSpec;
      readonly hem: ComputedHemParameters;
      readonly t1Start: Vec2;
      readonly t1End: Vec2;
    };

function add2(a: Vec2, b: Vec2): Vec2 {
  return [a[0] + b[0], a[1] + b[1]];
}

function sub2(a: Vec2, b: Vec2): Vec2 {
  return [a[0] - b[0], a[1] - b[1]];
}

function scale2(v: Vec2, s: number): Vec2 {
  return [v[0] * s, v[1] * s];
}

function dot2(a: Vec2, b: Vec2): number {
  return a[0] * b[0] + a[1] * b[1];
}

function cross2(a: Vec2, b: Vec2): number {
  return a[0] * b[1] - a[1] * b[0];
}

function len2(v: Vec2): number {
  return Math.hypot(v[0], v[1]);
}

function map2D(frame: Frame2D, local: Vec2): Vec2 {
  return [
    frame.origin[0] + local[0] * frame.xAxis[0] + local[1] * frame.yAxis[0],
    frame.origin[1] + local[0] * frame.xAxis[1] + local[1] * frame.yAxis[1],
  ];
}

function mapDir2D(frame: Frame2D, dir: Vec2): Vec2 {
  return [
    dir[0] * frame.xAxis[0] + dir[1] * frame.yAxis[0],
    dir[0] * frame.xAxis[1] + dir[1] * frame.yAxis[1],
  ];
}

function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function scale3(v: Vec3, s: number): Vec3 {
  return [v[0] * s, v[1] * s, v[2] * s];
}

function normalize3(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]);
  if (l <= 1e-15) return [0, 0, 1];
  return [v[0] / l, v[1] / l, v[2] / l];
}

function mapPoint3D(frame: Frame3D, u: number, v: number, z = 0): Vec3 {
  return [
    frame.origin[0] + u * frame.xAxis[0] + v * frame.yAxis[0] + z * frame.normal[0],
    frame.origin[1] + u * frame.xAxis[1] + v * frame.yAxis[1] + z * frame.normal[1],
    frame.origin[2] + u * frame.xAxis[2] + v * frame.yAxis[2] + z * frame.normal[2],
  ];
}

function mapDir3D(frame: Frame3D, du: number, dv: number, dz = 0): Vec3 {
  return normalize3([
    du * frame.xAxis[0] + dv * frame.yAxis[0] + dz * frame.normal[0],
    du * frame.xAxis[1] + dv * frame.yAxis[1] + dz * frame.normal[1],
    du * frame.xAxis[2] + dv * frame.yAxis[2] + dz * frame.normal[2],
  ]);
}

function signedArea2D(poly: readonly Vec2[]): number {
  let sum = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return 0.5 * sum;
}

function validatePolygon(label: string, poly: readonly Vec2[]): void {
  if (poly.length < 3) {
    throw new SheetMetalError(
      'INVALID_BASE_POLYGON',
      `${label} requires at least 3 vertices, received ${String(poly.length)}`,
    );
  }
  for (let i = 0; i < poly.length; i += 1) {
    const p = poly[i]!;
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) {
      throw new SheetMetalError(
        'INVALID_BASE_POLYGON',
        `${label} vertex ${String(i)} contains non-finite coordinates`,
      );
    }
    const next = poly[(i + 1) % poly.length]!;
    if (len2(sub2(next, p)) <= 1e-7) {
      throw new SheetMetalError(
        'INVALID_BASE_POLYGON',
        `${label} edge ${String(i)} has zero length`,
      );
    }
  }
  if (signedArea2D(poly) <= 1e-7) {
    throw new SheetMetalError(
      'INVALID_BASE_POLYGON',
      `${label} must be a non-degenerate counter-clockwise (CCW) closed polygon`,
    );
  }
}

/**
 * Shift each edge `i` of a CCW polygon along its outward normal by `edgeOffsets[i]`
 * (negative offsets move the edge inward, shortening the parent flat web).
 * Computes exact analytical line intersections of consecutive shifted edges.
 */
function offsetPolygonEdges(
  poly: readonly Vec2[],
  edgeOffsets: readonly number[],
): Vec2[] {
  const n = poly.length;
  const shiftedLines: { readonly p: Vec2; readonly d: Vec2 }[] = [];

  for (let i = 0; i < n; i += 1) {
    const a = poly[i]!;
    const b = poly[(i + 1) % n]!;
    const e = sub2(b, a);
    const l = len2(e);
    const tHat: Vec2 = [e[0] / l, e[1] / l];
    const nOut: Vec2 = [tHat[1], -tHat[0]];
    const off = edgeOffsets[i] ?? 0;
    shiftedLines.push({
      p: add2(a, scale2(nOut, off)),
      d: tHat,
    });
  }

  const out: Vec2[] = [];
  for (let i = 0; i < n; i += 1) {
    const prev = shiftedLines[(i + n - 1) % n]!;
    const curr = shiftedLines[i]!;
    const denom = cross2(prev.d, curr.d);
    if (Math.abs(denom) <= 1e-10) {
      // Parallel consecutive edges: project original vertex onto curr line
      const orig = poly[i]!;
      const rel = sub2(orig, curr.p);
      out.push(add2(curr.p, scale2(curr.d, dot2(rel, curr.d))));
    } else {
      const diff = sub2(curr.p, prev.p);
      const t = cross2(diff, curr.d) / denom;
      out.push(add2(prev.p, scale2(prev.d, t)));
    }
  }
  return out;
}

/** Validate the bend tree for cycles, duplicate IDs, unknown parents, and duplicate edge attachments. */
function validateAndOrderBendTree(spec: SheetMetalPartSpec): {
  readonly orderedFlanges: readonly SheetMetalEdgeFlangeSpec[];
  readonly resolvedBends: ReadonlyMap<string, ComputedBendParameters>;
  readonly resolvedHems: ReadonlyMap<string, ComputedHemParameters>;
} {
  validatePolygon('basePolygon', spec.basePolygon);

  if (!Number.isFinite(spec.bendRule.thicknessMm) || spec.bendRule.thicknessMm <= 0) {
    throw new SheetMetalError(
      'INVALID_BEND_PARAMETER',
      `bendRule.thicknessMm must be positive, received ${String(spec.bendRule.thicknessMm)}`,
    );
  }
  if (
    !Number.isFinite(spec.bendRule.defaultInsideRadiusMm) ||
    spec.bendRule.defaultInsideRadiusMm <= 0
  ) {
    throw new SheetMetalError(
      'INVALID_BEND_PARAMETER',
      `bendRule.defaultInsideRadiusMm must be positive, received ${String(spec.bendRule.defaultInsideRadiusMm)}`,
    );
  }

  const flangeById = new Map<string, SheetMetalEdgeFlangeSpec>();
  for (const f of spec.edgeFlanges) {
    if (f.id.trim().length === 0 || f.id === 'base') {
      throw new SheetMetalError(
        'DUPLICATE_FEATURE_ID',
        `Edge flange id "${f.id}" is reserved or empty`,
      );
    }
    if (flangeById.has(f.id)) {
      throw new SheetMetalError('DUPLICATE_FEATURE_ID', `Duplicate edge flange id "${f.id}"`);
    }
    flangeById.set(f.id, f);
  }

  const hemIds = new Set<string>();
  for (const h of spec.hems ?? []) {
    if (h.id.trim().length === 0 || h.id === 'base' || flangeById.has(h.id) || hemIds.has(h.id)) {
      throw new SheetMetalError('DUPLICATE_FEATURE_ID', `Duplicate or invalid hem id "${h.id}"`);
    }
    hemIds.add(h.id);
  }

  // Verify every parent exists and detect cycles via 3-color DFS
  const visitState = new Map<string, 'visiting' | 'visited'>();
  const orderedFlanges: SheetMetalEdgeFlangeSpec[] = [];

  const dfs = (id: string): void => {
    const state = visitState.get(id);
    if (state === 'visited') return;
    if (state === 'visiting') {
      throw new SheetMetalError(
        'CYCLIC_BEND_TREE',
        `Cyclic parent flange reference detected involving "${id}"`,
      );
    }
    const flange = flangeById.get(id)!;
    if (flange.parentFlangeId !== 'base' && !flangeById.has(flange.parentFlangeId)) {
      throw new SheetMetalError(
        'UNKNOWN_PARENT_FLANGE',
        `Flange "${flange.id}" references unknown parent "${flange.parentFlangeId}"`,
      );
    }
    visitState.set(id, 'visiting');
    if (flange.parentFlangeId !== 'base') {
      dfs(flange.parentFlangeId);
    }
    visitState.set(id, 'visited');
    orderedFlanges.push(flange);
  };

  for (const f of spec.edgeFlanges) {
    dfs(f.id);
  }

  // Check hem parent references & edge attachment uniqueness
  const usedEdges = new Set<string>();
  const resolvedBends = new Map<string, ComputedBendParameters>();

  for (const f of orderedFlanges) {
    const parentEdgeCount = f.parentFlangeId === 'base' ? spec.basePolygon.length : 4;
    if (
      !Number.isInteger(f.parentEdgeIndex) ||
      f.parentEdgeIndex < 0 ||
      f.parentEdgeIndex >= parentEdgeCount
    ) {
      throw new SheetMetalError(
        'INVALID_PARENT_EDGE',
        `Flange "${f.id}" edge index ${String(f.parentEdgeIndex)} out of range [0, ${String(parentEdgeCount - 1)}] for parent "${f.parentFlangeId}"`,
      );
    }
    if (f.parentFlangeId !== 'base' && f.parentEdgeIndex === 0) {
      throw new SheetMetalError(
        'INVALID_PARENT_EDGE',
        `Flange "${f.id}" cannot attach to edge 0 (the parent bend root edge) of flange "${f.parentFlangeId}"`,
      );
    }
    const edgeKey = `${f.parentFlangeId}:${String(f.parentEdgeIndex)}`;
    if (usedEdges.has(edgeKey)) {
      throw new SheetMetalError(
        'DUPLICATE_EDGE_ATTACHMENT',
        `Multiple features attach to ${edgeKey}`,
      );
    }
    usedEdges.add(edgeKey);

    const bend = resolveBendParametersForFlange(spec.bendRule, f);
    const webLengthMm = f.lengthMm - bend.ossbMm;
    if (!Number.isFinite(webLengthMm) || webLengthMm <= 1e-6) {
      throw new SheetMetalError(
        'IMPOSSIBLE_FLANGE_LEG',
        `Flange "${f.id}" lengthMm (${String(f.lengthMm)} mm) must exceed OSSB (${bend.ossbMm.toFixed(4)} mm)`,
      );
    }
    if (
      f.startMiterAngleRad !== undefined &&
      (!Number.isFinite(f.startMiterAngleRad) || Math.abs(f.startMiterAngleRad) >= 0.49 * Math.PI)
    ) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `Flange "${f.id}" startMiterAngleRad out of range`,
      );
    }
    if (
      f.endMiterAngleRad !== undefined &&
      (!Number.isFinite(f.endMiterAngleRad) || Math.abs(f.endMiterAngleRad) >= 0.49 * Math.PI)
    ) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `Flange "${f.id}" endMiterAngleRad out of range`,
      );
    }
    if (f.miterGapMm !== undefined && (!Number.isFinite(f.miterGapMm) || f.miterGapMm < 0)) {
      throw new SheetMetalError(
        'INVALID_BEND_PARAMETER',
        `Flange "${f.id}" miterGapMm must be non-negative`,
      );
    }
    resolvedBends.set(f.id, bend);
  }

  const resolvedHems = new Map<string, ComputedHemParameters>();
  for (const h of spec.hems ?? []) {
    if (h.parentFlangeId !== 'base' && !flangeById.has(h.parentFlangeId)) {
      throw new SheetMetalError(
        'UNKNOWN_PARENT_FLANGE',
        `Hem "${h.id}" references unknown parent "${h.parentFlangeId}"`,
      );
    }
    const parentEdgeCount = h.parentFlangeId === 'base' ? spec.basePolygon.length : 4;
    if (
      !Number.isInteger(h.parentEdgeIndex) ||
      h.parentEdgeIndex < 0 ||
      h.parentEdgeIndex >= parentEdgeCount
    ) {
      throw new SheetMetalError(
        'INVALID_PARENT_EDGE',
        `Hem "${h.id}" edge index ${String(h.parentEdgeIndex)} out of range`,
      );
    }
    if (h.parentFlangeId !== 'base' && h.parentEdgeIndex === 0) {
      throw new SheetMetalError(
        'INVALID_PARENT_EDGE',
        `Hem "${h.id}" cannot attach to edge 0 of flange "${h.parentFlangeId}"`,
      );
    }
    const edgeKey = `${h.parentFlangeId}:${String(h.parentEdgeIndex)}`;
    if (usedEdges.has(edgeKey)) {
      throw new SheetMetalError(
        'DUPLICATE_EDGE_ATTACHMENT',
        `Multiple features attach to ${edgeKey}`,
      );
    }
    usedEdges.add(edgeKey);
    resolvedHems.set(h.id, computeHemParameters(spec.bendRule, h));
  }

  // Validate cutouts
  const cutoutIds = new Set<string>();
  for (const c of spec.cutouts ?? []) {
    if (c.id.trim().length === 0 || cutoutIds.has(c.id)) {
      throw new SheetMetalError('INVALID_CUTOUT', `Duplicate or empty cutout id "${c.id}"`);
    }
    cutoutIds.add(c.id);
    if (c.targetFlangeId !== 'base' && !flangeById.has(c.targetFlangeId)) {
      throw new SheetMetalError(
        'INVALID_CUTOUT',
        `Cutout "${c.id}" references unknown target flange "${c.targetFlangeId}"`,
      );
    }
    if (c.shape.kind === 'circle') {
      if (!Number.isFinite(c.shape.radiusMm) || c.shape.radiusMm <= 0) {
        throw new SheetMetalError('INVALID_CUTOUT', `Cutout "${c.id}" circle radiusMm must be > 0`);
      }
    } else if (c.shape.kind === 'rect') {
      if (
        !Number.isFinite(c.shape.widthMm) ||
        c.shape.widthMm <= 0 ||
        !Number.isFinite(c.shape.heightMm) ||
        c.shape.heightMm <= 0
      ) {
        throw new SheetMetalError('INVALID_CUTOUT', `Cutout "${c.id}" rect dimensions must be > 0`);
      }
    } else {
      if (c.shape.vertices.length < 3) {
        throw new SheetMetalError('INVALID_CUTOUT', `Cutout "${c.id}" polygon needs >= 3 vertices`);
      }
    }
  }

  return { orderedFlanges, resolvedBends, resolvedHems };
}

/** Convert a SheetMetalCutoutSpec into CCW local 2D vertices (for polygonal/rect cutouts). */
function cutoutToLocalPolygon(cutout: SheetMetalCutoutSpec): Vec2[] | null {
  if (cutout.shape.kind === 'circle') {
    return null;
  }
  if (cutout.shape.kind === 'rect') {
    const [cx, cy] = cutout.shape.center;
    const hw = 0.5 * cutout.shape.widthMm;
    const hh = 0.5 * cutout.shape.heightMm;
    const r = Math.min(cutout.shape.cornerRadiusMm ?? 0, hw - 1e-4, hh - 1e-4);
    if (r <= 1e-6) {
      return [
        [cx - hw, cy - hh],
        [cx + hw, cy - hh],
        [cx + hw, cy + hh],
        [cx - hw, cy + hh],
      ];
    }
    const pts: Vec2[] = [];
    const corners: readonly { readonly c: Vec2; readonly a0: number }[] = [
      { c: [cx + hw - r, cy - hh + r], a0: -0.5 * Math.PI },
      { c: [cx + hw - r, cy + hh - r], a0: 0 },
      { c: [cx - hw + r, cy + hh - r], a0: 0.5 * Math.PI },
      { c: [cx - hw + r, cy - hh + r], a0: Math.PI },
    ];
    const segs = 6;
    for (const corner of corners) {
      for (let i = 0; i <= segs; i += 1) {
        const a = corner.a0 + (0.5 * Math.PI * i) / segs;
        pts.push([corner.c[0] + r * Math.cos(a), corner.c[1] + r * Math.sin(a)]);
      }
    }
    return pts;
  }
  const verts = [...cutout.shape.vertices];
  if (signedArea2D(verts) < 0) {
    verts.reverse();
  }
  return verts;
}

/** Build a complete bend tree with exact trimmed polygons, 2D flat frames, and 3D bent frames. */
function buildBendTree(
  spec: SheetMetalPartSpec,
  orderedFlanges: readonly SheetMetalEdgeFlangeSpec[],
  resolvedBends: ReadonlyMap<string, ComputedBendParameters>,
  resolvedHems: ReadonlyMap<string, ComputedHemParameters>,
): {
  readonly root: BuiltFlangeNode;
  readonly nodeById: ReadonlyMap<string, BuiltFlangeNode>;
} {
  const t = spec.bendRule.thicknessMm;

  // Group child flanges & hems by parent ID so we know which parent edges shorten before placing children
  const childFlangesByParent = new Map<string, SheetMetalEdgeFlangeSpec[]>();
  for (const f of orderedFlanges) {
    let list = childFlangesByParent.get(f.parentFlangeId);
    if (list === undefined) {
      list = [];
      childFlangesByParent.set(f.parentFlangeId, list);
    }
    list.push(f);
  }
  const childHemsByParent = new Map<string, SheetMetalHemSpec[]>();
  for (const h of spec.hems ?? []) {
    let list = childHemsByParent.get(h.parentFlangeId);
    if (list === undefined) {
      list = [];
      childHemsByParent.set(h.parentFlangeId, list);
    }
    list.push(h);
  }

  const nodeById = new Map<string, BuiltFlangeNode>();

  const buildNode = (
    id: string,
    rawPoly: readonly Vec2[],
    flatFrame: Frame2D,
    frame3D: Frame3D,
  ): BuiltFlangeNode => {
    const childFlanges = childFlangesByParent.get(id) ?? [];
    const childHems = childHemsByParent.get(id) ?? [];

    // Compute per-edge tangent offsets for material_inside / material_outside shortening
    const edgeOffsets = new Array<number>(rawPoly.length).fill(0);
    for (const cf of childFlanges) {
      const bend = resolvedBends.get(cf.id)!;
      const mode = cf.positionMode ?? 'material_inside';
      edgeOffsets[cf.parentEdgeIndex] = computeParentEdgeTangentOffset(mode, bend);
    }

    const trimmedPolygon = offsetPolygonEdges(rawPoly, edgeOffsets);
    if (signedArea2D(trimmedPolygon) <= 1e-6) {
      throw new SheetMetalError(
        'IMPOSSIBLE_FLANGE_LEG',
        `Flange "${id}" web collapses to non-positive area after bend setbacks`,
      );
    }

    const node: BuiltFlangeNode = {
      id,
      trimmedPolygon,
      flatFrame,
      frame3D,
      childByEdge: new Map(),
    };
    nodeById.set(id, node);

    for (const cf of childFlanges) {
      const bend = resolvedBends.get(cf.id)!;
      const eIdx = cf.parentEdgeIndex;
      const p0 = trimmedPolygon[eIdx]!;
      const p1 = trimmedPolygon[(eIdx + 1) % trimmedPolygon.length]!;
      const edgeVec = sub2(p1, p0);
      const edgeLen = len2(edgeVec);
      if (edgeLen <= 1e-6) {
        throw new SheetMetalError(
          'IMPOSSIBLE_FLANGE_LEG',
          `Parent edge ${String(eIdx)} on "${id}" has zero remaining width after setbacks`,
        );
      }

      const tHatLocal: Vec2 = [edgeVec[0] / edgeLen, edgeVec[1] / edgeLen];
      const nOutLocal: Vec2 = [tHatLocal[1], -tHatLocal[0]];
      const miterGap = cf.miterGapMm ?? 0;
      const halfGap = 0.5 * miterGap;
      if (edgeLen - miterGap <= 1e-5) {
        throw new SheetMetalError(
          'IMPOSSIBLE_FLANGE_LEG',
          `Flange "${cf.id}" miterGapMm (${String(miterGap)}) exceeds available edge length (${edgeLen.toFixed(3)} mm)`,
        );
      }

      const t1Start = add2(p0, scale2(tHatLocal, halfGap));
      const t1End = add2(p1, scale2(tHatLocal, -halfGap));
      const flangeWidth = len2(sub2(t1End, t1Start));
      const webLengthMm = cf.lengthMm - bend.ossbMm;

      const startMiter = cf.startMiterAngleRad ?? 0;
      const endMiter = cf.endMiterAngleRad ?? 0;
      const miterStartShiftMm = webLengthMm * Math.tan(startMiter);
      const miterEndShiftMm = webLengthMm * Math.tan(endMiter);

      // Child local 2D frame:
      //   origin at T2_start (u = 0 along tHat, v = 0 along outward direction nOut)
      //   v = 0 is bend tangent line T2; v = webLengthMm is outer tip!
      // Wait: to keep the child polygon CCW in its local (u, v) frame:
      //   If xAxis = tHatLocal and yAxis = nOutLocal, then xAxis x yAxis = tHat x nOut = -1 (CW!).
      //   So we define xAxis = -tHatLocal? No: keep xAxis = +tHatLocal, yAxis = +nOutLocal in flatFrame?
      //   Let's keep EVERY flange's local (u, v) strictly RIGHT-HANDED (`xAxis x yAxis = +1`, CCW):
      //     xAxis = -tHatLocal (from t1End -> t1Start), yAxis = +nOutLocal!
      //   WAIT: let's check cross2(-tHat, nOut):
      //     tHat = (1, 0), nOut = (0, -1) -> -tHat = (-1, 0). cross2((-1,0), (0,-1)) = (-1)(-1) - 0 = +1! RIGHT-HANDED!
      //   Let's check vertex order in local (u, v) with origin at T2_end (so u=0 at t1End, u=flangeWidth at t1Start, v in [0, webLengthMm]):
      //     Wait: is (0,0) -> (flangeWidth, 0) -> (flangeWidth + miterStart, webLen) -> (-miterEnd, webLen) CCW?
      //     YES! Area > 0! Edge 0 is root bend edge (v=0), Edge 1 is start side, Edge 2 is outer tip (v=webLen), Edge 3 is end side!
      //   Let's check cutouts: user specifies cutout center in flange local coords (u along flange width from start -> end or end -> start).
      //   Even more intuitive for users: let xAxis = +tHat (from t1Start -> t1End), yAxis = +nOut?
      //   Wait: if xAxis = +tHat and yAxis = +nOut in 2D, then in 3D xAxis x yAxis = -normal (flipped sheet normal!).
      //   Let's check! For base edge 0: (0,0) -> (100,0), tHat = (1,0), nOut = (0,-1), normal = (0,0,1).
      //   In 3D, tHat x nOut = (1,0,0) x (0,-1,0) = (0,0,-1) = -normal!
      //   Whereas (-tHat) x nOut = (-1,0,0) x (0,-1,0) = (0,0,+1) = +normal!
      //   And for base edge 2: (100,60) -> (0,60), tHat = (-1,0), nOut = (0,1):
      //   (-tHat) x nOut = (1,0,0) x (0,1,0) = (0,0,+1) = +normal!
      //   So with childX = -tHat and childY = +nOut:
      //   - On the TOP edge (edge 2), childX = +X, childY = +Y, childNormal = +Z!
      //   - On EVERY edge, childFrame is strictly right-handed (det = +1) in BOTH 2D and 3D!
      //   - Child local polygon (CCW):
      //       v0 = [0, 0]                                   (at T2_end)
      //       v1 = [flangeWidth, 0]                         (at T2_start)
      //       v2 = [flangeWidth + miterStartShiftMm, webLen] (at tip_start)
      //       v3 = [-miterEndShiftMm, webLen]               (at tip_end)
      //     Edge 0: v0 -> v1 (bend root edge along T2)
      //     Edge 1: v1 -> v2 (start miter side)
      //     Edge 2: v2 -> v3 (outer tip edge — where a top bolt flange attaches!)
      //     Edge 3: v3 -> v0 (end miter side)
      const tipWidth = flangeWidth + miterStartShiftMm + miterEndShiftMm;
      if (tipWidth <= 1e-5) {
        throw new SheetMetalError(
          'IMPOSSIBLE_FLANGE_LEG',
          `Flange "${cf.id}" miter angles cause tip width (${tipWidth.toFixed(4)} mm) to collapse`,
        );
      }

      const childLocalPoly: readonly Vec2[] = [
        [0, 0],
        [flangeWidth, 0],
        [flangeWidth + miterStartShiftMm, webLengthMm],
        [-miterEndShiftMm, webLengthMm],
      ];

      // 2D flat frame for child flange:
      const tHatGlobal = mapDir2D(flatFrame, tHatLocal);
      const nOutGlobal = mapDir2D(flatFrame, nOutLocal);
      const t1EndGlobal = map2D(flatFrame, t1End);
      const childFlatOrigin = add2(t1EndGlobal, scale2(nOutGlobal, bend.bendAllowanceMm));
      const childFlatFrame: Frame2D = {
        origin: childFlatOrigin,
        xAxis: [-tHatGlobal[0], -tHatGlobal[1]],
        yAxis: nOutGlobal,
      };

      // 3D bent frame for child flange:
      const tHat3D = mapDir3D(frame3D, tHatLocal[0], tHatLocal[1], 0);
      const nOut3D = mapDir3D(frame3D, nOutLocal[0], nOutLocal[1], 0);
      const normal3D = frame3D.normal;
      const theta = bend.bendAngleRad;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Bend axis passes through center of curvature at T1_end:
      const t1End3D = mapPoint3D(frame3D, t1End[0], t1End[1], 0);
      let childY3D: Vec3;
      let childNormal3D: Vec3;
      let childOrigin3D: Vec3;

      if (cf.direction === 'up') {
        // Bending toward +normal: center of curvature is at z = t + Ri above T1
        const centerEnd3D = add3(t1End3D, scale3(normal3D, t + bend.insideRadiusMm));
        childY3D = normalize3(add3(scale3(nOut3D, cosT), scale3(normal3D, sinT)));
        childNormal3D = normalize3(add3(scale3(nOut3D, -sinT), scale3(normal3D, cosT)));
        // Child z=0 is outside face at distance (Ri + t) from center in -childNormal3D
        childOrigin3D = add3(centerEnd3D, scale3(childNormal3D, -(bend.insideRadiusMm + t)));
      } else {
        // Bending toward -normal: center of curvature is at z = -Ri below T1
        const centerEnd3D = add3(t1End3D, scale3(normal3D, -bend.insideRadiusMm));
        childY3D = normalize3(add3(scale3(nOut3D, cosT), scale3(normal3D, -sinT)));
        childNormal3D = normalize3(add3(scale3(nOut3D, sinT), scale3(normal3D, cosT)));
        // Child z=0 is inside face at distance Ri from center in +childNormal3D
        childOrigin3D = add3(centerEnd3D, scale3(childNormal3D, bend.insideRadiusMm));
      }

      const childX3D: Vec3 = [-tHat3D[0], -tHat3D[1], -tHat3D[2]];
      const childFrame3D: Frame3D = {
        origin: childOrigin3D,
        xAxis: childX3D,
        yAxis: childY3D,
        normal: childNormal3D,
      };

      const childNode = buildNode(cf.id, childLocalPoly, childFlatFrame, childFrame3D);
      node.childByEdge.set(eIdx, {
        kind: 'flange',
        spec: cf,
        bend,
        parentEdgeOffsetMm: edgeOffsets[eIdx]!,
        webLengthMm,
        node: childNode,
        t1Start,
        t1End,
        miterStartShiftMm,
        miterEndShiftMm,
        miterGapMm: miterGap,
      });
    }

    for (const ch of childHems) {
      const hem = resolvedHems.get(ch.id)!;
      const eIdx = ch.parentEdgeIndex;
      const p0 = trimmedPolygon[eIdx]!;
      const p1 = trimmedPolygon[(eIdx + 1) % trimmedPolygon.length]!;
      node.childByEdge.set(eIdx, {
        kind: 'hem',
        spec: ch,
        hem,
        t1Start: p0,
        t1End: p1,
      });
    }

    return node;
  };

  const rootFlatFrame: Frame2D = {
    origin: [0, 0],
    xAxis: [1, 0],
    yAxis: [0, 1],
  };
  const rootFrame3D: Frame3D = {
    origin: [0, 0, 0],
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };

  const root = buildNode('base', spec.basePolygon, rootFlatFrame, rootFrame3D);
  return { root, nodeById };
}

/** Append a point to a polyline avoiding near-duplicate consecutive vertices. */
function pushUnique2D(pts: Vec2[], p: Vec2): void {
  const prev = pts[pts.length - 1];
  if (prev === undefined || len2(sub2(p, prev)) > 1e-8) {
    pts.push(p);
  }
}

/** Emit a bend-relief notch between parent corner `basePt` and child flange start/end `attachPt`. */
function emitBendReliefPoints(
  pts: Vec2[],
  basePt: Vec2,
  attachPt: Vec2,
  nOut: Vec2,
  reliefKind: BendReliefKind,
  reliefWidthMm: number,
  reliefDepthMm: number,
  entering: boolean,
): void {
  if (reliefKind === 'none' || reliefKind === 'tear' || len2(sub2(attachPt, basePt)) <= 1e-6) {
    pushUnique2D(pts, basePt);
    pushUnique2D(pts, attachPt);
    return;
  }
  const dir = sub2(attachPt, basePt);
  const span = len2(dir);
  const w = Math.min(reliefWidthMm, span * 0.9);
  const uDir: Vec2 = [dir[0] / span, dir[1] / span];
  const depthVec = scale2(nOut, -reliefDepthMm);

  if (entering) {
    const notchStart = add2(attachPt, scale2(uDir, -w));
    pushUnique2D(pts, basePt);
    pushUnique2D(pts, notchStart);
    if (reliefKind === 'obround') {
      const r = 0.5 * w;
      const straightD = Math.max(0, reliefDepthMm - r);
      const center = add2(add2(notchStart, scale2(uDir, r)), scale2(nOut, -straightD));
      pushUnique2D(pts, add2(notchStart, scale2(nOut, -straightD)));
      const segs = 6;
      for (let i = 1; i < segs; i += 1) {
        const ang = Math.PI - (Math.PI * i) / segs;
        const p = add2(
          add2(center, scale2(uDir, -r * Math.cos(ang))),
          scale2(nOut, -r * Math.sin(ang)),
        );
        pushUnique2D(pts, p);
      }
      pushUnique2D(pts, add2(attachPt, scale2(nOut, -straightD)));
    } else {
      pushUnique2D(pts, add2(notchStart, depthVec));
      pushUnique2D(pts, add2(attachPt, depthVec));
    }
    pushUnique2D(pts, attachPt);
  } else {
    const notchEnd = add2(attachPt, scale2(uDir, w));
    pushUnique2D(pts, attachPt);
    if (reliefKind === 'obround') {
      const r = 0.5 * w;
      const straightD = Math.max(0, reliefDepthMm - r);
      const center = add2(add2(attachPt, scale2(uDir, r)), scale2(nOut, -straightD));
      pushUnique2D(pts, add2(attachPt, scale2(nOut, -straightD)));
      const segs = 6;
      for (let i = 1; i < segs; i += 1) {
        const ang = (Math.PI * i) / segs;
        const p = add2(
          add2(center, scale2(uDir, -r * Math.cos(ang))),
          scale2(nOut, -r * Math.sin(ang)),
        );
        pushUnique2D(pts, p);
      }
      pushUnique2D(pts, add2(notchEnd, scale2(nOut, -straightD)));
    } else {
      pushUnique2D(pts, add2(attachPt, depthVec));
      pushUnique2D(pts, add2(notchEnd, depthVec));
    }
    pushUnique2D(pts, notchEnd);
    pushUnique2D(pts, basePt);
  }
}

/** Emit corner relief notch points at a shared corner between two adjacent bends. */
function emitCornerReliefPoints(
  pts: Vec2[],
  cornerPt: Vec2,
  prevOutNormal: Vec2,
  nextOutNormal: Vec2,
  kind: CornerReliefKind,
  sizeMm: number,
): void {
  if (kind === 'none' || sizeMm <= 1e-6) {
    pushUnique2D(pts, cornerPt);
    return;
  }
  const inwardBisector = sub2([0, 0], add2(prevOutNormal, nextOutNormal));
  const bLen = len2(inwardBisector);
  if (bLen <= 1e-9) {
    pushUnique2D(pts, cornerPt);
    return;
  }
  const bHat: Vec2 = [inwardBisector[0] / bLen, inwardBisector[1] / bLen];
  const perp: Vec2 = [-bHat[1], bHat[0]];

  if (kind === 'square' || kind === 'bend_waist') {
    const half = 0.5 * sizeMm;
    const p1 = add2(cornerPt, scale2(prevOutNormal, -half));
    const p2 = add2(cornerPt, scale2(bHat, sizeMm));
    const p3 = add2(cornerPt, scale2(nextOutNormal, -half));
    pushUnique2D(pts, p1);
    pushUnique2D(pts, p2);
    pushUnique2D(pts, p3);
  } else {
    // Circular corner relief arc recessed inward at the corner vertex
    const r = 0.5 * sizeMm;
    const center = add2(cornerPt, scale2(bHat, r * 0.5));
    const segs = 8;
    for (let i = 0; i <= segs; i += 1) {
      const a = -0.5 * Math.PI + (Math.PI * i) / segs;
      const p = add2(
        add2(center, scale2(bHat, r * Math.cos(a))),
        scale2(perp, r * Math.sin(a)),
      );
      pushUnique2D(pts, p);
    }
  }
}

/** Recursively stitch the exact closed-form CCW 2D outer contour + bend lines of the entire bend tree. */
function synthesizeFlatPattern(
  spec: SheetMetalPartSpec,
  root: BuiltFlangeNode,
  nodeById: ReadonlyMap<string, BuiltFlangeNode>,
  resolvedBends: ReadonlyMap<string, ComputedBendParameters>,
): SheetMetalFlatPattern {
  const outerPts: Vec2[] = [];
  const bendLines: FlatPatternBendLine[] = [];
  const cornerRelief = spec.cornerRelief;

  const defaultReliefW = spec.bendRule.reliefWidthMm ?? Math.max(spec.bendRule.thicknessMm, 0.5);
  const defaultReliefD =
    spec.bendRule.reliefDepthMm ?? spec.bendRule.defaultInsideRadiusMm + spec.bendRule.thicknessMm;

  const emitNodeEdges = (node: BuiltFlangeNode, startEdgeIndex: number, endEdgeCount: number): void => {
    const poly = node.trimmedPolygon;
    const n = poly.length;

    for (let step = 0; step < endEdgeCount; step += 1) {
      const eIdx = (startEdgeIndex + step) % n;
      const prevIdx = (eIdx + n - 1) % n;
      const p0Local = poly[eIdx]!;
      const p1Local = poly[(eIdx + 1) % n]!;
      const p0Global = map2D(node.flatFrame, p0Local);
      const p1Global = map2D(node.flatFrame, p1Local);

      const eVec = sub2(p1Local, p0Local);
      const eLen = len2(eVec);
      const tHatLocal: Vec2 = [eVec[0] / eLen, eVec[1] / eLen];
      const nOutLocal: Vec2 = [tHatLocal[1], -tHatLocal[0]];
      const nOutGlobal = mapDir2D(node.flatFrame, nOutLocal);

      const prevHasChild = node.childByEdge.has(prevIdx);
      const currChild = node.childByEdge.get(eIdx);

      // Apply corner relief if both prev edge and current edge have attached bends
      if (
        prevHasChild &&
        currChild !== undefined &&
        cornerRelief !== undefined &&
        cornerRelief.kind !== 'none' &&
        cornerRelief.sizeMm > 0
      ) {
        const prevP0 = poly[prevIdx]!;
        const prevVec = sub2(p0Local, prevP0);
        const prevLen = len2(prevVec);
        const prevOutLocal: Vec2 = [prevVec[1] / prevLen, -prevVec[0] / prevLen];
        const prevOutGlobal = mapDir2D(node.flatFrame, prevOutLocal);
        emitCornerReliefPoints(
          outerPts,
          p0Global,
          prevOutGlobal,
          nOutGlobal,
          cornerRelief.kind,
          cornerRelief.sizeMm,
        );
      } else {
        pushUnique2D(outerPts, p0Global);
      }

      if (currChild === undefined) {
        pushUnique2D(outerPts, p1Global);
        continue;
      }

      if (currChild.kind === 'flange') {
        const { spec: cf, bend, node: childNode, t1Start, t1End } = currChild;
        const t1StartGlobal = map2D(node.flatFrame, t1Start);
        const t1EndGlobal = map2D(node.flatFrame, t1End);
        const t2StartGlobal = add2(t1StartGlobal, scale2(nOutGlobal, bend.bendAllowanceMm));
        const t2EndGlobal = add2(t1EndGlobal, scale2(nOutGlobal, bend.bendAllowanceMm));
        const clStart = add2(t1StartGlobal, scale2(nOutGlobal, 0.5 * bend.bendAllowanceMm));
        const clEnd = add2(t1EndGlobal, scale2(nOutGlobal, 0.5 * bend.bendAllowanceMm));

        bendLines.push({
          bendId: cf.id,
          start: clStart,
          end: clEnd,
          direction: cf.direction,
          bendAngleRad: bend.bendAngleRad,
          insideRadiusMm: bend.insideRadiusMm,
          kFactor: bend.kFactor,
          bendAllowanceMm: bend.bendAllowanceMm,
          bendDeductionMm: bend.bendDeductionMm,
          ossbMm: bend.ossbMm,
          tangentLineA: [t1StartGlobal, t1EndGlobal],
          tangentLineB: [t2StartGlobal, t2EndGlobal],
        });

        const rKind = cf.reliefKind ?? spec.bendRule.reliefKind;
        const rWidth = cf.reliefWidthMm ?? defaultReliefW;
        const rDepth = cf.reliefDepthMm ?? defaultReliefD;

        if (len2(sub2(t1StartGlobal, p0Global)) > 1e-6) {
          emitBendReliefPoints(outerPts, p0Global, t1StartGlobal, nOutGlobal, rKind, rWidth, rDepth, true);
        } else {
          pushUnique2D(outerPts, t1StartGlobal);
        }

        // Step across bend zone to child's trimmedPolygon[1] (which is at T2_start),
        // then recursively walk child edges 1, 2, 3 (skipping root edge 0!), returning to T2_end!
        pushUnique2D(outerPts, t2StartGlobal);
        emitNodeEdges(childNode, 1, childNode.trimmedPolygon.length - 1);
        pushUnique2D(outerPts, t2EndGlobal);

        if (len2(sub2(p1Global, t1EndGlobal)) > 1e-6) {
          emitBendReliefPoints(outerPts, p1Global, t1EndGlobal, nOutGlobal, rKind, rWidth, rDepth, false);
        } else {
          pushUnique2D(outerPts, t1EndGlobal);
        }
      } else {
        // Hem attachment: bend zone of BA + return leg of legLengthMm
        const { spec: ch, hem, t1Start, t1End } = currChild;
        const t1StartGlobal = map2D(node.flatFrame, t1Start);
        const t1EndGlobal = map2D(node.flatFrame, t1End);
        const t2StartGlobal = add2(t1StartGlobal, scale2(nOutGlobal, hem.bendAllowanceMm));
        const t2EndGlobal = add2(t1EndGlobal, scale2(nOutGlobal, hem.bendAllowanceMm));
        const clStart = add2(t1StartGlobal, scale2(nOutGlobal, 0.5 * hem.bendAllowanceMm));
        const clEnd = add2(t1EndGlobal, scale2(nOutGlobal, 0.5 * hem.bendAllowanceMm));
        const tipStartGlobal = add2(t1StartGlobal, scale2(nOutGlobal, hem.flatAddMm));
        const tipEndGlobal = add2(t1EndGlobal, scale2(nOutGlobal, hem.flatAddMm));

        bendLines.push({
          bendId: ch.id,
          start: clStart,
          end: clEnd,
          direction: ch.direction,
          bendAngleRad: hem.bendAngleRad,
          insideRadiusMm: hem.insideRadiusMm,
          kFactor: hem.kFactor,
          bendAllowanceMm: hem.bendAllowanceMm,
          bendDeductionMm: 0,
          ossbMm: 0,
          tangentLineA: [t1StartGlobal, t1EndGlobal],
          tangentLineB: [t2StartGlobal, t2EndGlobal],
        });

        pushUnique2D(outerPts, t1StartGlobal);
        pushUnique2D(outerPts, tipStartGlobal);
        pushUnique2D(outerPts, tipEndGlobal);
        pushUnique2D(outerPts, t1EndGlobal);
      }
    }
  };

  emitNodeEdges(root, 0, root.trimmedPolygon.length);

  // Drop closing duplicate if last vertex equals first vertex
  if (outerPts.length > 1 && len2(sub2(outerPts[outerPts.length - 1]!, outerPts[0]!)) <= 1e-8) {
    outerPts.pop();
  }

  // Transform cutouts from their owning flange's local frame into global flat coordinates
  const holeContours: FlatPatternHoleContour[] = [];
  for (const cutout of spec.cutouts ?? []) {
    const owner = nodeById.get(cutout.targetFlangeId)!;
    if (cutout.shape.kind === 'circle') {
      holeContours.push({
        kind: 'circle',
        id: cutout.id,
        center: map2D(owner.flatFrame, cutout.shape.center),
        radiusMm: cutout.shape.radiusMm,
      });
    } else {
      const localPoly = cutoutToLocalPolygon(cutout)!;
      const mapped = localPoly.map((p) => map2D(owner.flatFrame, p));
      // Normalize hole winding to CW (negative signed area)
      if (signedArea2D(mapped) > 0) {
        mapped.reverse();
      }
      holeContours.push({
        kind: 'polygon',
        id: cutout.id,
        vertices: mapped,
      });
    }
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const p of outerPts) {
    if (p[0] < minX) minX = p[0];
    if (p[1] < minY) minY = p[1];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] > maxY) maxY = p[1];
  }

  let flatAreaMm2 = Math.abs(signedArea2D(outerPts));
  for (const h of holeContours) {
    if (h.kind === 'circle') {
      flatAreaMm2 -= Math.PI * h.radiusMm * h.radiusMm;
    } else {
      flatAreaMm2 -= Math.abs(signedArea2D(h.vertices));
    }
  }

  const dfmWarnings = evaluateSheetMetalDfm(spec, resolvedBends);

  return {
    partId: spec.id,
    partName: spec.name,
    precisionProfile: spec.precisionProfile,
    thicknessMm: spec.bendRule.thicknessMm,
    outerContour: outerPts,
    holeContours,
    bendLines,
    totalFlatLengthXMm: maxX - minX,
    totalFlatWidthYMm: maxY - minY,
    flatAreaMm2: Math.max(0, flatAreaMm2),
    dfmWarnings,
  };
}

/** Build a SketchProfileLoop from a closed 2D polygon (CCW for outer, CW for hole). */
function buildPolygonProfileLoop(id: string, vertices: readonly Vec2[], expectCcw: boolean): SketchProfileLoop {
  const pts = [...vertices];
  const area = signedArea2D(pts);
  if ((expectCcw && area < 0) || (!expectCcw && area > 0)) {
    pts.reverse();
  }
  const segments: SketchProfileSegment[] = [];
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (let i = 0; i < pts.length; i += 1) {
    const start = pts[i]!;
    const end = pts[(i + 1) % pts.length]!;
    if (start[0] < minX) minX = start[0];
    if (start[1] < minY) minY = start[1];
    if (start[0] > maxX) maxX = start[0];
    if (start[1] > maxY) maxY = start[1];
    segments.push({
      kind: 'line',
      sourceEntityId: `${id}:e${String(i)}`,
      start,
      end,
    });
  }

  return {
    id,
    segments,
    signedArea: signedArea2D(pts),
    boundingBox2D: { min: [minX, minY], max: [maxX, maxY] },
  };
}

/** Build a CW SketchProfileLoop for a circular hole cutout. */
function buildCircleHoleLoop(id: string, center: Vec2, radiusMm: number): SketchProfileLoop {
  return {
    id,
    segments: [
      {
        kind: 'circle',
        sourceEntityId: `${id}:c0`,
        center,
        radius: radiusMm,
        ccw: false,
      },
    ],
    signedArea: -Math.PI * radiusMm * radiusMm,
    boundingBox2D: {
      min: [center[0] - radiusMm, center[1] - radiusMm],
      max: [center[0] + radiusMm, center[1] + radiusMm],
    },
  };
}

function toSketchPlaneFrame(f: Frame3D): SketchPlaneFrame {
  return {
    origin: f.origin,
    xAxis: f.xAxis,
    yAxis: f.yAxis,
    normal: f.normal,
  };
}

/**
 * Build a manifold 3D B-Rep solid for a sheet-metal bend tree using pure `BRepKernel` primitives
 * (`createPlanarFaceFromProfile`, `extrudeShape`, `revolveShape`, `booleanFuse`), releasing all
 * intermediate handles in `finally` (`P-13 = 0`).
 */
function synthesize3DBentSolid(
  kernel: BRepKernel,
  spec: SheetMetalPartSpec,
  root: BuiltFlangeNode,
): ShapeId {
  const profile = getPrecisionProfile(spec.precisionProfile);
  const t = spec.bendRule.thicknessMm;
  const fuzzyTol = profile.booleanFuzzyToleranceMm;
  const tolMm = profile.brepToleranceMm;

  const cutoutsByFlange = new Map<string, SheetMetalCutoutSpec[]>();
  for (const c of spec.cutouts ?? []) {
    let list = cutoutsByFlange.get(c.targetFlangeId);
    if (list === undefined) {
      list = [];
      cutoutsByFlange.set(c.targetFlangeId, list);
    }
    list.push(c);
  }

  const temps: ShapeId[] = [];
  const pieceSolids: ShapeId[] = [];
  let resultSolidId: ShapeId | undefined;

  const createSlabSolid = (
    id: string,
    poly: readonly Vec2[],
    frame3D: Frame3D,
    cutouts: readonly SheetMetalCutoutSpec[],
  ): ShapeId => {
    const outerLoop = buildPolygonProfileLoop(`${id}:outer`, poly, true);
    const holeLoops: SketchProfileLoop[] = [];
    for (const c of cutouts) {
      if (c.shape.kind === 'circle') {
        holeLoops.push(buildCircleHoleLoop(c.id, c.shape.center, c.shape.radiusMm));
      } else {
        const localPoly = cutoutToLocalPolygon(c)!;
        holeLoops.push(buildPolygonProfileLoop(c.id, localPoly, false));
      }
    }
    const netArea =
      outerLoop.signedArea + holeLoops.reduce((acc, h) => acc + h.signedArea, 0);
    const region: SketchProfileRegion = {
      id: `${id}:region`,
      outerLoop,
      holeLoops,
      area: netArea,
      depth: 0,
    };
    const faceId = kernel.createPlanarFaceFromProfile(
      toSketchPlaneFrame(frame3D),
      region,
      tolMm,
    );
    temps.push(faceId);
    const slabId = kernel.extrudeShape(faceId, scale3(frame3D.normal, t));
    temps.push(slabId);
    return slabId;
  };

  /**
   * Build a cylindrical bend-zone solid by creating the rectangular sheet cross-section face
   * on the plane at `T1_start` perpendicular to the bend axis, then revolving by `±theta`
   * around the bend axis!
   *
   *Wait — let's double check cross-section plane & revolution sign carefully!
   * - Edge runs from `t1Start` to `t1End` along `tHat3D` (`width = |t1End - t1Start|`).
   * - Cross-section rectangle at `T1`: spans `z ∈ [0, t]` along `frame3D.normal`, and `u ∈ [0, width]` along `tHat3D`.
   * - That cross-section face lies in the plane spanned by `(xAxis = tHat3D, yAxis = frame3D.normal)` with face normal `tHat3D × frame3D.normal = nOut3D`!
   * - Wait: verify `(tHat3D × normal3D)`!
   *   - Base edge 0: `tHat = (1,0,0)`, `normal = (0,0,1)`. `tHat × normal = (0,-1,0) = nOut`! Exact!
   *   - Base edge 1: `tHat = (0,1,0)`, `normal = (0,0,1)`. `tHat × normal = (1,0,0) = nOut`! Exact!
   * - Now revolve this face around axis passing through `centerStart3D` with direction `tHat3D`:
   *   - By right-hand rule around `+tHat3D`:
   *     - Vector from center to sheet for `direction === 'up'` is `-normal3D` (since center is at `z = t + Ri` above sheet).
   *     - `tHat3D × (-normal3D) = -nOut3D`!
   *     - So rotating `-normal3D` by `+angle` around `+tHat3D` moves it toward `-nOut3D` (backward into the parent!).
   *     - Therefore, rotating toward `+nOut3D` (outward & up!) requires **axisDirection = `-tHat3D` with `+theta`** (or `+tHat3D` with `-theta`)!
   *   - Check `direction === 'down'`:
   *     - Center is at `z = -Ri` below sheet, so vector from center to sheet is `+normal3D`.
   *     - `tHat3D × (+normal3D) = +nOut3D`!
   *     - So rotating `+normal3D` by `+theta` around `+tHat3D` moves it toward `+nOut3D` (outward & down)!
   *   - Let's verify both with a quick vector check (`exp(theta * [axis]_x) * r = cos(theta)*r + sin(theta)*(axis × r)`):
   *     - `'up'`: `r = -normal3D`, `axis = -tHat3D`: `axis × r = (-tHat) × (-normal) = tHat × normal = +nOut3D`.
   *       So `r(theta) = -cos(theta)*normal + sin(theta)*nOut`!
   *       At `theta = π/2`: `r(π/2) = +nOut`, so point = `center + R * nOut` -> outer face is at `s = sT1 + Ri + t`, `z = Ri + t`!
   *       And tangent is `dr/dtheta = sin(theta)*normal + cos(theta)*nOut = childY3D`! **100% EXACT!**
   *     - `'down'`: `r = +normal3D`, `axis = +tHat3D`: `axis × r = tHat × normal = +nOut3D`.
   *       So `r(theta) = cos(theta)*normal + sin(theta)*nOut`!
   *       At `theta = π/2`: `r(π/2) = +nOut`, so point = `center + R * nOut` -> inner face is at `s = sT1 + Ri`, outer face at `s = sT1 + Ri + t`!
   *       And tangent is `dr/dtheta = -sin(theta)*normal + cos(theta)*nOut = childY3D`! **100% EXACT!**
   */
  const createBendZoneSolid = (
    bendId: string,
    parentFrame: Frame3D,
    t1StartLocal: Vec2,
    t1EndLocal: Vec2,
    insideRadiusMm: number,
    bendAngleRad: number,
    direction: 'up' | 'down',
  ): ShapeId => {
    const edgeVec = sub2(t1EndLocal, t1StartLocal);
    const width = len2(edgeVec);
    const tHatLocal: Vec2 = [edgeVec[0] / width, edgeVec[1] / width];
    const nOutLocal: Vec2 = [tHatLocal[1], -tHatLocal[0]];

    const t1Start3D = mapPoint3D(parentFrame, t1StartLocal[0], t1StartLocal[1], 0);
    const tHat3D = mapDir3D(parentFrame, tHatLocal[0], tHatLocal[1], 0);
    const nOut3D = mapDir3D(parentFrame, nOutLocal[0], nOutLocal[1], 0);

    const crossSectionFrame: SketchPlaneFrame = {
      origin: t1Start3D,
      xAxis: tHat3D,
      yAxis: parentFrame.normal,
      normal: nOut3D,
    };

    const rectLoop = buildPolygonProfileLoop(
      `${bendId}:bendSection`,
      [
        [0, 0],
        [width, 0],
        [width, t],
        [0, t],
      ],
      true,
    );
    const sectionFace = kernel.createPlanarFaceFromProfile(
      crossSectionFrame,
      {
        id: `${bendId}:bendSectionRegion`,
        outerLoop: rectLoop,
        holeLoops: [],
        area: width * t,
        depth: 0,
      },
      tolMm,
    );
    temps.push(sectionFace);

    const axisOrigin: Vec3 =
      direction === 'up'
        ? add3(t1Start3D, scale3(parentFrame.normal, t + insideRadiusMm))
        : add3(t1Start3D, scale3(parentFrame.normal, -insideRadiusMm));
    const axisDirection: Vec3 =
      direction === 'up' ? [-tHat3D[0], -tHat3D[1], -tHat3D[2]] : tHat3D;

    const bendSolid = kernel.revolveShape(sectionFace, axisOrigin, axisDirection, bendAngleRad);
    temps.push(bendSolid);
    return bendSolid;
  };

  try {
    const traverse = (node: BuiltFlangeNode): void => {
      const slab = createSlabSolid(
        node.id,
        node.trimmedPolygon,
        node.frame3D,
        cutoutsByFlange.get(node.id) ?? [],
      );
      pieceSolids.push(slab);

      for (const child of node.childByEdge.values()) {
        if (child.kind === 'flange') {
          const bendSolid = createBendZoneSolid(
            child.spec.id,
            node.frame3D,
            child.t1Start,
            child.t1End,
            child.bend.insideRadiusMm,
            child.bend.bendAngleRad,
            child.spec.direction,
          );
          pieceSolids.push(bendSolid);
          traverse(child.node);
        } else {
          // Hem 3D geometry: bend arc + return leg slab (for closed hem use tiny non-zero physical Ri so 3D solid stays manifold)
          const r3d =
            child.hem.insideRadiusMm > 1e-4
              ? child.hem.insideRadiusMm
              : Math.max(0.05 * t, 0.05);
          const hemBendSolid = createBendZoneSolid(
            child.spec.id,
            node.frame3D,
            child.t1Start,
            child.t1End,
            r3d,
            child.hem.bendAngleRad,
            child.spec.direction,
          );
          pieceSolids.push(hemBendSolid);

          // Return leg slab for open/closed/teardrop hems
          if (child.hem.legLengthMm > 1e-4) {
            const edgeVec = sub2(child.t1End, child.t1Start);
            const width = len2(edgeVec);
            const tHatLocal: Vec2 = [edgeVec[0] / width, edgeVec[1] / width];
            const nOutLocal: Vec2 = [tHatLocal[1], -tHatLocal[0]];
            const tHat3D = mapDir3D(node.frame3D, tHatLocal[0], tHatLocal[1], 0);
            const nOut3D = mapDir3D(node.frame3D, nOutLocal[0], nOutLocal[1], 0);
            const t1End3D = mapPoint3D(node.frame3D, child.t1End[0], child.t1End[1], 0);
            const theta = child.hem.bendAngleRad;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta);

            let legY3D: Vec3;
            let legNormal3D: Vec3;
            let legOrigin3D: Vec3;
            if (child.spec.direction === 'up') {
              const centerEnd3D = add3(t1End3D, scale3(node.frame3D.normal, t + r3d));
              legY3D = normalize3(add3(scale3(nOut3D, cosT), scale3(node.frame3D.normal, sinT)));
              legNormal3D = normalize3(
                add3(scale3(nOut3D, -sinT), scale3(node.frame3D.normal, cosT)),
              );
              legOrigin3D = add3(centerEnd3D, scale3(legNormal3D, -(r3d + t)));
            } else {
              const centerEnd3D = add3(t1End3D, scale3(node.frame3D.normal, -r3d));
              legY3D = normalize3(add3(scale3(nOut3D, cosT), scale3(node.frame3D.normal, -sinT)));
              legNormal3D = normalize3(
                add3(scale3(nOut3D, sinT), scale3(node.frame3D.normal, cosT)),
              );
              legOrigin3D = add3(centerEnd3D, scale3(legNormal3D, r3d));
            }
            const legFrame: Frame3D = {
              origin: legOrigin3D,
              xAxis: [-tHat3D[0], -tHat3D[1], -tHat3D[2]],
              yAxis: legY3D,
              normal: legNormal3D,
            };
            const legSlab = createSlabSolid(
              `${child.spec.id}:leg`,
              [
                [0, 0],
                [width, 0],
                [width, child.hem.legLengthMm],
                [0, child.hem.legLengthMm],
              ],
              legFrame,
              [],
            );
            pieceSolids.push(legSlab);
          }
        }
      }
    };

    traverse(root);

    if (pieceSolids.length === 1) {
      resultSolidId = pieceSolids[0]!;
    } else {
      // Fuse sequentially so every bend zone merges cleanly with its connected slabs
      let acc = pieceSolids[0]!;
      const rest = pieceSolids.slice(1);
      const fused = kernel.booleanFuse(acc, rest, Math.max(fuzzyTol, 1e-4));
      temps.push(fused);
      acc = fused;
      if (!kernel.isValidShape(acc)) {
        // Fallback: pairwise sequential fuse with slightly wider tolerance
        let seq = pieceSolids[0]!;
        for (let i = 1; i < pieceSolids.length; i += 1) {
          const next = kernel.booleanFuse(seq, [pieceSolids[i]!], Math.max(fuzzyTol * 2, 2e-4));
          temps.push(next);
          seq = next;
        }
        acc = seq;
      }
      resultSolidId = acc;
    }

    if (!kernel.isValidShape(resultSolidId)) {
      throw new SheetMetalError(
        'INVALID_3D_SOLID',
        `Sheet-metal part "${spec.id}" failed BRepCheck_Analyzer validity check`,
      );
    }

    return resultSolidId;
  } finally {
    for (const id of temps) {
      if (id !== resultSolidId) {
        kernel.releaseShape(id);
      }
    }
  }
}

/**
 * Pure-TS analytical 2D flat pattern computation (zero kernel calls, `<= 1e-12 mm` vs closed form).
 */
export function computeSheetMetalFlatPattern(spec: SheetMetalPartSpec): SheetMetalFlatPattern {
  const { orderedFlanges, resolvedBends, resolvedHems } = validateAndOrderBendTree(spec);
  const { root, nodeById } = buildBendTree(spec, orderedFlanges, resolvedBends, resolvedHems);
  return synthesizeFlatPattern(spec, root, nodeById, resolvedBends);
}

/**
 * Dual 3D/2D parametric sheet-metal builder (`U-07`, `MG-1`):
 * produces both a manifold 3D bent B-Rep solid (`isValidShape === true`, `P-13 = 0`)
 * and an exact analytical 2D flat pattern (`<= 1e-12 mm` vs closed-form `BA`/`BD`).
 */
export function buildSheetMetalPart(
  kernel: BRepKernel,
  spec: SheetMetalPartSpec,
): SheetMetalBuildResult {
  const { orderedFlanges, resolvedBends, resolvedHems } = validateAndOrderBendTree(spec);
  const { root, nodeById } = buildBendTree(spec, orderedFlanges, resolvedBends, resolvedHems);
  const flatPattern = synthesizeFlatPattern(spec, root, nodeById, resolvedBends);
  const bentSolidId = synthesize3DBentSolid(kernel, spec, root);
  return {
    bentSolidId,
    flatPattern,
  };
}
