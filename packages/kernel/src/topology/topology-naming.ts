import type { Vec3 } from '../port/brep-kernel.js';

/** Canonical OCCT TopAbs_ShapeEnum ordinal values used in EvolutionData.*Indexed. */
export const TOP_ABS_FACE = 4;
export const TOP_ABS_EDGE = 6;

/** Persistent topological + geometric selector for a B-Rep face. */
export interface TopoFaceSelector {
  /** Primary persistent EvolutionData tag (e.g. "feat-2:capEnd"). */
  readonly topoTag?: string | undefined;
  /** Last-known 0-based TopExp::MapShapes("face") index hint. */
  readonly faceIndex: number;
  /** Outward unit normal hint in world Z-up mm coordinates. */
  readonly normalHint: Vec3;
  /** Area-weighted surface center of mass hint in world Z-up mm coordinates. */
  readonly centroidHint: Vec3;
  /** Optional face surface area hint in mm² for tie-breaking. */
  readonly areaHint?: number | undefined;
}

/** Persistent topological + geometric selector for a B-Rep edge. */
export interface TopoEdgeSelector {
  /** Primary persistent edge tag (e.g. "edge(feat-1:box:xMax,feat-1:box:zMax)#0"). */
  readonly topoTag?: string | undefined;
  /** Last-known 0-based TopExp::MapShapes("edge") index hint. */
  readonly edgeIndex: number;
  /** Curve midpoint hint in world Z-up mm coordinates. */
  readonly midPointHint: Vec3;
  /** Unit curve tangent hint at midpoint in world Z-up coordinates. */
  readonly tangentHint: Vec3;
  /** Optional curve arc-length hint in mm for tie-breaking. */
  readonly lengthHint?: number | undefined;
}

/** Exact kernel face inspection metadata paired with its persistent topological tag. */
export interface FaceDescriptor {
  readonly faceIndex: number;
  readonly topoTag: string;
  readonly surfaceKind: string;
  readonly normal: Vec3;
  readonly centroid: Vec3;
  readonly area: number;
}

/** Kernel face metadata prior to tag assignment. */
export type RawFaceDescriptor = Omit<FaceDescriptor, 'topoTag'>;

/** Exact kernel edge inspection metadata paired with its persistent topological tag. */
export interface EdgeDescriptor {
  readonly edgeIndex: number;
  readonly topoTag: string;
  readonly curveKind: string;
  readonly midPoint: Vec3;
  readonly tangent: Vec3;
  readonly length: number;
  readonly adjacentFaceIndices: readonly number[];
  readonly isSeam: boolean;
  readonly samplePoints?: readonly Vec3[] | undefined;
}

/** Kernel edge metadata prior to tag assignment. */
export type RawEdgeDescriptor = Omit<EdgeDescriptor, 'topoTag'>;

/** Per-body persistent topological tag table aligned 1:1 with TopExp::MapShapes indices. */
export interface TopologyTagTable {
  readonly faceTags: readonly string[];
  readonly edgeTags: readonly string[];
}

/**
 * Kernel-port-neutral mirror of OCCT's collision-free EvolutionData.*Indexed arrays.
 * Positions are 0-based TopExp::MapShapes ordinals.
 */
export interface BRepEvolution {
  readonly resultFaceCount: number;
  readonly resultEdgeCount: number;
  /** `[inputIdx, facePos, count, kind, resultPos, ...]` */
  readonly modifiedIndexed: readonly number[];
  /** `[inputIdx, facePos, count, kind, resultPos, ...]` */
  readonly generatedIndexed: readonly number[];
  /** `[inputIdx, facePos]` pairs */
  readonly deletedIndexed: readonly number[];
  /** `[inputIdx, edgePos, count, kind, resultPos, ...]` */
  readonly edgeModifiedIndexed: readonly number[];
  /** `[inputIdx, edgePos, count, kind, resultPos, ...]` */
  readonly edgeGeneratedIndexed: readonly number[];
  /** `[inputIdx, edgePos]` pairs */
  readonly edgeDeletedIndexed: readonly number[];
  /** Result face positions capping the start of a sweep/extrude/revolve. */
  readonly firstShapeIndexed: readonly number[];
  /** Result face positions capping the end of a sweep/extrude/revolve. */
  readonly lastShapeIndexed: readonly number[];
  /** `[spineEdgePos, profileEdgePos, count, resultFacePos, ...]` */
  readonly spineGeneratedIndexed: readonly number[];
  /**
   * Optional exact `[inputIdx, inputFacePos, resultFacePos]` triples for faces that
   * survived an operation untouched (sharing exact underlying TShape identity).
   */
  readonly unmodifiedFaces?: readonly (readonly [number, number, number])[] | undefined;
}

/** Structured diagnostic codes for topological resolution and solid-dressing failures. */
export type TopologyErrorCode =
  | 'MISSING_TOPOLOGY_REF'
  | 'FAULTY_EDGES'
  | 'INVALID_SOLID_OPERATION'
  | 'ANISOTROPIC_BREP_UNSUPPORTED';

