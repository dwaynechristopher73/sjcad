import {
  fromCanonicalMm,
  toCanonicalMm,
  type DisplayUnit,
  type ExtendedSketchEntity,
  type SketchArcEntity,
  type SketchCircleEntity,
  type SketchEntityId,
  type SketchLineEntity,
  type SketchPointEntity,
  type SketchPointId,
  type Vec2,
} from '@sjcad/kernel';

export type SnapKind =
  | 'origin'
  | 'point'
  | 'midpoint'
  | 'onCurve'
  | 'horizontal'
  | 'vertical'
  | 'perpendicular'
  | 'tangent'
  | 'grid'
  | 'none';

export interface SnapResult {
  readonly x: number;
  readonly y: number;
  readonly kind: SnapKind;
  readonly label: string;
  readonly targetPointId?: SketchPointId | undefined;
  readonly targetEntityId?: SketchEntityId | undefined;
  readonly guideStart?: Vec2 | undefined;
}

export interface AdaptiveGridSpacing {
  readonly minorStepMm: number;
  readonly majorStepMm: number;
}

export interface SnapResolveOptions {
  readonly entities: readonly ExtendedSketchEntity[];
  readonly mmPerPx: number;
  readonly displayUnit: DisplayUnit;
  readonly suppressSnap: boolean;
  readonly gridSnapEnabled?: boolean | undefined;
  readonly excludePointIds?: ReadonlySet<SketchPointId> | undefined;
  readonly anchorPoint?: Vec2 | undefined;
  readonly previousLine?: { readonly id: SketchEntityId; readonly dir: Vec2 } | undefined;
  readonly startPointId?: SketchPointId | undefined;
}

const ORIGIN_SNAP_PX = 10;
const POINT_SNAP_PX = 10;
const MIDPOINT_SNAP_PX = 8;
const ON_CURVE_SNAP_PX = 8;
const GRID_SNAP_PX = 6;
const ALIGN_ANGLE_TOL_RAD = (3.5 * Math.PI) / 180;
const TWO_PI = Math.PI * 2;

function mod2Pi(angle: number): number {
  let a = angle % TWO_PI;
  if (a < 0) a += TWO_PI;
  return a;
}

function isAngleOnArc(
  angle: number,
  startAngle: number,
  endAngle: number,
  ccw: boolean,
): boolean {
  const eps = 1e-4;
  if (ccw) {
    const sweep = mod2Pi(endAngle - startAngle);
    const rel = mod2Pi(angle - startAngle);
    return rel <= sweep + eps;
  }
  const sweep = mod2Pi(startAngle - endAngle);
  const rel = mod2Pi(startAngle - angle);
  return rel <= sweep + eps;
}

/**
 * Compute adaptive 1-2-5 minor/major grid spacing in canonical mm so minor grid lines
 * stay comfortably spaced (~24-60 px) in the active presentational DisplayUnit.
 */
export function computeAdaptiveGridStepMm(
  mmPerPx: number,
  displayUnit: DisplayUnit,
): AdaptiveGridSpacing {
  const safeMmPerPx = Number.isFinite(mmPerPx) && mmPerPx > 1e-9 ? mmPerPx : 0.25;
  const rawStepUnit = Math.max(fromCanonicalMm(safeMmPerPx * 36, displayUnit), 1e-9);
  const exp = Math.floor(Math.log10(rawStepUnit));
  const base = 10 ** exp;
  const norm = rawStepUnit / base;
  const nice = norm <= 1.5 ? 1 : norm <= 3.5 ? 2 : norm <= 7.5 ? 5 : 10;
  const minorStepMm = toCanonicalMm(nice * base, displayUnit);
  return {
    minorStepMm,
    majorStepMm: minorStepMm * 5,
  };
}

/**
 * Deterministic priority-ordered 2D sketch snap & geometric inference engine (R5 §1.5):
 * (1) Origin (0, 0) [10 px]
 * (2) Existing Point [10 px]
 * (3) Line Midpoint [8 px]
 * (4) On-Curve Line/Circle/Arc [8 px]
 * (5) H / V / Perpendicular / Tangent alignment [±3.5°]
 * (6) Adaptive 1-2-5 Grid [6 px]
 */
