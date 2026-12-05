import type { BRepKernel, ShapeId, Vec2, Vec3 } from '@sjcad/kernel';
import {
  discretizeCurve,
  dist2D,
  getCurveApproxToleranceMm,
  type Curve2D,
} from './export-2d-ir.js';
import {
  deduplicateHlrEdges,
  getStandardViewBasis,
  hlrCurveToExportCurve2D,
  type StandardViewName,
} from './hlr-projection.js';
import type { Bounds2D, Polygon2D } from './polygon-kernel.js';
import {
  composeTechnicalDrawingSheet,
  type DrawingViewInput,
} from './technical-drawing-layout.js';
import {
  formatDrawingScaleLabel,
  validateTechnicalDrawingOptions,
  type DrawingDimensionSpec,
  type SectionViewSpec,
  type TechnicalDrawingArtifact,
  type TechnicalDrawingOptions,
} from './technical-drawing-schema.js';

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len <= 1e-12) {
    throw new RangeError('Cannot normalize zero-length 3D vector.');
  }
  return [v[0] / len, v[1] / len, v[2] / len];
}

/** Build a deterministic right-handed camera basis `(viewDirection, xAxis, yAxis)` looking along `unitNormal`. */
function buildSectionViewBasis(unitNormal: Vec3): {
  readonly viewDirection: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
} {
  let xAxis: Vec3;
  if (Math.abs(unitNormal[2]) < 0.99) {
    xAxis = normalize3(cross3([0, 0, 1], unitNormal));
  } else {
    const rawX = sub3([1, 0, 0], [unitNormal[0], unitNormal[1], unitNormal[2]].map((c) => c * unitNormal[0]) as unknown as Vec3);
    xAxis = normalize3(rawX);
  }
  const yAxis = normalize3(cross3(unitNormal, xAxis));
  return { viewDirection: unitNormal, xAxis, yAxis };
}

/** Chain 2D boundary curves of a planar section cut face into closed outer + inner hole polygon loops. */
function extractClosedLoopsFromCurves(
  curves: readonly Curve2D[],
  chordTolMm: number,
  weldTolMm = 1e-3,
): readonly Polygon2D[] {
  const closedLoops: Polygon2D[] = [];
  const openChains: Vec2[][] = [];

  for (const curve of curves) {
    const pts = discretizeCurve(curve, chordTolMm);
    if (pts.length < 2) continue;
    const cleaned: Vec2[] = [pts[0]!];
    for (let i = 1; i < pts.length; i += 1) {
      if (dist2D(cleaned[cleaned.length - 1]!, pts[i]!) > 1e-9) {
        cleaned.push(pts[i]!);
      }
    }
    if (cleaned.length < 2) continue;

    if (cleaned.length >= 4 && dist2D(cleaned[0]!, cleaned[cleaned.length - 1]!) <= weldTolMm) {
      cleaned.pop();
      closedLoops.push(cleaned);
    } else {
      openChains.push(cleaned);
    }
  }

  const used = new Array<boolean>(openChains.length).fill(false);
  for (let i = 0; i < openChains.length; i += 1) {
    if (used[i]) continue;
    used[i] = true;
    const loop: Vec2[] = [...openChains[i]!];
    let progressed = true;
    while (progressed) {
      progressed = false;
      const tail = loop[loop.length - 1]!;
      if (loop.length >= 4 && dist2D(loop[0]!, tail) <= weldTolMm) {
        break;
      }
      let bestIdx = -1;
      let bestRev = false;
      let bestDist = weldTolMm;
      for (let j = 0; j < openChains.length; j += 1) {
        if (used[j]) continue;
        const cand = openChains[j]!;
        const dStart = dist2D(tail, cand[0]!);
        if (dStart <= bestDist) {
          bestDist = dStart;
          bestIdx = j;
          bestRev = false;
        }
        const dEnd = dist2D(tail, cand[cand.length - 1]!);
        if (dEnd <= bestDist) {
          bestDist = dEnd;
          bestIdx = j;
          bestRev = true;
        }
      }
      if (bestIdx >= 0) {
        used[bestIdx] = true;
        const seg = bestRev ? [...openChains[bestIdx]!].reverse() : openChains[bestIdx]!;
        for (let k = 1; k < seg.length; k += 1) {
          loop.push(seg[k]!);
        }
        progressed = true;
      }
    }
    if (loop.length >= 4 && dist2D(loop[0]!, loop[loop.length - 1]!) <= weldTolMm) {
      loop.pop();
      closedLoops.push(loop);
    }
  }

  return closedLoops;
}

