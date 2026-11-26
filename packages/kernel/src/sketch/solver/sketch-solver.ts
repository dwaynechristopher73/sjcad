import type { PrecisionProfile } from '../../precision/precision-profile.js';
import type {
  SketchConstraintId,
  SketchEntity,
  SketchPointId,
} from '../sketch-schema.js';
import type { M4SketchConstraint, M4SketchEntity } from '../sketch-spline.js';

export type SketchSolveStatus =
  | 'fully_constrained'
  | 'under_constrained'
  | 'over_constrained_redundant'
  | 'over_constrained_conflicting'
  | 'failed_to_converge';

export interface SketchDragTarget {
  readonly pointId: SketchPointId;
  readonly targetX: number;
  readonly targetY: number;
}

export interface SketchSolveOptions {
  readonly profile: PrecisionProfile;
  readonly maxIterations?: number | undefined;
  readonly dragTarget?: SketchDragTarget | undefined;
}

export interface SketchSolveResult<TEntity extends M4SketchEntity = SketchEntity> {
  readonly status: SketchSolveStatus;
  readonly converged: boolean;
  /** Remaining degrees of freedom across all connected components (n - rank). */
  readonly dof: number;
  /** Numerical rank of the active driving Jacobian. */
  readonly rank: number;
  /** Total free scalar variables before constraint elimination. */
  readonly variableCount: number;
  /** Total active driving scalar equations (including internal arc-radius & point.fixed equations). */
  readonly equationCount: number;
  /** Infinity-norm of active residual vector in canonical mm. */
  readonly maxResidual: number;
  readonly iterations: number;
  /** Solved entities (same order/IDs as input, with updated coordinates and radii). */
  readonly entities: readonly TEntity[];
  /** Constraint IDs identified as linearly dependent (status === 'over_constrained_redundant'). */
  readonly redundantConstraintIds: readonly SketchConstraintId[];
  /** Constraint IDs in the minimal conflicting set (status === 'over_constrained_conflicting'). */
  readonly conflictingConstraintIds: readonly SketchConstraintId[];
  /** Point IDs whose right-nullspace projection norm > 1e-6 (for UI blue vs green/black coloring). */
  readonly underConstrainedPointIds: readonly SketchPointId[];
  /** Measured values (mm or rad) for non-driving reference dimensions keyed by constraint ID. */
  readonly drivenValues: Readonly<Record<SketchConstraintId, number>>;
}

/** Swappable headless 2D constraint solver port (default: pure-TS Dogleg/LM). */
export interface SketchSolver {
  solve<TEntity extends M4SketchEntity = SketchEntity>(
    entities: readonly TEntity[],
    constraints: readonly M4SketchConstraint[],
    options: SketchSolveOptions,
  ): SketchSolveResult<TEntity>;
}
