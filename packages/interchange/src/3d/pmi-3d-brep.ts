import type { BRepKernel, PrecisionProfileId, ShapeId } from '@sjcad/kernel';
import type { GdtFeatureOfSizeSpec } from '../2d/technical-drawing-gdt.js';
import type { StepAp242PmiPayload } from './step-ap242-pmi.js';
import { proposeDefaultStepAp242Pmi } from './step-ap242-pmi-brep.js';
import {
  buildPmi3DAnnotationSceneFromFaces,
  type Pmi3DAnnotationScene,
} from './pmi-3d-annotations.js';

/** Options for extracting a deterministic 3D PMI annotation scene directly from a B-Rep solid. */
export interface ExtractPmi3DAnnotationsOptions {
  readonly partName?: string | undefined;
  readonly precisionProfile?: PrecisionProfileId | undefined;
  /** Optional explicit semantic PMI payload; auto-proposed via `proposeDefaultStepAp242Pmi` when omitted. */
  readonly pmi?: StepAp242PmiPayload | undefined;
  /** Optional per-frame feature-of-size envelopes forwarded to `H-04` live `MMC`/`LMC` bonus math. */
  readonly featureOfSizeByFrameId?: Readonly<Record<string, GdtFeatureOfSizeSpec>> | undefined;
}

/**
 * Extract a deterministic `Pmi3DAnnotationScene` directly from an evaluated OCCT B-Rep solid
 * using strictly read-only kernel queries (`getFaceDescriptors` + `getBoundingBox`).
 * Creates zero temporary OCCT shapes (`P-13 = 0`, `+0 B` WASM).
 */
export function extractPmi3DAnnotationsFromBRep(
  kernel: BRepKernel,
  shapeId: ShapeId,
  options?: ExtractPmi3DAnnotationsOptions,
): Pmi3DAnnotationScene {
  const faces = kernel.getFaceDescriptors(shapeId);
  const bbox = kernel.getBoundingBox(shapeId);
  const precisionProfile: PrecisionProfileId =
    options?.precisionProfile ?? options?.pmi?.precisionProfile ?? 'machining';
  const partName = (options?.partName ?? options?.pmi?.partName ?? 'SJCadPart').trim();
  const payload: StepAp242PmiPayload =
    options?.pmi ?? proposeDefaultStepAp242Pmi(kernel, shapeId, partName, precisionProfile);

  return buildPmi3DAnnotationSceneFromFaces(
    payload,
    faces,
    bbox,
    options?.featureOfSizeByFrameId,
  );
}
