/**
 * Deterministic 2D hide & sheet pattern nesting schema (`L-03`, `L-04` `BEAT`, ADR 006 §3, R2 §3.4).
 *
 * Pure headless TypeScript (zero DOM/Three.js/external deps beyond `@sjcad/interchange`).
 */

import type { Point2D } from '../stitch-line.js';
import type { LeatherPattern2D } from '../patterns/pattern-schema.js';

export type GrainLockMode =
  | 'locked-0'
  | 'bidirectional-0-180'
  | 'orthogonal-90'
  | 'free-step';

export interface NestablePartInput {
  readonly patternId: string;
  /** Optional source `LeatherPattern2D` (if provided, `cutContour` and `grainDirectionRad` default from it). */
  readonly pattern?: LeatherPattern2D | undefined;
  /** Closed outer cut contour in canonical mm (CCW/CW normalized internally). Required if `pattern` is omitted. */
  readonly cutContour?: readonly Point2D[] | undefined;
  /** Part's own grain direction angle in radians (default `pattern?.grainDirectionRad ?? 0`). */
  readonly grainDirectionRad?: number | undefined;
  /** Number of instances of this part to nest (`>= 0`). */
  readonly quantity: number;
  readonly grainLock: GrainLockMode;
  /** Angle step in degrees when `grainLock === 'free-step'` (default `15`). */
  readonly angleStepDeg?: number | undefined;
  /** Allow mirroring across grain axis (default `false` for asymmetrical grain-side leather). */
  readonly allowMirror?: boolean | undefined;
}

export interface HideDefectZone {
  readonly id: string;
  readonly label: string;
  /** Closed polygon (CW/CCW normalized internally) representing scars, brands, or thin belly zones. */
  readonly polygon: readonly Point2D[];
}

export interface NestingSheetSpec {
  readonly id: string;
  readonly name: string;
  readonly kind: 'rectangle' | 'irregular-hide';
  /** Closed outer boundary polygon in canonical mm. */
  readonly boundaryPolygon: readonly Point2D[];
  readonly defectZones: readonly HideDefectZone[];
  /** Inward safety margin from hide/sheet outer edge in mm (`>= 0`). */
  readonly borderMarginMm: number;
  /** Minimum clearance between adjacent placed parts in mm (`>= 0`). */
  readonly partSpacingMm: number;
  /** Laser/blade kerf width in mm (`>= 0`). */
  readonly laserKerfMm: number;
  /** Backbone/grain reference direction of the hide in radians (default `0` = `+X`). */
  readonly hideGrainAngleRad: number;
  /** Deterministic PRNG seed for reproducible Simulated Annealing layouts. */
  readonly randomSeed: number;
  /** Maximum SA iterations (`>= 0`). */
  readonly maxIterations: number;
  /** Soft wall-clock safety ceiling in ms (`> 0`). */
  readonly timeBudgetMs: number;
}

export interface NestedPartPlacement {
  readonly patternId: string;
  readonly instanceIndex: number;
  readonly sheetIndex: number;
  /** World-space translation applied after rotation (and optional mirror) around local origin. */
  readonly translation: Point2D;
  /** Rotation angle applied to the part in radians (normalized to `[0, 2π)`). */
  readonly rotationRad: number;
  /** Effective grain direction of the placed part in world radians (`partGrain + rotationRad`). */
  readonly effectiveGrainAngleRad: number;
  readonly mirrored: boolean;
  /** Final placed cut contour in canonical world mm (CCW). */
  readonly placedCutContour: readonly Point2D[];
}

export interface NestingResult {
  readonly placements: readonly NestedPartPlacement[];
  readonly unplacedPatternIds: readonly string[];
  readonly sheetsUsed: number;
  /** Total usable area of a single sheet/hide after border erosion & defect subtraction (mm²). */
  readonly usableSheetAreaMm2: number;
  /** Total area of placed parts (mm²). */
  readonly placedAreaMm2: number;
  /** Fraction of total usable hide/sheet area covered by placed parts `[0, 1]`. */
  readonly materialUtilization: number;
  /** Fraction of tight placed bounding-box area covered by placed parts on sheet 0 `[0, 1]`. */
  readonly boundingBoxUtilization: number;
  /** Exact Clipper2 post-verification: every placed pair has `intersection` area `=== 0` at inflated clearance. */
  readonly verifiedNonOverlapping: boolean;
  /** Exact Clipper2 post-verification: every placed part has `difference(P_i, H_usable)` area `=== 0`. */
  readonly verifiedWithinUsableBounds: boolean;
  readonly elapsedMs: number;
  readonly warnings: readonly string[];
}
