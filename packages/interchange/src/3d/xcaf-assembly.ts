import type {
  AffineMatrix3x4,
  BRepKernel,
  ShapeId,
  StepSchema,
  XcafColor3,
  XcafExportNode,
  XcafImportedNode,
  XcafLocation,
} from '@sjcad/kernel';
import { auditStepSyntax, type StepSyntaxAuditResult } from './step-roundtrip.js';

/** Identity row-major 3x4 affine placement matrix. */
export const IDENTITY_MATRIX_3X4: AffineMatrix3x4 = [
  1, 0, 0, 0,
  0, 1, 0, 0,
  0, 0, 1, 0,
];

const ORTHONORMAL_TOLERANCE = 1e-9;
const GIMBAL_COS_EPS = 1e-12;

/** Structured error codes for multi-level XCAF STEP assembly interchange. */
export type XcafAssemblyErrorCode =
  | 'EMPTY_TREE'
  | 'INVALID_NODE'
  | 'INVALID_TRANSFORM'
  | 'INVALID_COLOR'
  | 'INVALID_STEP'
  | 'ROUNDTRIP_MISMATCH';

/** Structured error emitted by multi-level XCAF assembly export/import/verification. */
export class XcafAssemblyError extends RangeError {
  readonly code: XcafAssemblyErrorCode;

  constructor(code: XcafAssemblyErrorCode, message: string) {
    super(message);
    this.name = 'XcafAssemblyError';
    this.code = code;
  }
}

/**
 * Structural node contract for multi-level XCAF STEP AP242 assembly export.
 * Intentionally depends ONLY on `@sjcad/kernel` types so `@sjcad/interchange` remains acyclic.
 */
export interface AssemblyXcafNode {
  readonly name: string;
  /** Solid/compound shape handle; omit for pure-assembly container nodes that have children. */
  readonly shapeId?: ShapeId | undefined;
  /** Explicit assembly container flag (implied when `shapeId` is omitted). */
  readonly assembly?: boolean | undefined;
  /** Optional sRGB color tuple with channels in `[0, 1]`. */
  readonly color?: XcafColor3 | undefined;
  /** Placement relative to parent node (defaults to identity). */
  readonly matrix3x4?: AffineMatrix3x4 | undefined;
  /** Nested subassembly or leaf part children. */
  readonly children?: readonly AssemblyXcafNode[] | undefined;
}

/** Root structural tree input for `exportAssemblyToXcafStep` & `verifyXcafAssemblyRoundTrip`. */
export interface AssemblyXcafExportTree {
  readonly roots: readonly AssemblyXcafNode[];
}

/** Options for exporting a multi-level assembly tree to XCAF STEP. */
export interface XcafAssemblyExportOptions {
  readonly schema?: StepSchema | undefined;
}

/** Result of exporting a multi-level assembly tree to XCAF STEP. */
export interface XcafAssemblyExportResult {
  readonly stepText: string;
  readonly schema: StepSchema;
  readonly audit: StepSyntaxAuditResult;
  readonly leafCount: number;
  readonly bomQuantities: Readonly<Record<string, number>>;
}

/** Flattened leaf instance reconstructed from an imported XCAF STEP document. */
export interface ImportedXcafLeaf {
  readonly name: string;
  readonly path: readonly string[];
  readonly color: XcafColor3 | null;
  readonly localMatrix3x4: AffineMatrix3x4;
  readonly worldMatrix3x4: AffineMatrix3x4;
  readonly shapeId: ShapeId | null;
}

/**
 * Imported multi-level XCAF assembly with handle-tracked `releaseAll()` (`P-13 = 0` leaks).
 */
export interface ImportedXcafAssembly extends Disposable {
  readonly roots: readonly XcafImportedNode[];
  readonly leaves: readonly ImportedXcafLeaf[];
  readonly bomQuantities: Readonly<Record<string, number>>;
  readonly shapeIds: readonly ShapeId[];
  releaseAll(): void;
}