export interface TopologyOperationErrorOptions {
  readonly faultyEdgeIndices?: readonly number[] | undefined;
  readonly faultyEdgeTags?: readonly string[] | undefined;
  readonly featureId?: string | undefined;
}

/** Typed error surfaced when a persistent topology reference cannot be resolved or an edge contour fails. */
export class TopologyOperationError extends Error {
  readonly code: TopologyErrorCode;
  readonly faultyEdgeIndices: readonly number[] | undefined;
  readonly faultyEdgeTags: readonly string[] | undefined;
  readonly featureId: string | undefined;

  constructor(
    code: TopologyErrorCode,
    message: string,
    options?: TopologyOperationErrorOptions,
  ) {
    super(message);
    this.name = 'TopologyOperationError';
    this.code = code;
    this.faultyEdgeIndices =
      options?.faultyEdgeIndices !== undefined ? [...options.faultyEdgeIndices] : undefined;
    this.faultyEdgeTags =
      options?.faultyEdgeTags !== undefined ? [...options.faultyEdgeTags] : undefined;
    this.featureId = options?.featureId;
  }
}

export type TopologyOpKind =
  | 'fillet'
  | 'chamfer'
  | 'shell'
  | 'boolean'
  | 'extrude'
  | 'revolve'
  | 'mirror'
  | 'linearPattern'
  | 'circularPattern'
  | 'loft'
  | 'sweep'
  | 'directEdit';

const SPLIT_TIE_TOL_MM = 1e-5;

function vecDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vecDist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function vecNormalizeSafe(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len <= 1e-12) {
    return [0, 0, 0];
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Deterministic lexicographic (x, y, z) comparison with 1e-5 mm tie tolerance. */
export function compareVec3Lex(a: Vec3, b: Vec3, tieTolMm = SPLIT_TIE_TOL_MM): number {
  if (Math.abs(a[0] - b[0]) > tieTolMm) {
    return a[0] - b[0];
  }
  if (Math.abs(a[1] - b[1]) > tieTolMm) {
    return a[1] - b[1];
  }
  if (Math.abs(a[2] - b[2]) > tieTolMm) {
    return a[2] - b[2];
  }
  return 0;
}

/** Parse run-length encoded `*Indexed` arrays `[inputIdx, subPos, count, kind, resultPos, ...]`. */
export interface ParsedIndexedEvolutionEntry {
  readonly inputIdx: number;
  readonly sourcePos: number;
  readonly targets: readonly { readonly kind: number; readonly resultPos: number }[];
}

export function parseIndexedEvolution(
  data: readonly number[],
): readonly ParsedIndexedEvolutionEntry[] {
  const entries: ParsedIndexedEvolutionEntry[] = [];
  let cursor = 0;
  while (cursor + 2 < data.length) {
    const inputIdx = data[cursor++]!;
    const sourcePos = data[cursor++]!;
    const count = data[cursor++]!;
    const targets: { readonly kind: number; readonly resultPos: number }[] = [];
    for (let k = 0; k < count && cursor + 1 < data.length; k++) {
      const kind = data[cursor++]!;
      const resultPos = data[cursor++]!;
      targets.push({ kind, resultPos });
    }
    entries.push({ inputIdx, sourcePos, targets });
  }
  return entries;
}

/**
 * Derive canonical adjacent-face-pair edge tags (`edge(sortedTagA,sortedTagB)#k`),
 * disambiguating multiple edges between the same face pair by lexicographic midpoint.
 */
export function deriveEdgeTagsFromFaces(
  featureId: string,
  faceTags: readonly string[],
  edges: readonly RawEdgeDescriptor[],
): readonly string[] {
  const baseKeys: string[] = new Array<string>(edges.length);
  const groups = new Map<string, number[]>();

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i]!;
    const adjTags = edge.adjacentFaceIndices
      .map((fi) => faceTags[fi] ?? `${featureId}:face:${String(fi)}`)
      .filter((t, idx, arr) => arr.indexOf(t) === idx)
      .sort();

    let key: string;
    if (adjTags.length >= 2) {
      key = `edge(${adjTags[0]!},${adjTags[1]!})`;
    } else if (adjTags.length === 1) {
      key = edge.isSeam ? `seam(${adjTags[0]!})` : `boundary(${adjTags[0]!})`;
    } else {
      key = `${featureId}:edge:orphan`;
    }

    baseKeys[i] = key;
    const list = groups.get(key);
    if (list !== undefined) {
      list.push(i);
    } else {
      groups.set(key, [i]);
    }
  }

  const edgeTags: string[] = new Array<string>(edges.length);
  for (const [key, indices] of groups.entries()) {
    indices.sort((a, b) => {
      const cmp = compareVec3Lex(edges[a]!.midPoint, edges[b]!.midPoint);
      return cmp !== 0 ? cmp : a - b;
    });
    for (let k = 0; k < indices.length; k++) {
      edgeTags[indices[k]!] = `${key}#${String(k)}`;
    }
  }

  return edgeTags;
}

