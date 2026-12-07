import type { BRepKernel, ShapeId, Vec2, Vec3 } from '@sjcad/kernel';
import {
  buildBridgeportDroTable,
  type DroGroupingMode,
  type DroHoleInput,
} from '../3d/setup-sheet.js';
import { discretizeCurve, formatFixedNumber } from './export-2d-ir.js';
import { getStandardViewBasis, type StandardViewName } from './hlr-projection.js';
import { generateTechnicalDrawing } from './technical-drawing-brep.js';
import type {
  DrawingDroHoleTableSpec,
  GdtDatumFeatureSpec,
  GdtFeatureControlFrameSpec,
  PlacedViewTransform,
} from './technical-drawing-gdt.js';
import {
  composeMultiSheetTechnicalDrawing,
  type MultiSheetTechnicalDrawingArtifact,
  type MultiSheetTechnicalDrawingOptions,
} from './technical-drawing-multisheet.js';
import {
  getDrawingDisplayDecimals,
  validateTechnicalDrawingOptions,
  type TechnicalDrawingArtifact,
} from './technical-drawing-schema.js';

export interface GenerateMultiSheetBRepOptions extends MultiSheetTechnicalDrawingOptions {
  /** Auto-propose planar primary/secondary/tertiary datums [A][B][C] when `datums` is omitted (default true). */
  readonly autoDatums?: boolean | undefined;
  /** Auto-propose baseline ISO 1101 GD&T FCFs when `featureControlFrames` is omitted (default true). */
  readonly autoGdtFrames?: boolean | undefined;
  /** Auto-extract vertical cylindrical holes into a Bridgeport Series I DRO table when `droHoleTable` is omitted (default true). */
  readonly autoDroHoleTable?: boolean | undefined;
  /** Explicit Bridgeport DRO datum zero in 3D world mm (defaults to part bbox min corner `[minX, minY, minZ]`). */
  readonly droDatumOriginMm?: Vec3 | undefined;
  /** Ordering mode for auto-extracted Bridgeport DRO holes (default `'monotone-xy'`). */
  readonly droGroupingMode?: DroGroupingMode | undefined;
}

interface ExtractedHoleCluster {
  cx: number;
  cy: number;
  radius: number;
  totalAngleRad: number;
  depthMm: number;
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  return len > 1e-12 ? [v[0] / len, v[1] / len, v[2] / len] : [0, 0, 1];
}

function projectBoxMin2D(
  bboxMin: Vec3,
  bboxMax: Vec3,
  viewName: StandardViewName,
): Vec2 {
  const basis = getStandardViewBasis(viewName);
  const yAxis = normalize3(cross3(basis.viewDirection, basis.xAxis));
  let minU = Number.POSITIVE_INFINITY;
  let minV = Number.POSITIVE_INFINITY;
  const xs = [bboxMin[0], bboxMax[0]];
  const ys = [bboxMin[1], bboxMax[1]];
  const zs = [bboxMin[2], bboxMax[2]];
  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        const pt: Vec3 = [x, y, z];
        const u = dot3(pt, basis.xAxis);
        const v = dot3(pt, yAxis);
        if (u < minU) minU = u;
        if (v < minV) minV = v;
      }
    }
  }
  return [minU, minV];
}

