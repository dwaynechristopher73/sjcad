import type { FeatureId } from '../document/feature-schema.js';
import type { Vec3 } from '../port/brep-kernel.js';

/** Immutable 2D Cartesian coordinate or vector in canonical sketch millimeters. */
export type Vec2 = readonly [number, number];

/** Canonical Z-up origin reference planes aligned with ADR 003 / ADR 005. */
export type OriginPlaneId = 'XY' | 'XZ' | 'YZ';

/** Stable persistent topological + geometric face selector (structurally compatible with TopoFaceSelector). */
export interface PlanarFaceSelector {
  /** Primary persistent EvolutionData tag (M3.1+). */
  readonly topoTag?: string | undefined;
  /** 0-based index in TopExp::MapShapes("face") order at authoring time. */
  readonly faceIndex: number;
  /** Outward unit normal hint in world Z-up coordinates for resilient re-matching. */
  readonly normalHint: Vec3;
  /** Face surface center-of-mass hint in world Z-up coordinates. */
  readonly centroidHint: Vec3;
  /** Optional surface area hint in mm² for tie-breaking. */
  readonly areaHint?: number | undefined;
}

/** Serializable reference to the 2D sketch support plane. */
export type SketchPlaneRef =
  | {
      readonly kind: 'origin';
      readonly plane: OriginPlaneId;
      /** Signed offset along the plane normal in mm (default 0). */
      readonly offset?: number | undefined;
    }
  | {
      readonly kind: 'planarFace';
      readonly sourceFeatureId: FeatureId;
      readonly face: PlanarFaceSelector;
      readonly offset?: number | undefined;
    }
  | {
      readonly kind: 'datumPlane';
      readonly datumFeatureId: FeatureId;
      readonly offset?: number | undefined;
    };