/** Ensure every face tag is unique, assigning deterministic `#split0`, `#split1`, ... by centroid. */
function finalizeUniqueFaceTags(
  rawTags: readonly string[],
  faces: readonly RawFaceDescriptor[],
): readonly string[] {
  const groups = new Map<string, number[]>();
  for (let i = 0; i < rawTags.length; i++) {
    const tag = rawTags[i]!;
    const list = groups.get(tag);
    if (list !== undefined) {
      list.push(i);
    } else {
      groups.set(tag, [i]);
    }
  }

  const result = [...rawTags];
  for (const [tag, indices] of groups.entries()) {
    if (indices.length <= 1) {
      continue;
    }
    indices.sort((a, b) => {
      const fa = faces[a];
      const fb = faces[b];
      if (fa === undefined || fb === undefined) {
        return a - b;
      }
      const cmp = compareVec3Lex(fa.centroid, fb.centroid);
      return cmp !== 0 ? cmp : a - b;
    });
    for (let k = 0; k < indices.length; k++) {
      result[indices[k]!] = `${tag}#split${String(k)}`;
    }
  }
  return result;
}

function classifyBoxFaceSide(normal: Vec3): string {
  const ax = Math.abs(normal[0]);
  const ay = Math.abs(normal[1]);
  const az = Math.abs(normal[2]);
  if (ax >= ay && ax >= az) {
    return normal[0] >= 0 ? 'xMax' : 'xMin';
  }
  if (ay >= ax && ay >= az) {
    return normal[1] >= 0 ? 'yMax' : 'yMin';
  }
  return normal[2] >= 0 ? 'zMax' : 'zMin';
}

/** Build deterministic semantic topology tags for primitive solids (`box`, `cylinder`, `sphere`). */
export function buildPrimitiveTopologyTags(
  featureId: string,
  kind: 'box' | 'cylinder' | 'sphere',
  faces: readonly RawFaceDescriptor[],
  edges: readonly RawEdgeDescriptor[],
): TopologyTagTable {
  const rawFaceTags = faces.map((face, idx) => {
    switch (kind) {
      case 'box':
        return `${featureId}:box:${classifyBoxFaceSide(face.normal)}`;
      case 'cylinder':
        if (face.surfaceKind === 'plane') {
          return face.normal[2] >= 0 ? `${featureId}:cylinder:top` : `${featureId}:cylinder:bottom`;
        }
        return `${featureId}:cylinder:lateral`;
      case 'sphere':
        return face.surfaceKind === 'sphere'
          ? `${featureId}:sphere:surface`
          : `${featureId}:sphere:face:${String(idx)}`;
    }
  });

  const faceTags = finalizeUniqueFaceTags(rawFaceTags, faces);
  const edgeTags = deriveEdgeTagsFromFaces(featureId, faceTags, edges);
  return { faceTags, edgeTags };
}

/**
 * Build deterministic semantic topology tags for Extrude / Revolve sweeps using
 * `firstShapeIndexed`, `lastShapeIndexed`, and `edgeGeneratedIndexed`.
 */
export function buildSweepTopologyTags(
  featureId: string,
  sketchFeatureId: string,
  profileEdgeEntityIds: readonly string[],
  evolution: BRepEvolution,
  faces: readonly RawFaceDescriptor[],
  edges: readonly RawEdgeDescriptor[],
): TopologyTagTable {
  const rawFaceTags: (string | undefined)[] = new Array<string | undefined>(faces.length).fill(
    undefined,
  );

  for (const facePos of evolution.firstShapeIndexed) {
    if (facePos >= 0 && facePos < faces.length) {
      rawFaceTags[facePos] = `${featureId}:capStart`;
    }
  }
  for (const facePos of evolution.lastShapeIndexed) {
    if (facePos >= 0 && facePos < faces.length) {
      rawFaceTags[facePos] = `${featureId}:capEnd`;
    }
  }

  for (const entry of parseIndexedEvolution(evolution.edgeGeneratedIndexed)) {
    const entityId = profileEdgeEntityIds[entry.sourcePos] ?? `edge-${String(entry.sourcePos)}`;
    const wallTag = `${featureId}:wall:${sketchFeatureId}:${entityId}`;
    for (const target of entry.targets) {
      if (
        target.kind === TOP_ABS_FACE &&
        target.resultPos >= 0 &&
        target.resultPos < faces.length &&
        rawFaceTags[target.resultPos] === undefined
      ) {
        rawFaceTags[target.resultPos] = wallTag;
      }
    }
  }

  const filledFaceTags = rawFaceTags.map(
    (tag, idx) => tag ?? `${featureId}:sweepFace:${String(idx)}`,
  );
  const faceTags = finalizeUniqueFaceTags(filledFaceTags, faces);
  const edgeTags = deriveEdgeTagsFromFaces(featureId, faceTags, edges);
  return { faceTags, edgeTags };
}

/**
 * Build deterministic persistent topology tags for Linear / Circular patterns.
 * - For `bodies` mode (`fusedEvolution === undefined`), prefixes each instance `k` as
 *   `${featureId}:inst${k}:${parentTag}` across compound child faces.
 * - For `fuse` mode (`fusedEvolution !== undefined`), creates per-instance prefixed tables
 *   and propagates them cleanly through the boolean fuse evolution.
 */