/** Options for `verifyXcafAssemblyRoundTrip`. */
export interface XcafRoundTripOptions {
  readonly schema?: StepSchema | undefined;
  readonly placementToleranceMm?: number | undefined;
  readonly rotationTolerance?: number | undefined;
  readonly colorTolerance?: number | undefined;
  readonly checkDeterminism?: boolean | undefined;
}

/** Per-leaf comparison metrics produced by `verifyXcafAssemblyRoundTrip`. */
export interface XcafRoundTripLeafDiff {
  readonly name: string;
  readonly translationErrorMm: number;
  readonly rotationMatrixMaxError: number;
  readonly colorMaxError: number;
}

/** Full round-trip verification report (`A-07`, `K-08`, `P-13 = 0`). */
export interface XcafAssemblyRoundTripReport {
  readonly passed: boolean;
  readonly schema: StepSchema;
  readonly stepBytes: number;
  readonly deterministic: boolean;
  readonly exportedLeafCount: number;
  readonly importedLeafCount: number;
  readonly bomMatches: boolean;
  readonly namesMatch: boolean;
  readonly colorsMatch: boolean;
  readonly maxTranslationErrorMm: number;
  readonly maxRotationMatrixError: number;
  readonly maxColorError: number;
  readonly exportedBom: Readonly<Record<string, number>>;
  readonly importedBom: Readonly<Record<string, number>>;
  readonly leafDiffs: readonly XcafRoundTripLeafDiff[];
  readonly errors: readonly string[];
}

function validateRigidMatrix3x4(m: AffineMatrix3x4, label: string): void {
  if (m.length !== 12) {
    throw new XcafAssemblyError(
      'INVALID_TRANSFORM',
      `${label} must have 12 elements; received ${String(m.length)}.`,
    );
  }
  for (let i = 0; i < 12; i += 1) {
    if (!Number.isFinite(m[i])) {
      throw new XcafAssemblyError(
        'INVALID_TRANSFORM',
        `${label}[${String(i)}] must be finite; received ${String(m[i])}.`,
      );
    }
  }
  const r = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]] as const;
  for (let c0 = 0; c0 < 3; c0 += 1) {
    for (let c1 = c0; c1 < 3; c1 += 1) {
      const dot =
        r[c0]! * r[c1]! + r[3 + c0]! * r[3 + c1]! + r[6 + c0]! * r[6 + c1]!;
      const expected = c0 === c1 ? 1 : 0;
      if (Math.abs(dot - expected) > ORTHONORMAL_TOLERANCE) {
        throw new XcafAssemblyError(
          'INVALID_TRANSFORM',
          `${label} linear block is not orthonormal (dot[${String(c0)},${String(c1)}]=${String(dot)}).`,
        );
      }
    }
  }
  const det =
    r[0] * (r[4] * r[8] - r[5] * r[7]) -
    r[1] * (r[3] * r[8] - r[5] * r[6]) +
    r[2] * (r[3] * r[7] - r[4] * r[6]);
  if (!Number.isFinite(det) || Math.abs(det - 1) > ORTHONORMAL_TOLERANCE) {
    throw new XcafAssemblyError(
      'INVALID_TRANSFORM',
      `${label} linear block must have det(R) = +1; received ${String(det)}.`,
    );
  }
}

function validateColor3(color: XcafColor3, label: string): void {
  if (color.length !== 3) {
    throw new XcafAssemblyError(
      'INVALID_COLOR',
      `${label} must have 3 sRGB components; received ${String(color.length)}.`,
    );
  }
  for (let i = 0; i < 3; i += 1) {
    const c = color[i]!;
    if (!Number.isFinite(c) || c < 0 || c > 1) {
      throw new XcafAssemblyError(
        'INVALID_COLOR',
        `${label}[${String(i)}] must be finite in [0, 1]; received ${String(c)}.`,
      );
    }
  }
}

function isIdentityMatrix3x4(m: AffineMatrix3x4, tol = 1e-12): boolean {
  for (let i = 0; i < 12; i += 1) {
    if (Math.abs(m[i]! - IDENTITY_MATRIX_3X4[i]!) > tol) {
      return false;
    }
  }
  return true;
}

