import {
  validateBoxParams,
  type BoundingBox,
  type BoxParams,
  type BRepKernel,
  type ShapeId,
  type StepExportOptions,
  type TessellatedMesh,
  type TessellationOptions,
} from '../port/brep-kernel.js';

/** Immutable parametric document state for Milestone 0. */
export interface DocumentState {
  readonly box: BoxParams;
}

/** Serializable command union for deterministic document mutations. */
export type DocumentCommand = {
  readonly type: 'SET_BOX_PARAMS';
  readonly params: BoxParams;
};

/** Evaluated B-Rep and tessellation snapshot returned to callers and Workers. */
export interface DocumentEvaluation {
  readonly state: DocumentState;
  readonly volume: number;
  readonly boundingBox: BoundingBox;
  readonly mesh: TessellatedMesh;
  readonly vertexCount: number;
  readonly triangleCount: number;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

function cloneBoxParams(params: BoxParams): BoxParams {
  return {
    width: params.width,
    height: params.height,
    depth: params.depth,
  };
}

function cloneState(state: DocumentState): DocumentState {
  return {
    box: cloneBoxParams(state.box),
  };
}

/**
 * Deterministic document command processor with undo/redo history and
 * automatic lifecycle management of active B-Rep shape handles.
 */
export class DocumentSession {
  readonly #kernel: BRepKernel;
  readonly #tessellationOptions: TessellationOptions | undefined;
  #state: DocumentState;
  #activeShapeId: ShapeId | null = null;
  readonly #undoStack: DocumentState[] = [];
  readonly #redoStack: DocumentState[] = [];
  #disposed = false;

  constructor(
    kernel: BRepKernel,
    initialBox: BoxParams,
    tessellationOptions?: TessellationOptions,
  ) {
    validateBoxParams(initialBox);
    this.#kernel = kernel;
    this.#tessellationOptions = tessellationOptions;
    this.#state = { box: cloneBoxParams(initialBox) };
  }

  #assertActive(): void {
    if (this.#disposed) {
      throw new Error('DocumentSession has been disposed');
    }
  }

  #releaseActiveShape(): void {
    if (this.#activeShapeId !== null) {
      this.#kernel.releaseShape(this.#activeShapeId);
      this.#activeShapeId = null;
    }
  }

  #rebuild(): DocumentEvaluation {
    this.#releaseActiveShape();
    const shapeId = this.#kernel.createBox(this.#state.box);
    this.#activeShapeId = shapeId;

    const volume = this.#kernel.getVolume(shapeId);
    const boundingBox = this.#kernel.getBoundingBox(shapeId);
    const mesh = this.#kernel.tessellate(shapeId, this.#tessellationOptions);

    return {
      state: cloneState(this.#state),
      volume,
      boundingBox,
      mesh,
      vertexCount: mesh.vertexCount,
      triangleCount: mesh.triangleCount,
      canUndo: this.#undoStack.length > 0,
      canRedo: this.#redoStack.length > 0,
    };
  }

  /** Build (or rebuild) the current document state and return geometry + mesh metrics. */
  evaluate(): DocumentEvaluation {
    this.#assertActive();
    return this.#rebuild();
  }

  /** Apply a serializable document command, pushing the previous state onto the undo stack. */
  execute(command: DocumentCommand): DocumentEvaluation {
    this.#assertActive();
    switch (command.type) {
      case 'SET_BOX_PARAMS': {
        validateBoxParams(command.params);
        this.#undoStack.push(cloneState(this.#state));
        this.#redoStack.length = 0;
        this.#state = { box: cloneBoxParams(command.params) };
        return this.#rebuild();
      }
    }
  }

  /** Revert the most recent document command deterministically. */
  undo(): DocumentEvaluation {
    this.#assertActive();
    const previous = this.#undoStack.pop();
    if (previous === undefined) {
      return this.#rebuild();
    }
    this.#redoStack.push(cloneState(this.#state));
    this.#state = cloneState(previous);
    return this.#rebuild();
  }

  /** Re-apply the most recently undone document command deterministically. */
  redo(): DocumentEvaluation {
    this.#assertActive();
    const next = this.#redoStack.pop();
    if (next === undefined) {
      return this.#rebuild();
    }
    this.#undoStack.push(cloneState(this.#state));
    this.#state = cloneState(next);
    return this.#rebuild();
  }

  /** Export the currently active exact B-Rep solid as an ISO-10303-21 STEP string. */
  exportStep(options?: StepExportOptions): string {
    this.#assertActive();
    if (this.#activeShapeId === null) {
      this.#activeShapeId = this.#kernel.createBox(this.#state.box);
    }
    return this.#kernel.exportStep(this.#activeShapeId, options);
  }

  /** Release active shape handles. Pass `disposeKernel: true` to also dispose the underlying kernel. */
  dispose(disposeKernel = false): void {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    this.#releaseActiveShape();
    this.#undoStack.length = 0;
    this.#redoStack.length = 0;
    if (disposeKernel) {
      this.#kernel.dispose();
    }
  }
}