export function buildPatternTopologyTags(
  featureId: string,
  seedTable: TopologyTagTable,
  instanceCount: number,
  resultFaces: readonly RawFaceDescriptor[],
  resultEdges: readonly RawEdgeDescriptor[],
  fusedEvolution?: BRepEvolution,
): TopologyTagTable {
  const count = Math.max(1, instanceCount);
  if (fusedEvolution !== undefined) {
    const instanceTables: TopologyTagTable[] = [];
    for (let k = 0; k < count; k++) {
      const prefix = `${featureId}:inst${String(k)}`;
      instanceTables.push({
        faceTags: seedTable.faceTags.map((tag) => `${prefix}:${tag}`),
        edgeTags: seedTable.edgeTags.map((tag) => `${prefix}:${tag}`),
      });
    }
    return propagateTopologyTags(
      featureId,
      'boolean',
      instanceTables,
      fusedEvolution,
      resultFaces,
      resultEdges,
    );
  }

  const combinedRaw: string[] = [];
  for (let k = 0; k < count; k++) {
    const prefix = `${featureId}:inst${String(k)}`;
    for (const parentTag of seedTable.faceTags) {
      combinedRaw.push(`${prefix}:${parentTag}`);
    }
  }
  while (combinedRaw.length < resultFaces.length) {
    combinedRaw.push(`${featureId}:patternFace:${String(combinedRaw.length)}`);
  }
  const faceTags = finalizeUniqueFaceTags(combinedRaw.slice(0, resultFaces.length), resultFaces);
  const edgeTags = deriveEdgeTagsFromFaces(featureId, faceTags, resultEdges);
  return { faceTags, edgeTags };
}

/**
 * Build deterministic persistent topology tags for multi-section Lofts using
 * `firstShapeIndexed`, `lastShapeIndexed`, and `edgeGeneratedIndexed`.
 */
export function buildLoftTopologyTags(
  featureId: string,
  sectionCount: number,
  evolution: BRepEvolution,
  resultFaces: readonly RawFaceDescriptor[],
  resultEdges: readonly RawEdgeDescriptor[],
): TopologyTagTable {
  void sectionCount;
  const rawFaceTags: (string | undefined)[] = new Array<string | undefined>(
    resultFaces.length,
  ).fill(undefined);

  for (const facePos of evolution.firstShapeIndexed) {
    if (facePos >= 0 && facePos < resultFaces.length) {
      rawFaceTags[facePos] = `${featureId}:capStart`;
    }
  }
  for (const facePos of evolution.lastShapeIndexed) {
    if (facePos >= 0 && facePos < resultFaces.length) {
      rawFaceTags[facePos] = `${featureId}:capEnd`;
    }
  }

  for (const entry of parseIndexedEvolution(evolution.edgeGeneratedIndexed)) {
    const wallTag = `${featureId}:loftWall:sec${String(entry.inputIdx)}:edge${String(entry.sourcePos)}`;
    for (const target of entry.targets) {
      if (
        target.kind === TOP_ABS_FACE &&
        target.resultPos >= 0 &&
        target.resultPos < resultFaces.length &&
        rawFaceTags[target.resultPos] === undefined
      ) {
        rawFaceTags[target.resultPos] = wallTag;
      }
    }
  }

  for (const entry of parseIndexedEvolution(evolution.generatedIndexed)) {
    const wallTag = `${featureId}:loftWall:sec${String(entry.inputIdx)}:gen${String(entry.sourcePos)}`;
    for (const target of entry.targets) {
      if (
        target.kind === TOP_ABS_FACE &&
        target.resultPos >= 0 &&
        target.resultPos < resultFaces.length &&
        rawFaceTags[target.resultPos] === undefined
      ) {
        rawFaceTags[target.resultPos] = wallTag;
      }
    }
  }

  const filledFaceTags = rawFaceTags.map(
    (tag, idx) => tag ?? `${featureId}:loftFace:${String(idx)}`,
  );
  const faceTags = finalizeUniqueFaceTags(filledFaceTags, resultFaces);
  const edgeTags = deriveEdgeTagsFromFaces(featureId, faceTags, resultEdges);
  return { faceTags, edgeTags };
}

/**
 * Build deterministic persistent topology tags for path Sweeps (`sweepWithHistory`) using
 * `firstShapeIndexed`, `lastShapeIndexed`, `spineGeneratedIndexed`, and `edgeGeneratedIndexed` fallback.
 */