function reconstructPlacedViewTransforms(
  primary: TechnicalDrawingArtifact,
  bboxMin: Vec3,
  bboxMax: Vec3,
): Readonly<Record<string, PlacedViewTransform>> {
  const visLayer = primary.document2D.layers.find((l) => l.name === 'VISIBLE');
  if (visLayer === undefined) return {};

  const sheetMinByView = new Map<string, [number, number]>();
  for (const c of visLayer.contours) {
    const viewId = typeof c.metadata?.['view'] === 'string' ? c.metadata['view'] : undefined;
    if (viewId === undefined) continue;
    let cur = sheetMinByView.get(viewId);
    for (const cv of c.curves) {
      for (const p of discretizeCurve(cv, 0.25)) {
        if (cur === undefined) {
          cur = [p[0], p[1]];
          sheetMinByView.set(viewId, cur);
        } else {
          if (p[0] < cur[0]) cur[0] = p[0];
          if (p[1] < cur[1]) cur[1] = p[1];
        }
      }
    }
  }

  const stdViews = new Set<StandardViewName>(['front', 'back', 'top', 'bottom', 'left', 'right', 'iso']);
  const out: Record<string, PlacedViewTransform> = {};
  for (const [viewId, sheetMin] of sheetMinByView) {
    if (stdViews.has(viewId as StandardViewName)) {
      const rawMin = projectBoxMin2D(bboxMin, bboxMax, viewId as StandardViewName);
      out[viewId] = {
        originSheetMm: [
          sheetMin[0] - rawMin[0] * primary.resolvedScale,
          sheetMin[1] - rawMin[1] * primary.resolvedScale,
        ],
        viewScale: primary.resolvedScale,
      };
    }
  }
  return out;
}

/**
 * Extract vertical Z-axis internal cylindrical holes from a 3D B-Rep solid using read-only
 * `getFaceDescriptors` + `getFaceSurfaceData` + `getFaceUvBounds` (`P-13 = 0`).
 */
function extractVerticalCylindricalHoles(
  kernel: BRepKernel,
  shapeId: ShapeId,
  bboxMin: Vec3,
  bboxMax: Vec3,
  profile: GenerateMultiSheetBRepOptions['precisionProfile'],
): readonly DroHoleInput[] {
  const spanX = bboxMax[0] - bboxMin[0];
  const spanY = bboxMax[1] - bboxMin[1];
  const spanZ = bboxMax[2] - bboxMin[2];
  const outerMinSpan = Math.min(spanX, spanY);

  const clusters: ExtractedHoleCluster[] = [];
  const faces = kernel.getFaceDescriptors(shapeId);
  for (const fd of faces) {
    if (fd.surfaceKind !== 'cylinder') continue;
    const surf = kernel.getFaceSurfaceData(shapeId, fd.faceIndex);
    if (surf.kind !== 'cylinder') continue;
    if (Math.abs(surf.frame.axis[2]) < 0.99) continue;

    // Exclude outer circular perimeter wall (e.g. Ø30 mm horology mainplate OD)
    if (2 * surf.radius >= outerMinSpan - 1e-2) continue;

    const uv = kernel.getFaceUvBounds(shapeId, fd.faceIndex);
    const uSpan = Math.abs(uv.uMax - uv.uMin);
    const vSpan = Math.abs(uv.vMax - uv.vMin);
    const cx = surf.frame.location[0];
    const cy = surf.frame.location[1];

    const existing = clusters.find(
      (cl) =>
        Math.hypot(cl.cx - cx, cl.cy - cy) <= 1e-3 && Math.abs(cl.radius - surf.radius) <= 1e-3,
    );
    if (existing !== undefined) {
      existing.totalAngleRad += uSpan;
      if (vSpan > existing.depthMm) existing.depthMm = vSpan;
    } else {
      clusters.push({
        cx,
        cy,
        radius: surf.radius,
        totalAngleRad: uSpan,
        depthMm: vSpan,
      });
    }
  }

  // Keep only closed 360° internal bores (excludes 90° exterior corner fillets)
  const validHoles = clusters
    .filter((cl) => cl.totalAngleRad >= 1.85 * Math.PI && cl.depthMm > 1e-4)
    .sort((a, b) => a.cy - b.cy || a.cx - b.cx || a.radius - b.radius);

  const decimals = getDrawingDisplayDecimals(profile, 'mm');
  return validHoles.map((cl, idx): DroHoleInput => {
    const diameterMm = 2 * cl.radius;
    const through = Math.abs(cl.depthMm - spanZ) <= 0.05;
    const opVerb = profile === 'horology' ? 'Ream' : 'Drill';
    const depthLabel = through ? 'THRU' : `DEPTH ${formatFixedNumber(cl.depthMm, decimals)} mm`;
    return {
      holeId: `H${String(idx + 1)}`,
      worldPositionMm: [cl.cx, cl.cy],
      diameterMm,
      depthMm: through ? spanZ : cl.depthMm,
      through,
      callout: `${opVerb} Ø${formatFixedNumber(diameterMm, decimals)} mm ${depthLabel}`,
    };
  });
}

