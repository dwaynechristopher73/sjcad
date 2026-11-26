/**
 * Unified 2D leathercraft pattern schema & `@sjcad/interchange` `Export2DDocument` bridge.
 *
 * Pure headless TypeScript (zero DOM/Three.js/occt-wasm imports), canonical IEEE-754 mm.
 * Grounded in R2 §3.4, ADR 006, and ADR 008.
 */

import type { PrecisionProfileId } from '@sjcad/kernel';
import {
  computeDocumentBounds,
  ensurePolygonWinding,
  polygonToContour2D,
  type Contour2D,
  type Curve2D,
  type Export2DDocument,
  type Layer2D,
  type OperationLayer,
} from '@sjcad/interchange';
import type { GeneratedStitchLine, Point2D, StitchHole } from '../stitch-line.js';

export type LeatherPatternErrorCode =
  | 'INVALID_CONTOUR'
  | 'INVALID_SEAM_ALLOWANCE'
  | 'INVALID_NEUTRAL_AXIS_FACTOR'
  | 'INVALID_GUSSET_PARAMS'
  | 'INVALID_SKIVING_ZONE'
  | 'INVALID_HARDWARE_MARKER'
  | 'INVALID_LAMINATE_SPEC'
  | 'CORE_STITCH_CLEARANCE_VIOLATION'
  | 'INVALID_TEMPLATE_PARAMS'
  | 'INVALID_NESTING_SPEC';

/** Structured domain error for leathercraft pattern, template, and nesting failures. */
export class LeatherPatternError extends RangeError {
  readonly code: LeatherPatternErrorCode;

  constructor(code: LeatherPatternErrorCode, message: string) {
    super(message);
    this.name = 'LeatherPatternError';
    this.code = code;
  }
}

export type SeamCornerJoin = 'miter' | 'bevel' | 'round' | 'notched-v';

export interface EdgeSeamAllowance {
  readonly edgeId: string;
  /** Outward seam allowance in mm (`>= 0`; `0` = flush/raw burnished edge). */
  readonly allowanceMm: number;
}

export interface SeamAllowanceSpec {
  readonly defaultAllowanceMm: number;
  readonly perEdgeOverrides: readonly EdgeSeamAllowance[];
  readonly cornerJoin: SeamCornerJoin;
  /** Maximum miter extension ratio relative to max adjacent allowance (default `2.5`). */
  readonly miterLimit?: number | undefined;
  /** Relief V-notch included angle in degrees for `'notched-v'` corners (default `90`). */
  readonly notchAngleDeg?: number | undefined;
  /** Chord tolerance in mm for `'round'` corner arcs (default `0.0005`). */
  readonly arcToleranceMm?: number | undefined;
  /** Optional explicit inward offset for interior `cutHoles` (defaults to `defaultAllowanceMm`). */
  readonly holeAllowanceMm?: number | undefined;
}

export type SkivingProfileKind = 'feathered-zero' | 'linear-bevel' | 'step-lap' | 'folded-edge';

export interface FoldCreaseSegment {
  readonly id: string;
  readonly start: Point2D;
  readonly end: Point2D;
  readonly label?: string | undefined;
}

export interface SkivingZone {
  readonly id: string;
  readonly edgeIds: readonly string[];
  readonly widthMm: number;
  readonly nominalThicknessMm: number;
  readonly targetEdgeThicknessMm: number;
  readonly profile: SkivingProfileKind;
  readonly side: 'flesh' | 'grain';
  /** Evaluated 2D inward skiving boundary polygon(s) (CCW) routed to `score`/`pen` layer. */
  readonly zonePolygons?: readonly (readonly Point2D[])[] | undefined;
  /** Optional evaluated fold-crease segment(s) (e.g. for `'folded-edge'` profile) routed to `crease`. */
  readonly creaseSegments?: readonly FoldCreaseSegment[] | undefined;
}