export function buildPathSweepTopologyTags(
  featureId: string,
  profileEdgeEntityIds: readonly string[],
  evolution: BRepEvolution,
  resultFaces: readonly RawFaceDescriptor[],
  resultEdges: readonly RawEdgeDescriptor[],
): TopologyTagTable {
  const rawFaceTags: (string | undefined)[] = new Array<string | undefined>(
    resultFaces.length,
  ).fill(undefined);

  for (const facePos of evolution.firstShapeIndexed) {
    if (facePos >= 0 && facePos < resultFaces.length) {
      rawFaceTags[facePos] = `${featureId}:capStart`;
    }
  }
  for (const facePos of evolution.lastShapeIndexed) {
    if (facePos >= 0 && facePos < resultFaces.length) {
      rawFaceTags[facePos] = `${featureId}:capEnd`;
    }
  }

  // `spineGeneratedIndexed` layout: `[spineEdgePos, profileEdgePos, count, resultFacePos, ...]`.
  let cursor = 0;
  while (cursor + 2 < evolution.spineGeneratedIndexed.length) {
    const spineEdgePos = evolution.spineGeneratedIndexed[cursor++]!;
    const profileEdgePos = evolution.spineGeneratedIndexed[cursor++]!;
    const count = evolution.spineGeneratedIndexed[cursor++]!;
    const entityId = profileEdgeEntityIds[profileEdgePos] ?? `edge-${String(profileEdgePos)}`;
    const wallTag = `${featureId}:sweepWall:s${String(spineEdgePos)}:${entityId}`;
    for (let k = 0; k < count && cursor < evolution.spineGeneratedIndexed.length; k++) {
      const resultFacePos = evolution.spineGeneratedIndexed[cursor++]!;
      if (
        resultFacePos >= 0 &&
        resultFacePos < resultFaces.length &&
        rawFaceTags[resultFacePos] === undefined
      ) {
        rawFaceTags[resultFacePos] = wallTag;
      }
    }
  }

  for (const entry of parseIndexedEvolution(evolution.edgeGeneratedIndexed)) {
    const entityId = profileEdgeEntityIds[entry.sourcePos] ?? `edge-${String(entry.sourcePos)}`;
    const wallTag = `${featureId}:sweepWall:s0:${entityId}`;
    for (const target of entry.targets) {
      if (
        target.kind === TOP_ABS_FACE &&
        target.resultPos >= 0 &&
        target.resultPos < resultFaces.length &&
        rawFaceTags[target.resultPos] === undefined
      ) {
        rawFaceTags[target.resultPos] = wallTag;
      }
    }
  }

  const filledFaceTags = rawFaceTags.map(
    (tag, idx) => tag ?? `${featureId}:sweepFace:${String(idx)}`,
  );
  const faceTags = finalizeUniqueFaceTags(filledFaceTags, resultFaces);
  const edgeTags = deriveEdgeTagsFromFaces(featureId, faceTags, resultEdges);
  return { faceTags, edgeTags };
}

/** Merge multiple TopologyTagTables (in compound child order) into one combined table. */
export function mergeTopologyTagTables(
  tables: readonly TopologyTagTable[],
  resultFaces: readonly RawFaceDescriptor[],
  resultEdges: readonly RawEdgeDescriptor[],
  featureId: string,
): TopologyTagTable {
  const combinedRaw: string[] = [];
  for (const table of tables) {
    combinedRaw.push(...table.faceTags);
  }
  while (combinedRaw.length < resultFaces.length) {
    combinedRaw.push(`${featureId}:compoundFace:${String(combinedRaw.length)}`);
  }
  const faceTags = finalizeUniqueFaceTags(combinedRaw.slice(0, resultFaces.length), resultFaces);
  const edgeTags = deriveEdgeTagsFromFaces(featureId, faceTags, resultEdges);
  return { faceTags, edgeTags };
}

/**
 * Propagate persistent topological tags across a B-Rep operation using collision-free
 * `EvolutionData.*Indexed` arrays, deterministic centroid-ordered splits, and canonical
 * adjacent-face-pair edge naming.
 */