/** Compose two row-major 3x4 affine matrices: `result = parent * child`. */
export function composeAffineMatrix3x4(
  parent: AffineMatrix3x4,
  child: AffineMatrix3x4,
): AffineMatrix3x4 {
  const r00 = parent[0] * child[0] + parent[1] * child[4] + parent[2] * child[8];
  const r01 = parent[0] * child[1] + parent[1] * child[5] + parent[2] * child[9];
  const r02 = parent[0] * child[2] + parent[1] * child[6] + parent[2] * child[10];
  const tx = parent[0] * child[3] + parent[1] * child[7] + parent[2] * child[11] + parent[3];

  const r10 = parent[4] * child[0] + parent[5] * child[4] + parent[6] * child[8];
  const r11 = parent[4] * child[1] + parent[5] * child[5] + parent[6] * child[9];
  const r12 = parent[4] * child[2] + parent[5] * child[6] + parent[6] * child[10];
  const ty = parent[4] * child[3] + parent[5] * child[7] + parent[6] * child[11] + parent[7];

  const r20 = parent[8] * child[0] + parent[9] * child[4] + parent[10] * child[8];
  const r21 = parent[8] * child[1] + parent[9] * child[5] + parent[10] * child[9];
  const r22 = parent[8] * child[2] + parent[9] * child[6] + parent[10] * child[10];
  const tz = parent[8] * child[3] + parent[9] * child[7] + parent[10] * child[11] + parent[11];

  return [r00, r01, r02, tx, r10, r11, r12, ty, r20, r21, r22, tz];
}

/**
 * Construct a row-major 3x4 affine placement matrix from OCCT XCAF `Rz(rz) * Ry(ry) * Rx(rx)`
 * Euler angles and `(tx, ty, tz)` translation.
 */
export function eulerXYZToAffineMatrix3x4(
  rx: number,
  ry: number,
  rz: number,
  tx = 0,
  ty = 0,
  tz = 0,
): AffineMatrix3x4 {
  const vals = [rx, ry, rz, tx, ty, tz];
  for (let i = 0; i < vals.length; i += 1) {
    if (!Number.isFinite(vals[i])) {
      throw new XcafAssemblyError(
        'INVALID_TRANSFORM',
        `eulerXYZToAffineMatrix3x4 argument[${String(i)}] must be finite.`,
      );
    }
  }
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  return [
    cz * cy,
    cz * sy * sx - sz * cx,
    cz * sy * cx + sz * sx,
    tx,
    sz * cy,
    sz * sy * sx + cz * cx,
    sz * sy * cx - cz * sx,
    ty,
    -sy,
    cy * sx,
    cy * cx,
    tz,
  ];
}

/**
 * Convert a rigid row-major `AffineMatrix3x4` into an `XcafLocation` (`tx, ty, tz, rx, ry, rz`)
 * using OCCT's verified `Rz(rz) * Ry(ry) * Rx(rx)` convention with gimbal-safe singularity recovery.
 */
export function affineMatrix3x4ToXcafLocation(matrix3x4: AffineMatrix3x4): XcafLocation {
  validateRigidMatrix3x4(matrix3x4, 'matrix3x4');

  const r00 = matrix3x4[0];
  const r01 = matrix3x4[1];
  const r10 = matrix3x4[4];
  const r11 = matrix3x4[5];
  const r20 = matrix3x4[8];
  const r21 = matrix3x4[9];
  const r22 = matrix3x4[10];

  const sinY = Math.max(-1, Math.min(1, -r20));
  const cosY = Math.hypot(r00, r10);
  const ry = Math.atan2(sinY, cosY);

  let rx: number;
  let rz: number;
  if (cosY > GIMBAL_COS_EPS) {
    rx = Math.atan2(r21, r22);
    rz = Math.atan2(r10, r00);
  } else {
    rz = 0;
    rx = r20 < 0 ? Math.atan2(r01, r11) : Math.atan2(-r01, r11);
  }

  return {
    tx: matrix3x4[3],
    ty: matrix3x4[7],
    tz: matrix3x4[11],
    rx,
    ry,
    rz,
  };
}