export type HardwarePresetKind =
  | 'rivet-double-cap'
  | 'rivet-copper'
  | 'chicago-screw'
  | 'snap-line-20'
  | 'snap-line-24'
  | 'snap-magnetic'
  | 'buckle-prong-slot'
  | 'sam-browne-stud'
  | 'grommet-eyelet'
  | 'custom-round'
  | 'custom-oblong';

export interface HardwareMarker {
  readonly id: string;
  readonly label: string;
  readonly preset: HardwarePresetKind;
  readonly position: Point2D;
  readonly rotationDeg: number;
  readonly primaryDiameterMm: number;
  /** Slot overall length in mm for oblong slots / buckle prong tongues. */
  readonly slotLengthMm?: number | undefined;
  /** Center-to-center prong spacing in mm for magnetic snap twin slots. */
  readonly prongSpacingMm?: number | undefined;
  /** Prong slot width in mm for magnetic snaps. */
  readonly prongSlotWidthMm?: number | undefined;
  /** Cap/flange clearance outer diameter in mm (routed to `construction` layer). */
  readonly capOuterDiameterMm?: number | undefined;
  /** Evaluated CW 2D cut hole/slot contour(s) routed to `cut` layer. */
  readonly cutContours?: readonly (readonly Point2D[])[] | undefined;
  /** Evaluated CCW 2D clearance ring contour(s) routed to `construction` layer. */
  readonly clearanceContours?: readonly (readonly Point2D[])[] | undefined;
}

export interface AlignmentNotch {
  readonly id?: string | undefined;
  readonly position: Point2D;
  readonly normal: Point2D;
  readonly depthMm: number;
  readonly kind?: 'center-v' | 'corner-tick' | 'registration' | undefined;
  readonly arcLengthMm?: number | undefined;
  readonly label?: string | undefined;
}

export interface PatternStitchLine {
  readonly specId: string;
  readonly name: string;
  readonly stitchLine: GeneratedStitchLine;
}

export interface LeatherPatternLayerMapping {
  readonly cut: 'cut';
  readonly stitch: 'stitch';
  readonly skive: 'score' | 'pen';
  readonly hardwareCut: 'cut';
  readonly hardwareClearance: 'construction';
  readonly foldCrease: 'crease';
}

export const DEFAULT_LEATHER_LAYER_MAPPING: LeatherPatternLayerMapping = Object.freeze({
  cut: 'cut',
  stitch: 'stitch',
  skive: 'score',
  hardwareCut: 'cut',
  hardwareClearance: 'construction',
  foldCrease: 'crease',
});

/** Unified 2D production leather pattern emitted by seam allowance, gusset, and product builders. */
export interface LeatherPattern2D {
  readonly id: string;
  readonly name: string;
  readonly leatherThicknessMm: number;
  /** Net (finished seam-line) contour in canonical mm (CCW). */
  readonly netContour: readonly Point2D[];
  /** Cut contour after seam allowance expansion in canonical mm (CCW). */
  readonly cutContour: readonly Point2D[];
  /** Interior cut-out holes in canonical mm (CW). */
  readonly cutHoles: readonly (readonly Point2D[])[];
  /** Optional ordered edge IDs corresponding 1:1 with edges of `netContour`. */
  readonly edgeIds?: readonly string[] | undefined;
  /** Grain/backbone direction angle in radians (default `0` = `+X`). */
  readonly grainDirectionRad: number;
  readonly stitchLines: readonly PatternStitchLine[];
  readonly skivingZones: readonly SkivingZone[];
  readonly hardwareMarkers: readonly HardwareMarker[];
  readonly alignmentNotches: readonly AlignmentNotch[];
  /** Optional standalone fold/pleat crease lines routed to the `crease` layer. */
  readonly foldCreases?: readonly FoldCreaseSegment[] | undefined;
  /** Semantic operation-layer routing tags compatible with `@sjcad/interchange`. */
  readonly layerMapping: LeatherPatternLayerMapping;
  readonly metadata?: Readonly<Record<string, string | number | boolean>> | undefined;
}