export function propagateTopologyTags(
  featureId: string,
  opKind: TopologyOpKind,
  parentTables: readonly TopologyTagTable[],
  evolution: BRepEvolution,
  resultFaces: readonly RawFaceDescriptor[],
  resultEdges: readonly RawEdgeDescriptor[],
  parentFacesPerInput?: readonly (readonly RawFaceDescriptor[])[],
): TopologyTagTable {
  const rawFaceTags: (string | undefined)[] = new Array<string | undefined>(
    resultFaces.length,
  ).fill(undefined);

  // Track deleted parent faces so geometric fallback never revives a deleted face.
  const deletedParents = new Set<string>();
  for (let i = 0; i + 1 < evolution.deletedIndexed.length; i += 2) {
    deletedParents.add(`${String(evolution.deletedIndexed[i]!)}:${String(evolution.deletedIndexed[i + 1]!)}`);
  }

  const getParentFaceTag = (inputIdx: number, facePos: number): string =>
    parentTables[inputIdx]?.faceTags[facePos] ??
    `${featureId}:in${String(inputIdx)}:face${String(facePos)}`;

  const getParentEdgeTag = (inputIdx: number, edgePos: number): string =>
    parentTables[inputIdx]?.edgeTags[edgePos] ??
    `${featureId}:in${String(inputIdx)}:edge${String(edgePos)}`;

  const formatOpFaceTag = (
    parentTag: string,
    kind: 'modified' | 'generated' | 'unmodified',
  ): string => {
    if (opKind === 'mirror') {
      return `${featureId}:mirror:${parentTag}`;
    }
    if (opKind === 'shell') {
      if (kind === 'modified') {
        return `${featureId}:rim:${parentTag}`;
      }
      if (kind === 'generated') {
        return `${featureId}:offset:${parentTag}`;
      }
    }
    return parentTag;
  };

  // 1. Modified faces inherit parent tag (splits handled deterministically by finalizeUniqueFaceTags).
  for (const entry of parseIndexedEvolution(evolution.modifiedIndexed)) {
    const parentTag = getParentFaceTag(entry.inputIdx, entry.sourcePos);
    const assignedTag = formatOpFaceTag(parentTag, 'modified');
    for (const target of entry.targets) {
      if (
        target.kind === TOP_ABS_FACE &&
        target.resultPos >= 0 &&
        target.resultPos < resultFaces.length &&
        rawFaceTags[target.resultPos] === undefined
      ) {
        rawFaceTags[target.resultPos] = assignedTag;
      }
    }
  }

  // 2. Edge-generated faces (e.g. fillet/chamfer blend faces replacing input edges).
  for (const entry of parseIndexedEvolution(evolution.edgeGeneratedIndexed)) {
    const parentEdgeTag = getParentEdgeTag(entry.inputIdx, entry.sourcePos);
    const generatedTag =
      opKind === 'fillet' || opKind === 'chamfer'
        ? `${featureId}:blend:${parentEdgeTag}`
        : `${featureId}:${opKind}:edgeGen:${parentEdgeTag}`;
    for (const target of entry.targets) {
      if (
        target.kind === TOP_ABS_FACE &&
        target.resultPos >= 0 &&
        target.resultPos < resultFaces.length &&
        rawFaceTags[target.resultPos] === undefined
      ) {
        rawFaceTags[target.resultPos] = generatedTag;
      }
    }
  }

  // 3. Face-generated faces (e.g. shell inner offset walls or boolean tool faces).
  for (const entry of parseIndexedEvolution(evolution.generatedIndexed)) {
    const parentTag = getParentFaceTag(entry.inputIdx, entry.sourcePos);
    const generatedTag = formatOpFaceTag(parentTag, 'generated');
    for (const target of entry.targets) {
      if (
        target.kind === TOP_ABS_FACE &&
        target.resultPos >= 0 &&
        target.resultPos < resultFaces.length &&
        rawFaceTags[target.resultPos] === undefined
      ) {
        rawFaceTags[target.resultPos] = generatedTag;
      }
    }
  }

  // 4. Exact unmodified faces (shared underlying TShape identity recorded by adapter).
  if (evolution.unmodifiedFaces !== undefined) {
    for (const [inputIdx, inputFacePos, resultFacePos] of evolution.unmodifiedFaces) {
      if (
        resultFacePos >= 0 &&
        resultFacePos < resultFaces.length &&
        rawFaceTags[resultFacePos] === undefined &&
        !deletedParents.has(`${String(inputIdx)}:${String(inputFacePos)}`)
      ) {
        rawFaceTags[resultFacePos] = formatOpFaceTag(
          getParentFaceTag(inputIdx, inputFacePos),
          'unmodified',
        );
      }
    }
  }

  // 5. Geometric identity fallback for untouched faces when unmodifiedFaces wasn't supplied.
  if (parentFacesPerInput !== undefined) {
    for (let r = 0; r < resultFaces.length; r++) {
      if (rawFaceTags[r] !== undefined) {
        continue;
      }
      const rf = resultFaces[r]!;
      let bestTag: string | undefined;
      let bestDist = 1e-3;
      for (let inputIdx = 0; inputIdx < parentFacesPerInput.length; inputIdx++) {
        const pFaces = parentFacesPerInput[inputIdx]!;
        for (let fp = 0; fp < pFaces.length; fp++) {
          if (deletedParents.has(`${String(inputIdx)}:${String(fp)}`)) {
            continue;
          }
          const pf = pFaces[fp]!;
          if (pf.surfaceKind !== rf.surfaceKind) {
            continue;
          }
          if (vecDot(pf.normal, rf.normal) < 0.999) {
            continue;
          }
          const dist = vecDist(pf.centroid, rf.centroid);
          const relArea = Math.abs(pf.area - rf.area) / Math.max(pf.area, 1e-6);
          if (dist < bestDist && relArea < 1e-2) {
            bestDist = dist;
            bestTag = getParentFaceTag(inputIdx, fp);
          }
        }
      }
      if (bestTag !== undefined) {
        rawFaceTags[r] = bestTag;
      }
    }
  }

  // 6. Fallback deterministic tags for any remaining newly created untraceable faces.
  const filledFaceTags = rawFaceTags.map(
    (tag, idx) => tag ?? `${featureId}:${opKind}:face:${String(idx)}`,
  );

  const faceTags = finalizeUniqueFaceTags(filledFaceTags, resultFaces);
  const edgeTags = deriveEdgeTagsFromFaces(featureId, faceTags, resultEdges);
  return { faceTags, edgeTags };
}