/** Resolved right-handed orthonormal 3D coordinate frame (normal = cross(xAxis, yAxis)). */
export interface SketchPlaneFrame {
  readonly origin: Vec3;
  readonly xAxis: Vec3;
  readonly yAxis: Vec3;
  readonly normal: Vec3;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

/**
 * Resolve one of the three canonical Z-up origin planes (XY Top, XZ Front, YZ Right)
 * with an optional signed offset along the plane normal in canonical mm.
 */
export function resolveOriginPlaneFrame(plane: OriginPlaneId, offset = 0): SketchPlaneFrame {
  if (!Number.isFinite(offset)) {
    throw new RangeError(`Sketch plane offset must be a finite number, received ${String(offset)}`);
  }

  switch (plane) {
    case 'XY':
      return {
        origin: [0, 0, normalizeZero(offset)],
        xAxis: [1, 0, 0],
        yAxis: [0, 1, 0],
        normal: [0, 0, 1],
      };
    case 'XZ':
      return {
        origin: [0, normalizeZero(-offset), 0],
        xAxis: [1, 0, 0],
        yAxis: [0, 0, 1],
        normal: [0, -1, 0],
      };
    case 'YZ':
      return {
        origin: [normalizeZero(offset), 0, 0],
        xAxis: [0, 1, 0],
        yAxis: [0, 0, 1],
        normal: [1, 0, 0],
      };
  }
}

export type SketchEntityId = string;
export type SketchConstraintId = string;
export type SketchPointId = SketchEntityId;

export interface SketchPointEntity {
  readonly id: SketchPointId;
  readonly kind: 'point';
  readonly x: number;
  readonly y: number;
  readonly construction: boolean;
  /** Convenience flag; equivalent to a Fix constraint at (x, y) if true. */
  readonly fixed?: boolean | undefined;
}

export interface SketchLineEntity {
  readonly id: SketchEntityId;
  readonly kind: 'line';
  readonly startPointId: SketchPointId;
  readonly endPointId: SketchPointId;
  readonly construction: boolean;
}

export interface SketchCircleEntity {
  readonly id: SketchEntityId;
  readonly kind: 'circle';
  readonly centerPointId: SketchPointId;
  readonly radius: number;
  readonly construction: boolean;
}

/**
 * Circular arc parameterized by center, start, end points + explicit radius + ccw flag.
 * The solver automatically adds 2 internal Euclidean radial equations:
 *   ||start - center|| - radius = 0
 *   ||end   - center|| - radius = 0
 * yielding exact 5 DOFs with zero angle wraparound and exact linear Coincident equations.
 */
export interface SketchArcEntity {
  readonly id: SketchEntityId;
  readonly kind: 'arc';
  readonly centerPointId: SketchPointId;
  readonly startPointId: SketchPointId;
  readonly endPointId: SketchPointId;
  readonly radius: number;
  readonly ccw: boolean;
  readonly construction: boolean;
}

export type SketchEntity =
  | SketchPointEntity
  | SketchLineEntity
  | SketchCircleEntity
  | SketchArcEntity;

export type TangentMode = 'auto' | 'external' | 'internal';

interface BaseConstraint {
  readonly id: SketchConstraintId;
  /** When false (reference/driven dimension), excluded from solver and evaluated post-solve. */
  readonly driving: boolean;
}

export type SketchConstraint =
  | (BaseConstraint & {
      readonly kind: 'coincident';
      readonly pointAId: SketchPointId;
      readonly pointBId: SketchPointId;
    })
  | (BaseConstraint & {
      readonly kind: 'fix';
      readonly pointId: SketchPointId;
      readonly x: number;
      readonly y: number;
    })
  | (BaseConstraint & {
      readonly kind: 'horizontal';
      readonly entityId?: SketchEntityId | undefined;
      readonly pointAId?: SketchPointId | undefined;
      readonly pointBId?: SketchPointId | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'vertical';
      readonly entityId?: SketchEntityId | undefined;
      readonly pointAId?: SketchPointId | undefined;
      readonly pointBId?: SketchPointId | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'parallel';
      readonly lineAId: SketchEntityId;
      readonly lineBId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'perpendicular';
      readonly lineAId: SketchEntityId;
      readonly lineBId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'tangent';
      readonly entityAId: SketchEntityId;
      readonly entityBId: SketchEntityId;
      readonly mode?: TangentMode | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'equal';
      readonly entityAId: SketchEntityId;
      readonly entityBId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'concentric';
      readonly entityAId: SketchEntityId;
      readonly entityBId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'midpoint';
      readonly pointId: SketchPointId;
      readonly lineId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'pointOnLine';
      readonly pointId: SketchPointId;
      readonly lineId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'pointOnCircle';
      readonly pointId: SketchPointId;
      readonly circleOrArcId: SketchEntityId;
    })
  | (BaseConstraint & {
      readonly kind: 'distance';
      readonly pointAId: SketchPointId;
      readonly targetKind: 'point' | 'line';
      readonly targetId: SketchEntityId;
      readonly value: number;
    })
  | (BaseConstraint & {
      readonly kind: 'horizontalDistance';
      readonly pointAId: SketchPointId;
      readonly pointBId: SketchPointId;
      readonly value: number;
      readonly signed?: boolean | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'verticalDistance';
      readonly pointAId: SketchPointId;
      readonly pointBId: SketchPointId;
      readonly value: number;
      readonly signed?: boolean | undefined;
    })
  | (BaseConstraint & {
      readonly kind: 'radius';
      readonly entityId: SketchEntityId;
      readonly value: number;
    })
  | (BaseConstraint & {
      readonly kind: 'diameter';
      readonly entityId: SketchEntityId;
      readonly value: number;
    })
  | (BaseConstraint & {
      readonly kind: 'angle';
      readonly lineAId: SketchEntityId;
      readonly lineBId: SketchEntityId;
      readonly valueRad: number;
    });

export interface SketchData {
  readonly plane: SketchPlaneRef;
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
}

export interface CreateRectangleSketchOptions {
  readonly idPrefix?: string | undefined;
  readonly construction?: boolean | undefined;
  readonly fixOrigin?: boolean | undefined;
  readonly constrainDimensions?: boolean | undefined;
}

export interface RectangleSketchPrimitives {
  readonly entities: readonly SketchEntity[];
  readonly constraints: readonly SketchConstraint[];
  readonly pointIds: readonly [SketchPointId, SketchPointId, SketchPointId, SketchPointId];
  readonly lineIds: readonly [SketchEntityId, SketchEntityId, SketchEntityId, SketchEntityId];
}

/**
 * Decompose an axis-aligned rectangle into 4 shared CCW corner points, 4 lines,
 * and 2 horizontal + 2 vertical constraints (plus optional origin fix and width/height dimensions).
 */
export function createRectangleSketchPrimitives(
  origin: Vec2,
  width: number,
  height: number,
  options?: CreateRectangleSketchOptions,
): RectangleSketchPrimitives {
  const [ox, oy] = origin;
  if (!Number.isFinite(ox) || !Number.isFinite(oy)) {
    throw new RangeError(`Rectangle origin must be finite, received [${String(ox)}, ${String(oy)}]`);
  }
  if (!Number.isFinite(width) || width <= 0) {
    throw new RangeError(`Rectangle width must be a positive finite number, received ${String(width)}`);
  }
  if (!Number.isFinite(height) || height <= 0) {
    throw new RangeError(`Rectangle height must be a positive finite number, received ${String(height)}`);
  }

  const prefix = options?.idPrefix?.trim() || 'rect';
  const construction = options?.construction ?? false;

  const p0Id = `${prefix}-p0`;
  const p1Id = `${prefix}-p1`;
  const p2Id = `${prefix}-p2`;
  const p3Id = `${prefix}-p3`;

  const lBottomId = `${prefix}-l0`;
  const lRightId = `${prefix}-l1`;
  const lTopId = `${prefix}-l2`;
  const lLeftId = `${prefix}-l3`;

  const entities: SketchEntity[] = [
    { id: p0Id, kind: 'point', x: ox, y: oy, construction },
    { id: p1Id, kind: 'point', x: ox + width, y: oy, construction },
    { id: p2Id, kind: 'point', x: ox + width, y: oy + height, construction },
    { id: p3Id, kind: 'point', x: ox, y: oy + height, construction },
    { id: lBottomId, kind: 'line', startPointId: p0Id, endPointId: p1Id, construction },
    { id: lRightId, kind: 'line', startPointId: p1Id, endPointId: p2Id, construction },
    { id: lTopId, kind: 'line', startPointId: p2Id, endPointId: p3Id, construction },
    { id: lLeftId, kind: 'line', startPointId: p3Id, endPointId: p0Id, construction },
  ];

  const constraints: SketchConstraint[] = [
    { id: `${prefix}-c-h0`, kind: 'horizontal', entityId: lBottomId, driving: true },
    { id: `${prefix}-c-h1`, kind: 'horizontal', entityId: lTopId, driving: true },
    { id: `${prefix}-c-v0`, kind: 'vertical', entityId: lRightId, driving: true },
    { id: `${prefix}-c-v1`, kind: 'vertical', entityId: lLeftId, driving: true },
  ];

  if (options?.fixOrigin === true) {
    constraints.push({
      id: `${prefix}-c-fix`,
      kind: 'fix',
      pointId: p0Id,
      x: ox,
      y: oy,
      driving: true,
    });
  }

  if (options?.constrainDimensions === true) {
    constraints.push(
      {
        id: `${prefix}-c-width`,
        kind: 'horizontalDistance',
        pointAId: p0Id,
        pointBId: p1Id,
        value: width,
        signed: true,
        driving: true,
      },
      {
        id: `${prefix}-c-height`,
        kind: 'verticalDistance',
        pointAId: p0Id,
        pointBId: p3Id,
        value: height,
        signed: true,
        driving: true,
      },
    );
  }

  return {
    entities,
    constraints,
    pointIds: [p0Id, p1Id, p2Id, p3Id],
    lineIds: [lBottomId, lRightId, lTopId, lLeftId],
  };
}