export interface LeatherExport2DOptions {
  readonly name?: string | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  /** Include the reference net contour on the `construction` layer (default `false`). */
  readonly includeNetContourReference?: boolean | undefined;
  /** Include alignment notch tick marks on the `construction` layer (default `true`). */
  readonly includeAlignmentNotches?: boolean | undefined;
}

function stitchHoleToContour2D(
  patternId: string,
  specId: string,
  hole: StitchHole,
): Contour2D | null {
  const pts = hole.contour2D;
  if (pts.length < 2) {
    return null;
  }
  const id = `${patternId}-${specId}-h${String(hole.index)}`;
  if (pts.length === 2) {
    const start = pts[0];
    const end = pts[1];
    if (start === undefined || end === undefined) {
      return null;
    }
    return {
      id,
      role: 'open',
      closed: false,
      nestingDepth: 0,
      curves: [{ kind: 'line', start, end }],
      metadata: {
        style: hole.style,
        arcLengthMm: hole.arcLengthMm,
      },
    };
  }
  const cw = ensurePolygonWinding(pts, false);
  return polygonToContour2D(id, cw, 'hole', 1);
}

/**
 * Convert one or more `LeatherPattern2D` objects into a canonical `@sjcad/interchange`
 * `Export2DDocument` preserving semantic manufacturing layers (`cut`, `stitch`, `score`/`pen`,
 * `crease`, `construction`).
 */