/** Combine raw face descriptors with a TopologyTagTable into full FaceDescriptors. */
export function attachFaceTags(
  faces: readonly RawFaceDescriptor[],
  table: TopologyTagTable,
): readonly FaceDescriptor[] {
  return faces.map((f, idx) => ({
    ...f,
    topoTag: table.faceTags[idx] ?? `face:${String(f.faceIndex)}`,
  }));
}

/** Combine raw edge descriptors with a TopologyTagTable into full EdgeDescriptors. */
export function attachEdgeTags(
  edges: readonly RawEdgeDescriptor[],
  table: TopologyTagTable,
): readonly EdgeDescriptor[] {
  return edges.map((e, idx) => ({
    ...e,
    topoTag: table.edgeTags[idx] ?? `edge:${String(e.edgeIndex)}`,
  }));
}

function stripSplitSuffix(tag: string): string {
  const idx = tag.indexOf('#split');
  return idx === -1 ? tag : tag.slice(0, idx);
}

/** Strip `#k` suffix and `#splitN` inside `edge(tagA,tagB)#k` to recognize split-descendant edges. */
function canonicalEdgeStem(tag: string): string {
  const hashIdx = tag.lastIndexOf('#');
  const withoutIndex = hashIdx === -1 ? tag : tag.slice(0, hashIdx);
  return withoutIndex.replace(/#split\d+/g, '');
}

/**
 * Resolve a `TopoFaceSelector` against inspected faces and a `TopologyTagTable`:
 * (1) Exact `topoTag` match
 * (2) Split-prefix `topoTag#split*` scored by `(normalHint, centroidHint, areaHint)`
 * (3) Strict geometric fingerprint fallback `(normalHint, centroidHint, areaHint)`
 * (4) Throws `TopologyOperationError('MISSING_TOPOLOGY_REF', ...)` (never silently picks an unrelated face).
 */
export function resolveFaceSelector(
  selector: TopoFaceSelector,
  faces: readonly RawFaceDescriptor[],
  table: TopologyTagTable,
  featureId?: string,
): number {
  const hintNormal = vecNormalizeSafe(selector.normalHint);

  // (1) Exact topoTag match.
  if (selector.topoTag !== undefined && selector.topoTag.length > 0) {
    const exactPos = table.faceTags.indexOf(selector.topoTag);
    if (exactPos !== -1 && exactPos < faces.length) {
      return faces[exactPos]!.faceIndex;
    }

    // (2) Split-prefix match (base tag -> base#split*, or split tag -> sibling base/base#split*).
    const baseTag = stripSplitSuffix(selector.topoTag);
    const splitCandidates: number[] = [];
    for (let i = 0; i < table.faceTags.length && i < faces.length; i++) {
      const candidateTag = table.faceTags[i]!;
      if (candidateTag === baseTag || candidateTag.startsWith(`${baseTag}#split`)) {
        splitCandidates.push(i);
      }
    }

    if (splitCandidates.length > 0) {
      let bestIdx = splitCandidates[0]!;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const i of splitCandidates) {
        const f = faces[i]!;
        const normalDot = vecDot(vecNormalizeSafe(f.normal), hintNormal);
        const normalPenalty = (1 - Math.max(-1, Math.min(1, normalDot))) * 100;
        const dist = vecDist(f.centroid, selector.centroidHint);
        const areaPenalty =
          selector.areaHint !== undefined && selector.areaHint > 1e-6
            ? Math.abs(f.area - selector.areaHint) / selector.areaHint
            : 0;
        const score = dist + normalPenalty + areaPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      return faces[bestIdx]!.faceIndex;
    }
  }

  // (3) Geometric fingerprint fallback.
  // When topoTag was explicitly provided and not found (face deleted), enforce a tight
  // spatial fingerprint so deleted topology never silently binds to an unrelated face.
  const hasExplicitTag = selector.topoTag !== undefined && selector.topoTag.length > 0;
  const minNormalDot = hasExplicitTag ? 0.999 : 0.99;
  const maxCentroidDist = hasExplicitTag
    ? Math.max(0.5, selector.areaHint !== undefined ? 0.1 * Math.sqrt(selector.areaHint) : 0.5)
    : Number.POSITIVE_INFINITY;

  // For legacy tagless selectors (M2 compatibility), prefer exact faceIndex if normal aligns.
  if (!hasExplicitTag) {
    const byIdx = faces.find((f) => f.faceIndex === selector.faceIndex);
    if (byIdx !== undefined && vecDot(vecNormalizeSafe(byIdx.normal), hintNormal) > 0.999) {
      return byIdx.faceIndex;
    }
  }

  let bestFace: RawFaceDescriptor | undefined;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const face of faces) {
    const normalDot = vecDot(vecNormalizeSafe(face.normal), hintNormal);
    if (normalDot < minNormalDot) {
      continue;
    }
    const dist = vecDist(face.centroid, selector.centroidHint);
    if (dist > maxCentroidDist) {
      continue;
    }
    if (
      hasExplicitTag &&
      selector.areaHint !== undefined &&
      selector.areaHint > 1e-6 &&
      Math.abs(face.area - selector.areaHint) / selector.areaHint > 0.25
    ) {
      continue;
    }
    const areaPenalty =
      selector.areaHint !== undefined && selector.areaHint > 1e-6
        ? (Math.abs(face.area - selector.areaHint) / selector.areaHint) * 5
        : 0;
    const score = dist + areaPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestFace = face;
    }
  }

  if (bestFace !== undefined) {
    return bestFace.faceIndex;
  }

  // (4) Explicit diagnostic error — never silently pick an unrelated face.
  throw new TopologyOperationError(
    'MISSING_TOPOLOGY_REF',
    `Failed to resolve face selector${selector.topoTag !== undefined ? ` ("${selector.topoTag}")` : ` (index=${String(selector.faceIndex)})`}`,
    { featureId },
  );
}