function buildCenterlinesForCircles(curves: readonly Curve2D[]): readonly Curve2D[] {
  const out: Curve2D[] = [];
  for (const c of curves) {
    if (c.kind !== 'circle' || c.radius <= 1e-6) continue;
    const ext = c.radius * 1.25;
    out.push(
      { kind: 'line', start: [c.center[0] - ext, c.center[1]], end: [c.center[0] + ext, c.center[1]] },
      { kind: 'line', start: [c.center[0], c.center[1] - ext], end: [c.center[0], c.center[1] + ext] },
    );
  }
  return out;
}

function computeSectionCalloutInParent(
  section: SectionViewSpec,
  unitNormal: Vec3,
  parentBounds2D: Bounds2D,
): { readonly start: Vec2; readonly end: Vec2; readonly label: string } {
  const basis = getStandardViewBasis(section.parentView);
  const yAxis = normalize3(cross3(basis.viewDirection, basis.xAxis));
  // Project cutting plane line onto parent view: dot(P - origin, n) = 0 in 2D parent plane
  const nu = dot3(unitNormal, basis.xAxis);
  const nv = dot3(unitNormal, yAxis);
  const c0 = dot3(section.planeOriginMm, unitNormal);
  const minU = parentBounds2D.min[0];
  const maxU = parentBounds2D.max[0];
  const minV = parentBounds2D.min[1];
  const maxV = parentBounds2D.max[1];
  const pad = Math.max(4, 0.1 * Math.max(maxU - minU, maxV - minV));

  if (Math.abs(nv) >= Math.abs(nu) && Math.abs(nv) > 1e-6) {
    const u0 = minU - pad;
    const u1 = maxU + pad;
    const v0 = (c0 - nu * u0) / nv;
    const v1 = (c0 - nu * u1) / nv;
    return { start: [u0, v0], end: [u1, v1], label: section.label };
  }
  if (Math.abs(nu) > 1e-6) {
    const v0 = minV - pad;
    const v1 = maxV + pad;
    const u0 = (c0 - nv * v0) / nu;
    const u1 = (c0 - nv * v1) / nu;
    return { start: [u0, v0], end: [u1, v1], label: section.label };
  }
  const midV = 0.5 * (minV + maxV);
  return { start: [minU - pad, midV], end: [maxU + pad, midV], label: section.label };
}

/**
 * Generate a complete, 1:1 true-scale dimensioned 2D technical drawing sheet from a 3D B-Rep solid
 * (`D-02` / `G-08`, `EQ-INT-010`, `EQ-INT-011`, `K-08`, `P-13 = 0`).
 *
 * All temporary B-Rep shapes created during planar section splitting and cut-face extraction are
 * deterministically released inside `try/finally` (`getActiveShapeCount() === 0` on both valid and error paths).
 */
