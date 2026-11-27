/**
 * `H-06` VDA 4955 (`< 0.020 mm`) Sub-Threshold Feature Export Warning Report.
 *
 * Distinct from `X-13` (`checkShapePdq` in `@sjcad/kernel`):
 * - Under the `horology` precision profile, `X-13` enforces `minFeatureSizeMm = 0.001 mm`
 *   so valid `m = 0.05 mm` watch gears PASS PDQ (`0` violations).
 * - Downstream general/automotive STEP/IGES receivers enforcing default VDA 4955
 *   (`0.020 mm`) will flag or heal away valid horological tip lands (`~0.0136 mm`) and
 *   micro fillets.
 * - `analyzeVda4955SubThresholdFeatures()` runs strictly through read-only
 *   `getEdgeDescriptors()` and `getFaceDescriptors()` (`P-13 = 0`), explicitly excluding
 *   analytical sphere/cone UV pole/apex singularities (`<= 1e-12 mm`).
 */

import {
  VDA_4955_DEFAULT_THRESHOLD_MM,
  type BRepKernel,
  type RawEdgeDescriptor,
  type RawFaceDescriptor,
  type ShapeId,
} from '@sjcad/kernel';
import { HorologyMathError } from '../iso-286.js';

/** Upper bound for true UV-parameterization pole/apex edge singularities (matching `pdq-checker.ts`). */
const PARAMETRIC_POLE_EDGE_EPSILON_MM = 1e-12;

export interface SubThresholdEdgeWarning {
  readonly edgeIndex: number;
  readonly curveKind: string;
  readonly lengthMm: number;
  readonly thresholdMm: number;
}

export interface SubThresholdFaceWarning {
  readonly faceIndex: number;
  readonly surfaceKind: string;
  readonly areaMm2: number;
  readonly thresholdMm2: number;
}

export interface SubThresholdExportWarningReport {
  readonly standard: 'VDA_4955';
  readonly thresholdMm: number;
  readonly areaThresholdMm2: number;
  readonly hasWarnings: boolean;
  readonly subThresholdEdgeCount: number;
  readonly subThresholdFaceCount: number;
  readonly minEdgeLengthMm: number | null;
  readonly minFaceAreaMm2: number | null;
  readonly inspectedEdgeCount: number;
  readonly inspectedFaceCount: number;
  readonly edgeWarnings: readonly SubThresholdEdgeWarning[];
  readonly faceWarnings: readonly SubThresholdFaceWarning[];
  readonly advisoryMessage: string;
}

function isParametricPoleOrApexEdge(
  edge: RawEdgeDescriptor,
  facesByIndex: ReadonlyMap<number, RawFaceDescriptor>,
): boolean {
  if (
    !Number.isFinite(edge.length) ||
    edge.length < 0 ||
    edge.length > PARAMETRIC_POLE_EDGE_EPSILON_MM
  ) {
    return false;
  }
  if (edge.adjacentFaceIndices.length !== 1) {
    return false;
  }
  const adjFaceIndex = edge.adjacentFaceIndices[0];
  if (adjFaceIndex === undefined) {
    return false;
  }
  const adjFace = facesByIndex.get(adjFaceIndex);
  if (adjFace === undefined) {
    return false;
  }
  return adjFace.surfaceKind === 'sphere' || adjFace.surfaceKind === 'cone';
}

/**
 * Inspect a B-Rep shape for edges `< thresholdMm` (`0.020 mm` VDA 4955 default) and
 * faces `< thresholdMm^2` (`4e-4 mm^2`), emitting a deterministic non-blocking export
 * warning report with zero handle allocations (`P-13 = 0`).
 */
export function analyzeVda4955SubThresholdFeatures(
  kernel: BRepKernel,
  shapeId: ShapeId,
  thresholdMm = VDA_4955_DEFAULT_THRESHOLD_MM,
): SubThresholdExportWarningReport {
  if (!Number.isFinite(thresholdMm) || thresholdMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `VDA 4955 thresholdMm (${String(thresholdMm)}) must be finite and > 0 mm.`,
    );
  }

  const areaThresholdMm2 = thresholdMm * thresholdMm;
  const faces = kernel.getFaceDescriptors(shapeId);
  const facesByIndex = new Map<number, RawFaceDescriptor>();
  const faceWarnings: SubThresholdFaceWarning[] = [];
  let minFaceAreaMm2: number | null = null;

  for (const face of faces) {
    facesByIndex.set(face.faceIndex, face);
    if (Number.isFinite(face.area)) {
      if (minFaceAreaMm2 === null || face.area < minFaceAreaMm2) {
        minFaceAreaMm2 = face.area;
      }
      if (face.area < areaThresholdMm2) {
        faceWarnings.push({
          faceIndex: face.faceIndex,
          surfaceKind: face.surfaceKind,
          areaMm2: face.area,
          thresholdMm2: areaThresholdMm2,
        });
      }
    }
  }

  const edges = kernel.getEdgeDescriptors(shapeId);
  const edgeWarnings: SubThresholdEdgeWarning[] = [];
  let minEdgeLengthMm: number | null = null;
  let inspectedEdgeCount = 0;

  for (const edge of edges) {
    if (isParametricPoleOrApexEdge(edge, facesByIndex)) {
      continue;
    }
    inspectedEdgeCount += 1;
    if (Number.isFinite(edge.length)) {
      if (minEdgeLengthMm === null || edge.length < minEdgeLengthMm) {
        minEdgeLengthMm = edge.length;
      }
      if (edge.length < thresholdMm) {
        edgeWarnings.push({
          edgeIndex: edge.edgeIndex,
          curveKind: edge.curveKind,
          lengthMm: edge.length,
          thresholdMm,
        });
      }
    }
  }

  const subThresholdEdgeCount = edgeWarnings.length;
  const subThresholdFaceCount = faceWarnings.length;
  const hasWarnings = subThresholdEdgeCount > 0 || subThresholdFaceCount > 0;

  const advisoryMessage = hasWarnings
    ? `VDA 4955 Export Advisory: ${String(subThresholdEdgeCount)} edge(s) < ${thresholdMm.toFixed(3)} mm` +
      (minEdgeLengthMm !== null ? ` (min ${minEdgeLengthMm.toFixed(6)} mm)` : '') +
      ` and ${String(subThresholdFaceCount)} face(s) < ${areaThresholdMm2.toExponential(2)} mm². ` +
      'Configure downstream STEP/IGES importer healing tolerance <= 0.001 mm (1 µm) to preserve horological micro-features.'
    : `VDA 4955 Export Check: 0 edges < ${thresholdMm.toFixed(3)} mm and 0 faces < ${areaThresholdMm2.toExponential(2)} mm² across ${String(inspectedEdgeCount)} edge(s) and ${String(faces.length)} face(s).`;

  return {
    standard: 'VDA_4955',
    thresholdMm,
    areaThresholdMm2,
    hasWarnings,
    subThresholdEdgeCount,
    subThresholdFaceCount,
    minEdgeLengthMm,
    minFaceAreaMm2,
    inspectedEdgeCount,
    inspectedFaceCount: faces.length,
    edgeWarnings,
    faceWarnings,
    advisoryMessage,
  };
}