/**
 * Resolve a `TopoEdgeSelector` against inspected edges and a `TopologyTagTable`:
 * (1) Exact `topoTag` match
 * (2) Split-descendant edge stem match (`edge(baseA,baseB)` ignoring `#splitN` / `#k`) scored by `(midPointHint, tangentHint, lengthHint)`
 * (3) Strict geometric fingerprint fallback `(midPointHint, tangentHint, lengthHint)`
 * (4) Throws `TopologyOperationError('MISSING_TOPOLOGY_REF', ...)` (never silently picks an unrelated edge).
 */
export function resolveEdgeSelector(
  selector: TopoEdgeSelector,
  edges: readonly RawEdgeDescriptor[],
  table: TopologyTagTable,
  featureId?: string,
): number {
  const hintTangent = vecNormalizeSafe(selector.tangentHint);

  // (1) Exact topoTag match.
  if (selector.topoTag !== undefined && selector.topoTag.length > 0) {
    const exactPos = table.edgeTags.indexOf(selector.topoTag);
    if (exactPos !== -1 && exactPos < edges.length) {
      return edges[exactPos]!.edgeIndex;
    }

    // (2) Split-descendant edge stem match.
    const targetStem = canonicalEdgeStem(selector.topoTag);
    const stemCandidates: number[] = [];
    for (let i = 0; i < table.edgeTags.length && i < edges.length; i++) {
      if (canonicalEdgeStem(table.edgeTags[i]!) === targetStem) {
        stemCandidates.push(i);
      }
    }

    if (stemCandidates.length > 0) {
      let bestIdx = stemCandidates[0]!;
      let bestScore = Number.POSITIVE_INFINITY;
      for (const i of stemCandidates) {
        const e = edges[i]!;
        const tanDot = Math.abs(vecDot(vecNormalizeSafe(e.tangent), hintTangent));
        const tanPenalty = (1 - Math.min(1, tanDot)) * 100;
        const dist = vecDist(e.midPoint, selector.midPointHint);
        const lenPenalty =
          selector.lengthHint !== undefined && selector.lengthHint > 1e-6
            ? Math.abs(e.length - selector.lengthHint) / selector.lengthHint
            : 0;
        const score = dist + tanPenalty + lenPenalty;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      return edges[bestIdx]!.edgeIndex;
    }
  }

  // (3) Strict geometric fingerprint fallback.
  const hasExplicitTag = selector.topoTag !== undefined && selector.topoTag.length > 0;
  const minTangentDot = 0.995;
  const maxMidDist = hasExplicitTag
    ? Math.max(0.5, selector.lengthHint !== undefined ? 0.1 * selector.lengthHint : 0.5)
    : Math.max(1.0, selector.lengthHint !== undefined ? 0.25 * selector.lengthHint : 1.0);

  let bestEdge: RawEdgeDescriptor | undefined;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const edge of edges) {
    if (edge.isSeam) {
      continue;
    }
    const tanDot = Math.abs(vecDot(vecNormalizeSafe(edge.tangent), hintTangent));
    if (tanDot < minTangentDot) {
      continue;
    }
    const dist = vecDist(edge.midPoint, selector.midPointHint);
    if (dist > maxMidDist) {
      continue;
    }
    if (
      selector.lengthHint !== undefined &&
      selector.lengthHint > 1e-6 &&
      Math.abs(edge.length - selector.lengthHint) / selector.lengthHint > 0.25
    ) {
      continue;
    }
    const lenPenalty =
      selector.lengthHint !== undefined && selector.lengthHint > 1e-6
        ? (Math.abs(edge.length - selector.lengthHint) / selector.lengthHint) * 5
        : 0;
    const score = dist + lenPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestEdge = edge;
    }
  }

  if (bestEdge !== undefined) {
    return bestEdge.edgeIndex;
  }

  // (4) Explicit diagnostic error — never silently pick an unrelated edge.
  throw new TopologyOperationError(
    'MISSING_TOPOLOGY_REF',
    `Failed to resolve edge selector${selector.topoTag !== undefined ? ` ("${selector.topoTag}")` : ` (index=${String(selector.edgeIndex)})`}`,
    { featureId },
  );
}