export function resolveSketchSnap(
  rawX: number,
  rawY: number,
  options: SnapResolveOptions,
): SnapResult {
  if (options.suppressSnap) {
    return { x: rawX, y: rawY, kind: 'none', label: '' };
  }

  const mmPerPx = Number.isFinite(options.mmPerPx) && options.mmPerPx > 1e-9 ? options.mmPerPx : 0.25;
  const excluded = options.excludePointIds;

  // Build quick point lookup map
  const points = new Map<SketchPointId, SketchPointEntity>();
  const lines: SketchLineEntity[] = [];
  const circles: SketchCircleEntity[] = [];
  const arcs: SketchArcEntity[] = [];

  for (const entity of options.entities) {
    switch (entity.kind) {
      case 'point':
        points.set(entity.id, entity);
        break;
      case 'line':
        lines.push(entity);
        break;
      case 'circle':
        circles.push(entity);
        break;
      case 'arc':
        arcs.push(entity);
        break;
    }
  }

  // Priority 1: Sketch Origin (0, 0) — reuse an existing point at the origin if one already exists.
  const originRadius = ORIGIN_SNAP_PX * mmPerPx;
  if (Math.hypot(rawX, rawY) <= originRadius) {
    for (const pt of points.values()) {
      if (excluded?.has(pt.id) === true) {
        continue;
      }
      if (Math.hypot(pt.x, pt.y) <= 1e-4) {
        return {
          x: pt.x,
          y: pt.y,
          kind: 'point',
          label: 'Origin (0, 0)',
          targetPointId: pt.id,
        };
      }
    }
    return {
      x: 0,
      y: 0,
      kind: 'origin',
      label: 'Origin (0, 0)',
    };
  }

  // Priority 2: Existing Point
  const pointRadius = POINT_SNAP_PX * mmPerPx;
  let bestPoint: SketchPointEntity | null = null;
  let bestPointDist = pointRadius;
  for (const pt of points.values()) {
    if (excluded?.has(pt.id) === true) {
      continue;
    }
    const d = Math.hypot(rawX - pt.x, rawY - pt.y);
    if (d <= bestPointDist) {
      bestPointDist = d;
      bestPoint = pt;
    }
  }
  if (bestPoint !== null) {
    return {
      x: bestPoint.x,
      y: bestPoint.y,
      kind: 'point',
      label: 'Point',
      targetPointId: bestPoint.id,
    };
  }

  // Priority 3: Line Midpoint
  const midRadius = MIDPOINT_SNAP_PX * mmPerPx;
  let bestMid: { readonly x: number; readonly y: number; readonly lineId: SketchEntityId } | null = null;
  let bestMidDist = midRadius;
  for (const line of lines) {
    if (excluded?.has(line.startPointId) === true || excluded?.has(line.endPointId) === true) {
      continue;
    }
    const p1 = points.get(line.startPointId);
    const p2 = points.get(line.endPointId);
    if (p1 === undefined || p2 === undefined) {
      continue;
    }
    const mx = (p1.x + p2.x) * 0.5;
    const my = (p1.y + p2.y) * 0.5;
    const d = Math.hypot(rawX - mx, rawY - my);
    if (d <= bestMidDist) {
      bestMidDist = d;
      bestMid = { x: mx, y: my, lineId: line.id };
    }
  }
  if (bestMid !== null) {
    return {
      x: bestMid.x,
      y: bestMid.y,
      kind: 'midpoint',
      label: 'Midpoint',
      targetEntityId: bestMid.lineId,
    };
  }

  // Priority 4: On-Curve (Line / Circle / Arc)
  const curveRadius = ON_CURVE_SNAP_PX * mmPerPx;
  let bestCurve: {
    readonly x: number;
    readonly y: number;
    readonly entityId: SketchEntityId;
    readonly label: string;
  } | null = null;
  let bestCurveDist = curveRadius;

  for (const line of lines) {
    if (excluded?.has(line.startPointId) === true || excluded?.has(line.endPointId) === true) {
      continue;
    }
    const p1 = points.get(line.startPointId);
    const p2 = points.get(line.endPointId);
    if (p1 === undefined || p2 === undefined) {
      continue;
    }
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq <= 1e-12) {
      continue;
    }
    const t = ((rawX - p1.x) * dx + (rawY - p1.y) * dy) / lenSq;
    if (t <= 0.02 || t >= 0.98) {
      continue;
    }
    const px = p1.x + t * dx;
    const py = p1.y + t * dy;
    const d = Math.hypot(rawX - px, rawY - py);
    if (d <= bestCurveDist) {
      bestCurveDist = d;
      bestCurve = { x: px, y: py, entityId: line.id, label: 'On Line' };
    }
  }

  for (const circle of circles) {
    if (excluded?.has(circle.centerPointId) === true) {
      continue;
    }
    const c = points.get(circle.centerPointId);
    if (c === undefined || circle.radius <= 1e-9) {
      continue;
    }
    const radialDist = Math.hypot(rawX - c.x, rawY - c.y);
    if (radialDist <= 1e-9) {
      continue;
    }
    const d = Math.abs(radialDist - circle.radius);
    if (d <= bestCurveDist) {
      const scale = circle.radius / radialDist;
      bestCurveDist = d;
      bestCurve = {
        x: c.x + (rawX - c.x) * scale,
        y: c.y + (rawY - c.y) * scale,
        entityId: circle.id,
        label: 'On Circle',
      };
    }
  }

  for (const arc of arcs) {
    if (
      excluded?.has(arc.centerPointId) === true ||
      excluded?.has(arc.startPointId) === true ||
      excluded?.has(arc.endPointId) === true
    ) {
      continue;
    }
    const c = points.get(arc.centerPointId);
    const ps = points.get(arc.startPointId);
    const pe = points.get(arc.endPointId);
    if (c === undefined || ps === undefined || pe === undefined || arc.radius <= 1e-9) {
      continue;
    }
    const radialDist = Math.hypot(rawX - c.x, rawY - c.y);
    if (radialDist <= 1e-9) {
      continue;
    }
    const d = Math.abs(radialDist - arc.radius);
    if (d <= bestCurveDist) {
      const angle = Math.atan2(rawY - c.y, rawX - c.x);
      const aStart = Math.atan2(ps.y - c.y, ps.x - c.x);
      const aEnd = Math.atan2(pe.y - c.y, pe.x - c.x);
      if (isAngleOnArc(angle, aStart, aEnd, arc.ccw)) {
        const scale = arc.radius / radialDist;
        bestCurveDist = d;
        bestCurve = {
          x: c.x + (rawX - c.x) * scale,
          y: c.y + (rawY - c.y) * scale,
          entityId: arc.id,
          label: 'On Arc',
        };
      }
    }
  }

  if (bestCurve !== null) {
    return {
      x: bestCurve.x,
      y: bestCurve.y,
      kind: 'onCurve',
      label: bestCurve.label,
      targetEntityId: bestCurve.entityId,
    };
  }

  // Priority 5: H / V / Perpendicular / Tangent alignment when drawing from an anchor point
  if (options.anchorPoint !== undefined) {
    const [ax, ay] = options.anchorPoint;
    const dx = rawX - ax;
    const dy = rawY - ay;
    const dist = Math.hypot(dx, dy);
    if (dist > 4 * mmPerPx) {
      const ux = dx / dist;
      const uy = dy / dist;

      // Horizontal
      if (Math.atan2(Math.abs(dy), Math.abs(dx)) <= ALIGN_ANGLE_TOL_RAD) {
        return {
          x: rawX,
          y: ay,
          kind: 'horizontal',
          label: 'Horizontal (H)',
          guideStart: [ax, ay],
        };
      }
      // Vertical
      if (Math.atan2(Math.abs(dx), Math.abs(dy)) <= ALIGN_ANGLE_TOL_RAD) {
        return {
          x: ax,
          y: rawY,
          kind: 'vertical',
          label: 'Vertical (V)',
          guideStart: [ax, ay],
        };
      }

      // Perpendicular to previous chained line
      if (options.previousLine !== undefined) {
        const [pdx, pdy] = options.previousLine.dir;
        const pLen = Math.hypot(pdx, pdy);
        if (pLen > 1e-9) {
          const perpX = -pdy / pLen;
          const perpY = pdx / pLen;
          const dot = ux * perpX + uy * perpY;
          const angle = Math.acos(Math.min(1, Math.abs(dot)));
          if (angle <= ALIGN_ANGLE_TOL_RAD) {
            const proj = dx * perpX + dy * perpY;
            return {
              x: ax + proj * perpX,
              y: ay + proj * perpY,
              kind: 'perpendicular',
              label: 'Perpendicular (⊥)',
              targetEntityId: options.previousLine.id,
              guideStart: [ax, ay],
            };
          }
        }
      }

      // Tangent to an arc sharing the chain start point
      if (options.startPointId !== undefined) {
        for (const arc of arcs) {
          if (arc.startPointId !== options.startPointId && arc.endPointId !== options.startPointId) {
            continue;
          }
          const c = points.get(arc.centerPointId);
          if (c === undefined) {
            continue;
          }
          const rx = ax - c.x;
          const ry = ay - c.y;
          const rLen = Math.hypot(rx, ry);
          if (rLen <= 1e-9) {
            continue;
          }
          const tx = -ry / rLen;
          const ty = rx / rLen;
          const dot = ux * tx + uy * ty;
          const angle = Math.acos(Math.min(1, Math.abs(dot)));
          if (angle <= ALIGN_ANGLE_TOL_RAD) {
            const proj = dx * tx + dy * ty;
            return {
              x: ax + proj * tx,
              y: ay + proj * ty,
              kind: 'tangent',
              label: 'Tangent (T)',
              targetEntityId: arc.id,
              guideStart: [ax, ay],
            };
          }
        }
      }
    }
  }

  // Priority 6: Adaptive 1-2-5 Grid Snap
  if (options.gridSnapEnabled !== false) {
    const { minorStepMm } = computeAdaptiveGridStepMm(mmPerPx, options.displayUnit);
    const gx = Math.round(rawX / minorStepMm) * minorStepMm;
    const gy = Math.round(rawY / minorStepMm) * minorStepMm;
    const normalizedGx = Object.is(gx, -0) ? 0 : gx;
    const normalizedGy = Object.is(gy, -0) ? 0 : gy;
    if (Math.hypot(rawX - normalizedGx, rawY - normalizedGy) <= GRID_SNAP_PX * mmPerPx) {
      return {
        x: normalizedGx,
        y: normalizedGy,
        kind: 'grid',
        label: 'Grid',
      };
    }
  }

  return { x: rawX, y: rawY, kind: 'none', label: '' };
}