interface ExpectedLeafRecord {
  readonly name: string;
  readonly path: readonly string[];
  readonly color: XcafColor3 | null;
  readonly worldMatrix3x4: AffineMatrix3x4;
}

function collectExpectedLeaves(
  nodes: readonly AssemblyXcafNode[],
  parentWorld: AffineMatrix3x4,
  pathPrefix: readonly string[],
  out: ExpectedLeafRecord[],
): void {
  for (const node of nodes) {
    const local = node.matrix3x4 ?? IDENTITY_MATRIX_3X4;
    const world = composeAffineMatrix3x4(parentWorld, local);
    const nextPath = [...pathPrefix, node.name];
    const hasChildren = node.children !== undefined && node.children.length > 0;
    if (hasChildren) {
      collectExpectedLeaves(node.children!, world, nextPath, out);
    } else {
      out.push({
        name: node.name,
        path: nextPath,
        color: node.color ?? null,
        worldMatrix3x4: world,
      });
    }
  }
}

function buildBomQuantitiesFromNames(names: readonly string[]): Readonly<Record<string, number>> {
  const counts = new Map<string, number>();
  for (const name of names) {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const sortedKeys = [...counts.keys()].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const bom: Record<string, number> = {};
  for (const key of sortedKeys) {
    bom[key] = counts.get(key)!;
  }
  return bom;
}

function convertNodeToXcafExport(node: AssemblyXcafNode, isRoot: boolean): XcafExportNode {
  if (typeof node.name !== 'string' || node.name.trim().length === 0) {
    throw new XcafAssemblyError('INVALID_NODE', 'AssemblyXcafNode requires a non-empty name.');
  }
  const hasChildren = node.children !== undefined && node.children.length > 0;
  if (node.shapeId === undefined && !hasChildren) {
    throw new XcafAssemblyError(
      'INVALID_NODE',
      `Pure-assembly node "${node.name}" without shapeId requires at least one child.`,
    );
  }
  if (node.color !== undefined) {
    validateColor3(node.color, `node["${node.name}"].color`);
  }
  let location: XcafLocation | undefined;
  if (node.matrix3x4 !== undefined) {
    validateRigidMatrix3x4(node.matrix3x4, `node["${node.name}"].matrix3x4`);
    if (isRoot) {
      if (!isIdentityMatrix3x4(node.matrix3x4)) {
        throw new XcafAssemblyError(
          'INVALID_TRANSFORM',
          `Root XCAF assembly node "${node.name}" must have identity placement; place transformed components as children.`,
        );
      }
    } else {
      location = affineMatrix3x4ToXcafLocation(node.matrix3x4);
    }
  }

  const children = hasChildren
    ? node.children!.map((child) => convertNodeToXcafExport(child, false))
    : undefined;

  return {
    ...(node.shapeId !== undefined ? { shapeId: node.shapeId } : {}),
    name: node.name,
    ...(node.assembly === true || node.shapeId === undefined ? { assembly: true } : {}),
    ...(node.color !== undefined ? { color: node.color } : {}),
    ...(location !== undefined ? { location } : {}),
    ...(children !== undefined ? { children } : {}),
  };
}

/** Collapse STEP line-wrapping whitespace outside quoted string literals. */
function unwrapStepStatement(stmt: string): string {
  let out = '';
  let inString = false;
  for (let i = 0; i < stmt.length; i += 1) {
    const ch = stmt[i]!;
    if (inString) {
      out += ch;
      if (ch === "'") {
        if (stmt[i + 1] === "'") {
          out += "'";
          i += 1;
        } else {
          inString = false;
        }
      }
      continue;
    }
    if (ch === "'") {
      inString = true;
      out += ch;
    } else if (ch === '\r' || ch === '\n' || ch === ' ' || ch === '\t') {
      continue;
    } else {
      out += ch;
    }
  }
  return out;
}

/**
 * Canonicalize process-global monotonic `NEXT_ASSEMBLY_USAGE_OCCURRENCE` ID counters emitted
 * by OCCT's `STEPCAFControl_Writer` (`'1'`, `'2'`, ... incrementing across calls in one WASM
 * session, which also shifts 72-column line wraps as digit width grows) into deterministic
 * 1-based document-order IDs (`K-08` byte determinism).
 */
export function canonicalizeXcafAssemblyStep(stepText: string): string {
  let occurrenceSeq = 0;
  return stepText.replace(
    /\bNEXT_ASSEMBLY_USAGE_OCCURRENCE\(\s*'\d+'[\s\S]*?\);/g,
    (stmt) => {
      occurrenceSeq += 1;
      const singleLine = unwrapStepStatement(stmt);
      return singleLine.replace(
        /^NEXT_ASSEMBLY_USAGE_OCCURRENCE\('\d+',/,
        `NEXT_ASSEMBLY_USAGE_OCCURRENCE('${String(occurrenceSeq)}',`,
      );
    },
  );
}

/**
 * Export a multi-level structural `AssemblyXcafExportTree` to ISO-10303-21 XCAF STEP
 * (default `AP242`) with verified `Rz * Ry * Rx` Euler placements, `auditStepSyntax`
 * validation, and `K-08` deterministic STEP text output.
 */
export function exportAssemblyToXcafStep(
  kernel: BRepKernel,
  tree: AssemblyXcafExportTree,
  options?: XcafAssemblyExportOptions,
): XcafAssemblyExportResult {
  if (!Array.isArray(tree.roots) || tree.roots.length === 0) {
    throw new XcafAssemblyError(
      'EMPTY_TREE',
      'AssemblyXcafExportTree requires at least one root node.',
    );
  }

  const schema: StepSchema = options?.schema ?? 'AP242';
  const exportNodes = tree.roots.map((root) => convertNodeToXcafExport(root, true));
  const expectedLeaves: ExpectedLeafRecord[] = [];
  collectExpectedLeaves(tree.roots, IDENTITY_MATRIX_3X4, [], expectedLeaves);

  const rawStepText = kernel.exportXcafStep(exportNodes, { schema });
  const stepText = canonicalizeXcafAssemblyStep(rawStepText);
  const audit = auditStepSyntax(stepText, schema);
  if (!audit.valid) {
    throw new XcafAssemblyError(
      'INVALID_STEP',
      `Exported XCAF STEP failed ${schema} syntax audit: ${audit.errors.join('; ')}.`,
    );
  }

  return {
    stepText,
    schema,
    audit,
    leafCount: expectedLeaves.length,
    bomQuantities: buildBomQuantitiesFromNames(expectedLeaves.map((l) => l.name)),
  };
}

function collectImportedLeaves(
  nodes: readonly XcafImportedNode[],
  parentWorld: AffineMatrix3x4,
  pathPrefix: readonly string[],
  out: ImportedXcafLeaf[],
): void {
  for (const node of nodes) {
    const world = composeAffineMatrix3x4(parentWorld, node.location);
    const nextPath = [...pathPrefix, node.name];
    if (node.children.length > 0) {
      collectImportedLeaves(node.children, world, nextPath, out);
    } else {
      out.push({
        name: node.name,
        path: nextPath,
        color: node.color,
        localMatrix3x4: node.location,
        worldMatrix3x4: world,
        shapeId: node.shapeId,
      });
    }
  }
}

/**
 * Import a multi-level XCAF STEP document, composing hierarchical `AffineMatrix3x4` placements
 * down to every leaf instance, extracting leaf names, sRGB colors, world placements, and BOM
 * quantities, with guaranteed `releaseAll()` / `Symbol.dispose` cleanup (`P-13 = 0`).
 */
export function importAssemblyFromXcafStep(
  kernel: BRepKernel,
  stepText: string,
): ImportedXcafAssembly {
  if (typeof stepText !== 'string' || stepText.trim().length === 0) {
    throw new XcafAssemblyError(
      'INVALID_STEP',
      'XCAF STEP import requires a non-empty STEP document string.',
    );
  }
  const audit = auditStepSyntax(stepText);
  if (!audit.valid) {
    throw new XcafAssemblyError(
      'INVALID_STEP',
      `Corrupt or invalid STEP document rejected before import: ${audit.errors.join('; ')}.`,
    );
  }

  const imported = kernel.importXcafStep(stepText);
  const shapeIds = imported.shapeIds;
  let released = false;
  const releaseAll = (): void => {
    if (released) {
      return;
    }
    released = true;
    for (let i = shapeIds.length - 1; i >= 0; i -= 1) {
      kernel.releaseShape(shapeIds[i]!);
    }
  };

  try {
    if (imported.roots.length === 0) {
      throw new XcafAssemblyError(
        'INVALID_STEP',
        'Imported XCAF STEP document contained zero root assembly/part nodes.',
      );
    }
    const leaves: ImportedXcafLeaf[] = [];
    collectImportedLeaves(imported.roots, IDENTITY_MATRIX_3X4, [], leaves);
    const bomQuantities = buildBomQuantitiesFromNames(leaves.map((l) => l.name));

    return {
      roots: imported.roots,
      leaves,
      bomQuantities,
      shapeIds,
      releaseAll,
      [Symbol.dispose]: releaseAll,
    };
  } catch (error: unknown) {
    releaseAll();
    throw error;
  }
}

function translationDistanceMm(a: AffineMatrix3x4, b: AffineMatrix3x4): number {
  return Math.hypot(a[3] - b[3], a[7] - b[7], a[11] - b[11]);
}

function rotationMatrixMaxDiff(a: AffineMatrix3x4, b: AffineMatrix3x4): number {
  const indices = [0, 1, 2, 4, 5, 6, 8, 9, 10] as const;
  let maxErr = 0;
  for (const idx of indices) {
    const err = Math.abs(a[idx] - b[idx]);
    if (err > maxErr) {
      maxErr = err;
    }
  }
  return maxErr;
}

function colorMaxDiff(a: XcafColor3 | null, b: XcafColor3 | null): number {
  if (a === null && b === null) {
    return 0;
  }
  if (a === null || b === null) {
    return 1;
  }
  return Math.max(
    Math.abs(a[0] - b[0]),
    Math.abs(a[1] - b[1]),
    Math.abs(a[2] - b[2]),
  );
}

/**
 * Execute a full multi-level XCAF STEP AP242 export -> re-import verification (`A-07`, `K-08`),
 * comparing leaf count, BOM quantities, leaf names, sRGB colors (`<= 1e-3`), and composed world
 * placement translation/rotation errors (`<= 1e-6 mm`), releasing all handles in `finally` (`P-13 = 0`).
 */
export function verifyXcafAssemblyRoundTrip(
  kernel: BRepKernel,
  tree: AssemblyXcafExportTree,
  options?: XcafRoundTripOptions,
): XcafAssemblyRoundTripReport {
  const schema: StepSchema = options?.schema ?? 'AP242';
  const placementTolMm = options?.placementToleranceMm ?? 1e-6;
  const rotationTol = options?.rotationTolerance ?? 1e-6;
  const colorTol = options?.colorTolerance ?? 1e-3;
  const checkDeterminism = options?.checkDeterminism ?? true;

  const exported1 = exportAssemblyToXcafStep(kernel, tree, { schema });
  const deterministic = checkDeterminism
    ? exported1.stepText === exportAssemblyToXcafStep(kernel, tree, { schema }).stepText
    : true;

  const expectedLeaves: ExpectedLeafRecord[] = [];
  collectExpectedLeaves(tree.roots, IDENTITY_MATRIX_3X4, [], expectedLeaves);

  const imported = importAssemblyFromXcafStep(kernel, exported1.stepText);
  try {
    const errors: string[] = [];
    if (!deterministic) {
      errors.push('K-08 determinism failure: repeated XCAF STEP exports were not byte-identical.');
    }

    const exportedBom = exported1.bomQuantities;
    const importedBom = imported.bomQuantities;

    const exportedBomKeys = Object.keys(exportedBom);
    const importedBomKeys = Object.keys(importedBom);
    const bomMatches =
      exportedBomKeys.length === importedBomKeys.length &&
      exportedBomKeys.every((k, i) => k === importedBomKeys[i] && exportedBom[k] === importedBom[k]);
    if (!bomMatches) {
      errors.push(
        `BOM mismatch: expected ${JSON.stringify(exportedBom)}, imported ${JSON.stringify(importedBom)}.`,
      );
    }

    if (expectedLeaves.length !== imported.leaves.length) {
      errors.push(
        `Leaf count mismatch: expected ${String(expectedLeaves.length)}, imported ${String(imported.leaves.length)}.`,
      );
    }

    // Match each expected leaf greedily to the closest unused imported leaf with the same name
    // (or fallback index if names differ) so ordering differences within STEP entities remain accurate.
    const usedImported = new Array<boolean>(imported.leaves.length).fill(false);
    const leafDiffs: XcafRoundTripLeafDiff[] = [];
    let namesMatch = expectedLeaves.length === imported.leaves.length;
    let maxTranslationErrorMm = 0;
    let maxRotationMatrixError = 0;
    let maxColorError = 0;

    for (let i = 0; i < expectedLeaves.length; i += 1) {
      const exp = expectedLeaves[i]!;
      let bestIdx = -1;
      let bestScore = Number.POSITIVE_INFINITY;

      for (let j = 0; j < imported.leaves.length; j += 1) {
        if (usedImported[j]) {
          continue;
        }
        const cand = imported.leaves[j]!;
        if (cand.name !== exp.name) {
          continue;
        }
        const score =
          translationDistanceMm(exp.worldMatrix3x4, cand.worldMatrix3x4) +
          rotationMatrixMaxDiff(exp.worldMatrix3x4, cand.worldMatrix3x4);
        if (score < bestScore) {
          bestScore = score;
          bestIdx = j;
        }
      }

      if (bestIdx < 0) {
        namesMatch = false;
        errors.push(`Missing imported leaf matching name "${exp.name}" (path "${exp.path.join('/')}").`);
        continue;
      }

      usedImported[bestIdx] = true;
      const actual = imported.leaves[bestIdx]!;
      const tErr = translationDistanceMm(exp.worldMatrix3x4, actual.worldMatrix3x4);
      const rErr = rotationMatrixMaxDiff(exp.worldMatrix3x4, actual.worldMatrix3x4);
      const cErr = colorMaxDiff(exp.color, actual.color);

      if (tErr > maxTranslationErrorMm) maxTranslationErrorMm = tErr;
      if (rErr > maxRotationMatrixError) maxRotationMatrixError = rErr;
      if (cErr > maxColorError) maxColorError = cErr;

      leafDiffs.push({
        name: exp.name,
        translationErrorMm: tErr,
        rotationMatrixMaxError: rErr,
        colorMaxError: cErr,
      });

      if (tErr > placementTolMm) {
        errors.push(
          `Leaf "${exp.name}" translation error ${String(tErr)} mm exceeds ${String(placementTolMm)} mm.`,
        );
      }
      if (rErr > rotationTol) {
        errors.push(
          `Leaf "${exp.name}" rotation matrix error ${String(rErr)} exceeds ${String(rotationTol)}.`,
        );
      }
      if (cErr > colorTol) {
        errors.push(
          `Leaf "${exp.name}" sRGB color error ${String(cErr)} exceeds ${String(colorTol)}.`,
        );
      }
    }

    const colorsMatch = maxColorError <= colorTol;
    const passed =
      errors.length === 0 &&
      deterministic &&
      bomMatches &&
      namesMatch &&
      colorsMatch &&
      maxTranslationErrorMm <= placementTolMm &&
      maxRotationMatrixError <= rotationTol;

    return {
      passed,
      schema,
      stepBytes: exported1.stepText.length,
      deterministic,
      exportedLeafCount: expectedLeaves.length,
      importedLeafCount: imported.leaves.length,
      bomMatches,
      namesMatch,
      colorsMatch,
      maxTranslationErrorMm,
      maxRotationMatrixError,
      maxColorError,
      exportedBom,
      importedBom,
      leafDiffs,
      errors,
    };
  } finally {
    imported.releaseAll();
  }
}