function proposeAutoDatumsAndFrames(
  kernel: BRepKernel,
  shapeId: ShapeId,
  bboxMin: Vec3,
  bboxMax: Vec3,
  viewTransforms: Readonly<Record<string, PlacedViewTransform>>,
  holes: readonly DroHoleInput[],
  options: GenerateMultiSheetBRepOptions,
): {
  readonly datums: readonly GdtDatumFeatureSpec[];
  readonly frames: readonly GdtFeatureControlFrameSpec[];
} {
  const faces = kernel.getFaceDescriptors(shapeId);
  let hasBottomPlane = false;
  let hasFrontPlane = false;
  let hasLeftPlane = false;

  for (const fd of faces) {
    if (fd.surfaceKind !== 'plane') continue;
    if (fd.normal[2] < -0.95) hasBottomPlane = true;
    else if (fd.normal[1] < -0.95) hasFrontPlane = true;
    else if (fd.normal[0] < -0.95) hasLeftPlane = true;
  }

  const frontViewId = viewTransforms['front'] !== undefined ? 'front' : Object.keys(viewTransforms)[0] ?? 'front';
  const topViewId = viewTransforms['top'] !== undefined ? 'top' : frontViewId;
  const midX = 0.5 * (bboxMin[0] + bboxMax[0]);
  const midY = 0.5 * (bboxMin[1] + bboxMax[1]);

  let datums: GdtDatumFeatureSpec[] = options.datums !== undefined ? [...options.datums] : [];
  if (options.datums === undefined && (options.autoDatums ?? true)) {
    const proposed: GdtDatumFeatureSpec[] = [];
    if (hasBottomPlane) {
      proposed.push({
        id: 'auto-datum-A',
        label: 'A',
        viewId: frontViewId,
        anchorModelMm: [midX, bboxMin[2]],
        stemDirection: [0, -1],
      });
    }
    if (hasFrontPlane && viewTransforms['top'] !== undefined) {
      proposed.push({
        id: 'auto-datum-B',
        label: 'B',
        viewId: topViewId,
        anchorModelMm: [midX, bboxMin[1]],
        stemDirection: [0, -1],
      });
    }
    if (hasLeftPlane && viewTransforms['top'] !== undefined) {
      proposed.push({
        id: 'auto-datum-C',
        label: 'C',
        viewId: topViewId,
        anchorModelMm: [bboxMin[0], midY],
        stemDirection: [-1, 0],
      });
    }
    datums = proposed;
  }

  let frames: GdtFeatureControlFrameSpec[] =
    options.featureControlFrames !== undefined ? [...options.featureControlFrames] : [];
  if (options.featureControlFrames === undefined && (options.autoGdtFrames ?? true)) {
    const defaultTol =
      options.precisionProfile === 'horology'
        ? 0.002
        : options.precisionProfile === 'leather'
          ? 0.2
          : 0.025;
    const proposedFrames: GdtFeatureControlFrameSpec[] = [];
    const datumLetters = new Set(datums.map((d) => d.label));

    if (datumLetters.has('A')) {
      proposedFrames.push({
        id: 'auto-fcf-flatness-A',
        viewId: frontViewId,
        characteristic: 'flatness',
        toleranceMm: defaultTol,
        anchorModelMm: [bboxMax[0], bboxMin[2]],
        offsetSheetMm: [10, -12],
      });
    }
    if (datumLetters.has('A') && datumLetters.has('B')) {
      proposedFrames.push({
        id: 'auto-fcf-perp-B',
        viewId: topViewId,
        characteristic: 'perpendicularity',
        toleranceMm: defaultTol,
        datums: [{ label: 'A' }],
        anchorModelMm: [bboxMax[0], bboxMin[1]],
        offsetSheetMm: [10, -10],
      });
    }
    if (holes.length > 0 && datumLetters.has('A')) {
      const h0 = holes[0]!;
      const refs = ['A', 'B', 'C'].filter((l) => datumLetters.has(l)).map((label) => ({ label }));
      proposedFrames.push({
        id: 'auto-fcf-hole-pos',
        viewId: topViewId,
        characteristic: refs.length >= 2 ? 'position' : 'concentricity',
        toleranceMm: defaultTol,
        diameterZone: true,
        modifier: refs.length >= 2 ? 'MMC' : 'RFS',
        datums: refs,
        anchorModelMm: [h0.worldPositionMm[0], h0.worldPositionMm[1]],
        offsetSheetMm: [12, 12],
      });
    }
    frames = proposedFrames;
  }

  return { datums, frames };
}