export function leatherPatternToExport2DDocument(
  patterns: readonly LeatherPattern2D[],
  options?: LeatherExport2DOptions,
): Export2DDocument {
  const precisionProfile: PrecisionProfileId = options?.precisionProfile ?? 'leather';
  const docName = options?.name ?? (patterns[0]?.name ?? 'leather-pattern');
  const includeNetRef = options?.includeNetContourReference ?? false;
  const includeNotches = options?.includeAlignmentNotches ?? true;

  const layerBuckets = new Map<OperationLayer, Contour2D[]>();
  const pushContour = (op: OperationLayer, contour: Contour2D): void => {
    const existing = layerBuckets.get(op);
    if (existing !== undefined) {
      existing.push(contour);
    } else {
      layerBuckets.set(op, [contour]);
    }
  };

  for (const pattern of patterns) {
    const map = pattern.layerMapping;
    const cutId = `${pattern.id}-cut-outer`;

    if (pattern.cutContour.length >= 3) {
      const outerCcw = ensurePolygonWinding(pattern.cutContour, true);
      pushContour(map.cut, polygonToContour2D(cutId, outerCcw, 'outer', 0));
    }

    for (let h = 0; h < pattern.cutHoles.length; h += 1) {
      const hole = pattern.cutHoles[h];
      if (hole === undefined || hole.length < 3) continue;
      const holeCw = ensurePolygonWinding(hole, false);
      pushContour(
        map.cut,
        polygonToContour2D(`${pattern.id}-cut-hole-${String(h)}`, holeCw, 'hole', 1, cutId),
      );
    }

    if (includeNetRef && pattern.netContour.length >= 3) {
      const netCcw = ensurePolygonWinding(pattern.netContour, true);
      pushContour(
        'construction',
        polygonToContour2D(`${pattern.id}-net-ref`, netCcw, 'outer', 0),
      );
    }

    // Stitch lines -> `stitch` layer
    for (const ps of pattern.stitchLines) {
      for (const hole of ps.stitchLine.holes) {
        const contour = stitchHoleToContour2D(pattern.id, ps.specId, hole);
        if (contour !== null) {
          pushContour(map.stitch, contour);
        }
      }
    }

    // Skiving zones -> `score` or `pen` layer + optional `crease` segments
    for (const skive of pattern.skivingZones) {
      if (skive.zonePolygons !== undefined) {
        for (let z = 0; z < skive.zonePolygons.length; z += 1) {
          const poly = skive.zonePolygons[z];
          if (poly === undefined || poly.length < 3) continue;
          const ccw = ensurePolygonWinding(poly, true);
          pushContour(
            map.skive,
            polygonToContour2D(`${pattern.id}-skive-${skive.id}-${String(z)}`, ccw, 'outer', 0),
          );
        }
      }
      if (skive.creaseSegments !== undefined) {
        for (const seg of skive.creaseSegments) {
          pushContour(map.foldCrease, {
            id: `${pattern.id}-skive-crease-${seg.id}`,
            role: 'open',
            closed: false,
            nestingDepth: 0,
            curves: [{ kind: 'line', start: seg.start, end: seg.end }],
          });
        }
      }
    }

    // Standalone fold creases -> `crease` layer
    if (pattern.foldCreases !== undefined) {
      for (const crease of pattern.foldCreases) {
        pushContour(map.foldCrease, {
          id: `${pattern.id}-crease-${crease.id}`,
          role: 'open',
          closed: false,
          nestingDepth: 0,
          curves: [{ kind: 'line', start: crease.start, end: crease.end }],
        });
      }
    }

    // Hardware markers -> cut holes on `cut` layer + clearance rings on `construction` layer
    for (const hw of pattern.hardwareMarkers) {
      if (hw.cutContours !== undefined) {
        for (let c = 0; c < hw.cutContours.length; c += 1) {
          const ring = hw.cutContours[c];
          if (ring === undefined || ring.length < 3) continue;
          const cw = ensurePolygonWinding(ring, false);
          pushContour(
            map.hardwareCut,
            polygonToContour2D(`${pattern.id}-hw-${hw.id}-cut-${String(c)}`, cw, 'hole', 1, cutId),
          );
        }
      }
      if (hw.clearanceContours !== undefined) {
        for (let c = 0; c < hw.clearanceContours.length; c += 1) {
          const ring = hw.clearanceContours[c];
          if (ring === undefined || ring.length < 3) continue;
          const ccw = ensurePolygonWinding(ring, true);
          pushContour(
            map.hardwareClearance,
            polygonToContour2D(`${pattern.id}-hw-${hw.id}-clr-${String(c)}`, ccw, 'mark', 0),
          );
        }
      }
    }

    // Alignment notches -> `construction` marks
    if (includeNotches) {
      for (let n = 0; n < pattern.alignmentNotches.length; n += 1) {
        const notch = pattern.alignmentNotches[n];
        if (notch === undefined) continue;
        const nx = notch.normal[0];
        const ny = notch.normal[1];
        const len = Math.hypot(nx, ny);
        if (len <= 1e-12) continue;
        const ux = nx / len;
        const uy = ny / len;
        const tx = -uy;
        const ty = ux;
        const depth = Math.max(0.5, notch.depthMm);
        const halfBase = depth * 0.6;
        const tip: Point2D = [notch.position[0] + ux * depth, notch.position[1] + uy * depth];
        const curves: Curve2D[] =
          notch.kind === 'center-v'
            ? [
                {
                  kind: 'line',
                  start: [notch.position[0] - tx * halfBase, notch.position[1] - ty * halfBase],
                  end: tip,
                },
                {
                  kind: 'line',
                  start: tip,
                  end: [notch.position[0] + tx * halfBase, notch.position[1] + ty * halfBase],
                },
              ]
            : [{ kind: 'line', start: notch.position, end: tip }];
        pushContour('construction', {
          id: `${pattern.id}-notch-${notch.id ?? String(n)}`,
          role: 'mark',
          closed: false,
          nestingDepth: 0,
          curves,
        });
      }
    }
  }

  const orderedOps: readonly OperationLayer[] = [
    'engrave',
    'score',
    'crease',
    'pen',
    'stitch',
    'knife',
    'cut',
    'construction',
  ];

  const layers: Layer2D[] = [];
  for (const op of orderedOps) {
    const contours = layerBuckets.get(op);
    if (contours !== undefined && contours.length > 0) {
      layers.push({
        operation: op,
        name: op.toUpperCase(),
        contours,
      });
    }
  }

  const bounds = computeDocumentBounds(layers, 1e-3);
  return {
    name: docName,
    precisionProfile,
    units: 'mm',
    bounds,
    layers,
  };
}