export function generateTechnicalDrawing(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options: TechnicalDrawingOptions,
): TechnicalDrawingArtifact {
  validateTechnicalDrawingOptions(options);

  // Verify input shape handle is valid before any allocations (throws cleanly on invalid handle)
  const bbox3D = kernel.getBoundingBox(shapeId);
  if (
    !Number.isFinite(bbox3D.min[0]) ||
    !Number.isFinite(bbox3D.max[0]) ||
    bbox3D.max[0] - bbox3D.min[0] < 0
  ) {
    throw new RangeError('Input B-Rep shape has an invalid bounding box.');
  }

  const requestedViews: readonly StandardViewName[] =
    options.views !== undefined && options.views.length > 0
      ? options.views
      : ['front', 'top', 'right', 'iso'];
  const uniqueViews: StandardViewName[] = [];
  for (const v of requestedViews) {
    if (!uniqueViews.includes(v)) {
      uniqueViews.push(v);
    }
  }

  const includeHidden = options.includeHiddenLines ?? true;
  const includeCenterlines = options.includeCenterlines ?? true;
  const autoDimsEnabled = options.autoDimensions ?? true;
  const chordTolMm = Math.min(getCurveApproxToleranceMm(options.precisionProfile), 1e-3);

  const ownedShapes: ShapeId[] = [];
  const viewInputs: DrawingViewInput[] = [];
  const viewById = new Map<string, DrawingViewInput>();

  try {
    // 1. Project requested orthographic & isometric views via existing libTKHLR.a kernel port
    for (const viewName of uniqueViews) {
      const basis = getStandardViewBasis(viewName);
      const raw = kernel.projectShapeHlr(shapeId, {
        viewOrigin: [0, 0, 0],
        viewDirection: basis.viewDirection,
        xAxis: basis.xAxis,
        includeHidden,
      });
      const dedup = deduplicateHlrEdges(raw.edges, 1e-5);
      const visibleCurves: Curve2D[] = [];
      const smoothCurves: Curve2D[] = [];
      const hiddenCurves: Curve2D[] = [];

      for (const edge of dedup.edges) {
        if (edge.category === 'visibleSharp' || edge.category === 'visibleOutline') {
          visibleCurves.push(edge.curve);
        } else if (edge.category === 'visibleSmooth') {
          smoothCurves.push(edge.curve);
        } else if (includeHidden) {
          hiddenCurves.push(edge.curve);
        }
      }

      const viewEntry: DrawingViewInput = {
        id: viewName,
        label: basis.label,
        kind: viewName === 'iso' ? 'iso' : 'orthographic',
        rawBoundsModelMm: raw.bounds2D,
        visibleCurves,
        smoothCurves,
        hiddenCurves,
        centerlines: includeCenterlines && viewName !== 'iso' ? buildCenterlinesForCircles(visibleCurves) : [],
      };
      viewInputs.push(viewEntry);
      viewById.set(viewEntry.id, viewEntry);
    }

    // 2. Optional true 3D B-Rep planar Section View (e.g. SECTION A-A) via splitShapeWithPlane
    if (options.sectionView !== undefined) {
      const sec = options.sectionView;
      const unitNormal = normalize3(sec.planeNormal);
      const splitFragments = kernel.splitShapeWithPlane(shapeId, sec.planeOriginMm, unitNormal);
      ownedShapes.push(...splitFragments);

      const keptFragments: ShapeId[] = [];
      for (const fragId of splitFragments) {
        const centroid = kernel.getCenterOfMass(fragId);
        if (dot3(sub3(centroid, sec.planeOriginMm), unitNormal) < 0) {
          keptFragments.push(fragId);
        }
      }

      const secBasis = buildSectionViewBasis(unitNormal);
      const sectionVisible: Curve2D[] = [];
      const sectionSmooth: Curve2D[] = [];
      const sectionHidden: Curve2D[] = [];
      const cutLoopsModelMm: Polygon2D[] = [];
      let secBounds: Bounds2D = { min: [0, 0], max: [1, 1] };

      if (keptFragments.length > 0) {
        let keptShapeId = keptFragments[0]!;
        if (keptFragments.length > 1) {
          keptShapeId = kernel.makeCompound(keptFragments);
          ownedShapes.push(keptShapeId);
        }

        const rawSec = kernel.projectShapeHlr(keptShapeId, {
          viewOrigin: [0, 0, 0],
          viewDirection: secBasis.viewDirection,
          xAxis: secBasis.xAxis,
          includeHidden,
        });
        secBounds = rawSec.bounds2D;
        const dedupSec = deduplicateHlrEdges(rawSec.edges, 1e-5);
        for (const edge of dedupSec.edges) {
          if (edge.category === 'visibleSharp' || edge.category === 'visibleOutline') {
            sectionVisible.push(edge.curve);
          } else if (edge.category === 'visibleSmooth') {
            sectionSmooth.push(edge.curve);
          } else if (includeHidden) {
            sectionHidden.push(edge.curve);
          }
        }

        // Identify exact planar cut faces coplanar with the cutting plane & extract their outer + hole loops
        const faceDescs = kernel.getFaceDescriptors(keptShapeId);
        for (const fd of faceDescs) {
          if (fd.surfaceKind !== 'plane') continue;
          const surf = kernel.getFaceSurfaceData(keptShapeId, fd.faceIndex);
          if (surf.kind !== 'plane') continue;
          const align = Math.abs(dot3(surf.normal, unitNormal));
          const planeDist = Math.abs(dot3(sub3(fd.centroid, sec.planeOriginMm), unitNormal));
          if (align < 1 - 1e-5 || planeDist > 1e-3) continue;

          const cutFaceId = kernel.extractFaceShape(keptShapeId, fd.faceIndex);
          ownedShapes.push(cutFaceId);
          const faceHlr = kernel.projectShapeHlr(cutFaceId, {
            viewOrigin: [0, 0, 0],
            viewDirection: secBasis.viewDirection,
            xAxis: secBasis.xAxis,
            includeHidden: false,
          });
          const faceCurves = faceHlr.edges.map((e) => hlrCurveToExportCurve2D(e.curve));
          const loops = extractClosedLoopsFromCurves(faceCurves, chordTolMm);
          cutLoopsModelMm.push(...loops);
        }
      }

      const parentEntry = viewById.get(sec.parentView);
      const sectionCalloutModel =
        parentEntry !== undefined
          ? computeSectionCalloutInParent(sec, unitNormal, parentEntry.rawBoundsModelMm)
          : undefined;

      const secLabel = sec.label.trim().toUpperCase();
      const secViewId = `section-${secLabel}`;
      const secEntry: DrawingViewInput = {
        id: secViewId,
        label: `SECTION ${secLabel}-${secLabel}`,
        kind: 'section',
        rawBoundsModelMm: secBounds,
        visibleCurves: sectionVisible,
        smoothCurves: sectionSmooth,
        hiddenCurves: sectionHidden,
        centerlines: includeCenterlines ? buildCenterlinesForCircles(sectionVisible) : [],
        sectionCutLoopsModelMm: cutLoopsModelMm,
        ...(sec.hatchSpacingMm !== undefined ? { hatchSpacingMm: sec.hatchSpacingMm } : {}),
        ...(sec.hatchAngleDeg !== undefined ? { hatchAngleDeg: sec.hatchAngleDeg } : {}),
        ...(parentEntry !== undefined ? { parentViewId: parentEntry.id } : {}),
        ...(sectionCalloutModel !== undefined ? { sectionCalloutModel } : {}),
      };
      viewInputs.push(secEntry);
      viewById.set(secEntry.id, secEntry);
    }

    // 3. Optional circular magnified Detail View (e.g. DETAIL B (2:1)) with analytical clipping
    if (options.detailView !== undefined) {
      const det = options.detailView;
      const parentEntry = viewById.get(det.parentView) ?? viewInputs[0];
      if (parentEntry !== undefined) {
        const mult = det.scaleMultiplier ?? 2;
        const detLabel = det.label.trim().toUpperCase();
        const detId = `detail-${detLabel}`;
        const detEntry: DrawingViewInput = {
          id: detId,
          label: `DETAIL ${detLabel} (${formatDrawingScaleLabel(mult)})`,
          kind: 'detail',
          rawBoundsModelMm: {
            min: [det.centerModelMm[0] - det.radiusModelMm, det.centerModelMm[1] - det.radiusModelMm],
            max: [det.centerModelMm[0] + det.radiusModelMm, det.centerModelMm[1] + det.radiusModelMm],
          },
          visibleCurves: parentEntry.visibleCurves,
          smoothCurves: parentEntry.smoothCurves,
          hiddenCurves: parentEntry.hiddenCurves,
          scaleMultiplier: mult,
          parentViewId: parentEntry.id,
          detailCalloutModel: {
            center: det.centerModelMm,
            radius: det.radiusModelMm,
          },
        };
        viewInputs.push(detEntry);
        viewById.set(detEntry.id, detEntry);
      }
    }

    // 4. Auto-extract overall planar bounding dimensions, cylindrical Ø bores, and fillet R arcs
    const allDimensions: DrawingDimensionSpec[] = [];
    if (autoDimsEnabled) {
      const frontView = viewById.get('front');
      const topView = viewById.get('top');
      const rightView = viewById.get('right');

      if (frontView !== undefined) {
        const b = frontView.rawBoundsModelMm;
        const wSpan = b.max[0] - b.min[0];
        const hSpan = b.max[1] - b.min[1];
        if (wSpan > 1e-6) {
          allDimensions.push({
            id: 'auto-front-width',
            viewId: 'front',
            kind: 'linear-h',
            p1ModelMm: [b.min[0], b.min[1]],
            p2ModelMm: [b.max[0], b.min[1]],
            valueCanonical: wSpan,
            side: 'bottom',
          });
        }
        if (hSpan > 1e-6) {
          allDimensions.push({
            id: 'auto-front-height',
            viewId: 'front',
            kind: 'linear-v',
            p1ModelMm: [b.min[0], b.min[1]],
            p2ModelMm: [b.min[0], b.max[1]],
            valueCanonical: hSpan,
            side: 'left',
          });
        }
      }

      if (topView !== undefined) {
        const b = topView.rawBoundsModelMm;
        const dSpan = b.max[1] - b.min[1];
        if (dSpan > 1e-6) {
          allDimensions.push({
            id: 'auto-top-depth',
            viewId: 'top',
            kind: 'linear-v',
            p1ModelMm: [b.min[0], b.min[1]],
            p2ModelMm: [b.min[0], b.max[1]],
            valueCanonical: dSpan,
            side: 'left',
          });
        }
      } else if (rightView !== undefined) {
        const b = rightView.rawBoundsModelMm;
        const dSpan = b.max[0] - b.min[0];
        if (dSpan > 1e-6) {
          allDimensions.push({
            id: 'auto-right-depth',
            viewId: 'right',
            kind: 'linear-h',
            p1ModelMm: [b.min[0], b.min[1]],
            p2ModelMm: [b.max[0], b.min[1]],
            valueCanonical: dSpan,
            side: 'bottom',
          });
        }
      }

      // Extract unique cylindrical Ø callouts & R fillet callouts from orthographic visible curves
      let diaCount = 0;
      let radCount = 0;
      const seenCircles: { readonly viewId: string; readonly center: Vec2; readonly r: number }[] = [];
      const seenArcRadii: { readonly viewId: string; readonly center: Vec2; readonly r: number }[] = [];

      for (const v of viewInputs) {
        if (v.kind !== 'orthographic') continue;
        for (const c of v.visibleCurves) {
          if (c.kind === 'circle' && c.radius > 1e-4 && diaCount < 4) {
            const dup = seenCircles.some(
              (s) =>
                s.viewId === v.id &&
                dist2D(s.center, c.center) <= 1e-3 &&
                Math.abs(s.r - c.radius) <= 1e-3,
            );
            if (!dup) {
              seenCircles.push({ viewId: v.id, center: c.center, r: c.radius });
              diaCount += 1;
              const angle = Math.PI / 4;
              allDimensions.push({
                id: `auto-dia-${v.id}-${String(diaCount)}`,
                viewId: v.id,
                kind: 'diameter',
                centerModelMm: c.center,
                p1ModelMm: [
                  c.center[0] + c.radius * Math.cos(angle),
                  c.center[1] + c.radius * Math.sin(angle),
                ],
                valueCanonical: 2 * c.radius,
                side: 'top',
              });
            }
          } else if (
            c.kind === 'arc' &&
            c.radius >= 0.25 &&
            Math.abs(c.sweepAngle) >= Math.PI / 6 &&
            radCount < 2
          ) {
            const dup = seenArcRadii.some(
              (s) =>
                s.viewId === v.id &&
                dist2D(s.center, c.center) <= 1e-3 &&
                Math.abs(s.r - c.radius) <= 1e-3,
            );
            if (!dup) {
              seenArcRadii.push({ viewId: v.id, center: c.center, r: c.radius });
              radCount += 1;
              const midAng = c.startAngle + 0.5 * c.sweepAngle;
              allDimensions.push({
                id: `auto-rad-${v.id}-${String(radCount)}`,
                viewId: v.id,
                kind: 'radius',
                centerModelMm: c.center,
                p1ModelMm: [
                  c.center[0] + c.radius * Math.cos(midAng),
                  c.center[1] + c.radius * Math.sin(midAng),
                ],
                valueCanonical: c.radius,
                side: 'top',
              });
            }
          }
        }
      }

      // If a detail view captures a visible arc or circle inside its clip boundary, attach its TRUE 1:1 dimension!
      if (options.detailView !== undefined) {
        const detLabel = options.detailView.label.trim().toUpperCase();
        const detView = viewById.get(`detail-${detLabel}`);
        if (detView !== undefined && detView.detailCalloutModel !== undefined) {
          const { center: dc, radius: dr } = detView.detailCalloutModel;
          const matchedArc = detView.visibleCurves.find(
            (c): c is Extract<Curve2D, { readonly kind: 'arc' }> =>
              c.kind === 'arc' && dist2D(c.center, dc) < dr + c.radius,
          );
          if (matchedArc !== undefined) {
            const midAng = matchedArc.startAngle + 0.5 * matchedArc.sweepAngle;
            allDimensions.push({
              id: `auto-detail-${detLabel}-rad`,
              viewId: detView.id,
              kind: 'radius',
              centerModelMm: matchedArc.center,
              p1ModelMm: [
                matchedArc.center[0] + matchedArc.radius * Math.cos(midAng),
                matchedArc.center[1] + matchedArc.radius * Math.sin(midAng),
              ],
              // Strictly TRUE 1:1 model radius — NEVER multiplied by detail scaleMultiplier!
              valueCanonical: matchedArc.radius,
              side: 'top',
            });
          }
        }
      }
    }

    if (options.userDimensions !== undefined) {
      allDimensions.push(...options.userDimensions);
    }

    return composeTechnicalDrawingSheet({
      options,
      views: viewInputs,
      dimensions: allDimensions,
    });
  } finally {
    for (const tempId of ownedShapes) {
      kernel.releaseShape(tempId);
    }
  }
}