/**
 * Thin B-Rep multi-sheet technical drawing orchestrator (`D-02` Phase 2, `P-13 = 0`):
 * reuses `generateTechnicalDrawing` & `buildBridgeportDroTable`, auto-extracts vertical
 * cylindrical holes and planar Datums `[A][B][C]` via read-only `BRepKernel` queries inside
 * `try/finally`, and delegates sheet & PDF 1.4 composition to `composeMultiSheetTechnicalDrawing`.
 */
export function generateMultiSheetTechnicalDrawing(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options: GenerateMultiSheetBRepOptions,
): MultiSheetTechnicalDrawingArtifact {
  validateTechnicalDrawingOptions(options);

  const ownedTempShapes: ShapeId[] = [];
  try {
    const bbox3D = kernel.getBoundingBox(shapeId);
    const primary = generateTechnicalDrawing(kernel, shapeId, options);
    const viewTransforms = reconstructPlacedViewTransforms(primary, bbox3D.min, bbox3D.max);

    const extractedHoles =
      options.droHoleTable === undefined && (options.autoDroHoleTable ?? true)
        ? extractVerticalCylindricalHoles(
            kernel,
            shapeId,
            bbox3D.min,
            bbox3D.max,
            options.precisionProfile,
          )
        : [];

    let droHoleTable: DrawingDroHoleTableSpec | undefined = options.droHoleTable;
    if (droHoleTable === undefined && extractedHoles.length > 0) {
      const datumOriginMm: Vec3 = options.droDatumOriginMm ?? [
        bbox3D.min[0],
        bbox3D.min[1],
        bbox3D.min[2],
      ];
      const droSection = buildBridgeportDroTable(extractedHoles, datumOriginMm, {
        groupingMode: options.droGroupingMode ?? 'monotone-xy',
        rawStock: {
          materialGrade: options.titleBlock.material || 'UNSPECIFIED',
          stockForm: 'plate',
          widthMm: Math.max(1e-3, bbox3D.max[0] - bbox3D.min[0]),
          depthMm: Math.max(1e-3, bbox3D.max[1] - bbox3D.min[1]),
          heightMm: Math.max(1e-3, bbox3D.max[2] - bbox3D.min[2]),
        },
      });
      droHoleTable = {
        enabled: true,
        datumLabel: 'DATUM A/B ZERO',
        datumOriginMm: droSection.datumOriginMm,
        machineClass: droSection.machineClass,
        displayUnit: options.displayUnit ?? 'mm',
        holes: droSection.holes,
        boltCircles: droSection.boltCircles,
        travelWarnings: droSection.travelWarnings,
        tagViewId: viewTransforms['top'] !== undefined ? 'top' : 'front',
      };
    }

    const { datums, frames } = proposeAutoDatumsAndFrames(
      kernel,
      shapeId,
      bbox3D.min,
      bbox3D.max,
      viewTransforms,
      extractedHoles,
      options,
    );

    return composeMultiSheetTechnicalDrawing(
      primary,
      {
        ...options,
        datums,
        featureControlFrames: frames,
        ...(droHoleTable !== undefined ? { droHoleTable } : {}),
      },
      viewTransforms,
    );
  } finally {
    for (const id of ownedTempShapes) {
      kernel.releaseShape(id);
    }
  }
}
