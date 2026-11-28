/**
 * ADR 016 §4 Mixed-Scale `horology` Viewport Deflection Clamp (`W7-UI-HOROLOGY`).
 *
 * Strictly pure TypeScript (zero runtime `@sjcad/*` imports; `import type` only).
 * - Preserves exact `5e-4 mm` linear deflection for all watch-scale parts with `bboxDiagMm <= 100 mm`.
 * - Clamps macro bodies (`bboxDiagMm > 100 mm`, e.g. macro `R = 50 mm` spheres) strictly for
 *   viewport display tessellation to `Math.max(5e-4, bboxDiagMm * 1e-4)` so Chromium never freezes.
 * - Never alters B-Rep geometry, `K-09` kernel tessellation defaults, or `X-10` STL/3MF exports.
 */

import type {
  BoundingBox,
  DocumentTessellationResolver,
  PrecisionProfileId,
  TessellationOptions,
} from '@sjcad/kernel';

export const HOROLOGY_FINE_DEFLECTION_MM = 5e-4;
export const HOROLOGY_CLAMP_DIAGONAL_THRESHOLD_MM = 100;
export const HOROLOGY_MACRO_DEFLECTION_RATIO = 1e-4;

/**
 * Resolve the viewport display linear deflection (mm) for a body bounding box under
 * the active precision profile per ADR 016 §4 and R10 §4.3.
 */
export function resolveHorologyViewportLinearDeflection(
  bbox: BoundingBox,
  precisionProfile: PrecisionProfileId,
  baseLinearDeflectionMm: number,
): number {
  if (precisionProfile !== 'horology') {
    return baseLinearDeflectionMm;
  }
  const dx = bbox.max[0] - bbox.min[0];
  const dy = bbox.max[1] - bbox.min[1];
  const dz = bbox.max[2] - bbox.min[2];
  const bboxDiagMm = Math.hypot(dx, dy, dz);
  if (!Number.isFinite(bboxDiagMm) || bboxDiagMm <= HOROLOGY_CLAMP_DIAGONAL_THRESHOLD_MM) {
    return Math.min(baseLinearDeflectionMm, HOROLOGY_FINE_DEFLECTION_MM);
  }
  return Math.max(HOROLOGY_FINE_DEFLECTION_MM, bboxDiagMm * HOROLOGY_MACRO_DEFLECTION_RATIO);
}

/**
 * Create a `DocumentSessionOptions.tessellationResolver` callback wrapping
 * `resolveHorologyViewportLinearDeflection` for off-thread `DocumentSession` instances.
 */
export function createHorologyViewportTessellationResolver(): DocumentTessellationResolver {
  return (
    bbox: BoundingBox,
    precisionProfile: PrecisionProfileId,
    base: TessellationOptions,
  ): TessellationOptions | undefined => {
    if (precisionProfile !== 'horology') {
      return undefined;
    }
    const baseLinear = base.linearDeflection ?? HOROLOGY_FINE_DEFLECTION_MM;
    const clampedLinear = resolveHorologyViewportLinearDeflection(
      bbox,
      precisionProfile,
      baseLinear,
    );
    if (clampedLinear === baseLinear) {
      return undefined;
    }
    return {
      ...base,
      linearDeflection: clampedLinear,
    };
  };
}
