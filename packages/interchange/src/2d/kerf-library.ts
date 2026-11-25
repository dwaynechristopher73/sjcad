import { createClipper2PolygonKernel } from './clipper2-polygon-kernel.js';
import {
  computeDocumentBounds,
  discretizeContour,
  getCurveApproxToleranceMm,
  normalizeContourWinding,
  polygonToContour2D,
  type Contour2D,
  type Export2DDocument,
  type ExportDiagnostic,
  type KerfCompensationOptions,
  type Layer2D,
  type OperationLayer,
} from './export-2d-ir.js';
import {
  ensurePolygonWinding,
  signedPolygonArea,
  type Polygon2DKernel,
} from './polygon-kernel.js';

/** Provenance tag distinguishing published reference defaults from shop-measured coupon values. */
export type KerfSourceTag = 'reference_default' | 'shop_measured' | 'process_zero';

/** Composite lookup key for shop kerf presets (OR-07, OWNER-INPUTS.md §3.4). */
export interface KerfPresetKey {
  readonly machine: string;
  readonly material: string;
  readonly thicknessMm: number;
  readonly powerSpeedLabel: string;
}

/** Stored kerf preset entry in the shop KerfLibrary. */
export interface KerfPreset extends KerfPresetKey {
  readonly id: string;
  /** Full laser/cutter kerf width in canonical mm (>= 0). */
  readonly kerfWidthMm: number;
  readonly source: KerfSourceTag;
  readonly measuredDateIso?: string | undefined;
  readonly notes?: string | undefined;
}

/**
 * Seeded default kerf presets grounded in REFERENCE-SPECS.md §5 & OWNER-INPUTS.md §3.4.
 * Reference defaults are explicitly flagged `reference_default` until replaced by shop coupon measurements.
 */
export const DEFAULT_KERF_PRESETS: readonly KerfPreset[] = Object.freeze([
  Object.freeze({
    id: 'co2-laser-leather-1.4mm',
    machine: 'CO2 Laser (Trotec Speedy 400 Class)',
    material: 'Veg-Tan / Buffalo Leather',
    thicknessMm: 1.4,
    powerSpeedLabel: '20-30W / 10-30 m/min',
    kerfWidthMm: 0.14,
    source: 'reference_default' as const,
    notes: 'Published CO2 laser baseline on 1.4 mm hide (REFERENCE-SPECS.md §5); replace with shop coupon measurement.',
  }),
  Object.freeze({
    id: 'fiber-laser-steel-1.0mm',
    machine: 'Fiber Laser (Sheet Metal Class)',
    material: 'Thin Steel Sheet',
    thicknessMm: 1.0,
    powerSpeedLabel: 'Standard Thin-Sheet Cut',
    kerfWidthMm: 0.15,
    source: 'reference_default' as const,
    notes: 'Published fiber laser mid-range baseline for 0.5-3.0 mm thin steel (REFERENCE-SPECS.md §5).',
  }),
  Object.freeze({
    id: 'clicker-die-zero-kerf',
    machine: 'Clicker Press (Steel-Rule Die)',
    material: 'Leather (Any Weight)',
    thicknessMm: 0,
    powerSpeedLabel: 'Zero-Kerf Steel Rule Die',
    kerfWidthMm: 0.0,
    source: 'process_zero' as const,
    notes: 'Steel-rule clicker die requires strictly 0.00 mm kerf compensation (OR-02, OR-11).',
  }),
]);

function normalizeKeyPart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function serializePresetKey(key: KerfPresetKey): string {
  return [
    normalizeKeyPart(key.machine),
    normalizeKeyPart(key.material),
    key.thicknessMm.toFixed(4),
    normalizeKeyPart(key.powerSpeedLabel),
  ].join('|');
}

function validatePreset(preset: KerfPreset): void {
  if (preset.id.trim().length === 0) {
    throw new RangeError('KerfPreset id must be a non-empty string.');
  }
  if (preset.machine.trim().length === 0 || preset.material.trim().length === 0) {
    throw new RangeError('KerfPreset machine and material must be non-empty strings.');
  }
  if (!Number.isFinite(preset.thicknessMm) || preset.thicknessMm < 0) {
    throw new RangeError(
      `KerfPreset thicknessMm must be a non-negative finite number, received ${String(preset.thicknessMm)}`,
    );
  }
  if (!Number.isFinite(preset.kerfWidthMm) || preset.kerfWidthMm < 0) {
    throw new RangeError(
      `KerfPreset kerfWidthMm must be a non-negative finite number, received ${String(preset.kerfWidthMm)}`,
    );
  }
}

/**
 * Compute physical kerf width from the standard 50 mm square coupon test (OWNER-INPUTS.md §3.4):
 *   kerf = (holeSizeMm - partSizeMm) / 2
 */
export function computeKerfFromCoupon(holeSizeMm: number, partSizeMm: number): number {
  if (!Number.isFinite(holeSizeMm) || holeSizeMm <= 0) {
    throw new RangeError(`holeSizeMm must be a positive finite number, received ${String(holeSizeMm)}`);
  }
  if (!Number.isFinite(partSizeMm) || partSizeMm <= 0) {
    throw new RangeError(`partSizeMm must be a positive finite number, received ${String(partSizeMm)}`);
  }
  const kerf = (holeSizeMm - partSizeMm) / 2;
  if (kerf < 0) {
    throw new RangeError(
      `Measured holeSizeMm (${String(holeSizeMm)}) cannot be smaller than partSizeMm (${String(partSizeMm)}) for a positive kerf.`,
    );
  }
  return kerf;
}

/**
 * Headless CRUD kerf preset store keyed by `(machine, material, thicknessMm, powerSpeedLabel)`.
 */
export class KerfLibrary {
  readonly #byId = new Map<string, KerfPreset>();

  constructor(initialPresets: readonly KerfPreset[] = DEFAULT_KERF_PRESETS) {
    for (const preset of initialPresets) {
      this.upsert(preset);
    }
  }

  /** Return all stored presets in deterministic id-sorted order. */
  list(): readonly KerfPreset[] {
    return Array.from(this.#byId.values()).sort((a, b) => a.id.localeCompare(b.id));
  }

  /** Retrieve a preset by its unique id. */
  get(id: string): KerfPreset | undefined {
    return this.#byId.get(id);
  }

  /** Look up a preset by exact `(machine, material, thicknessMm, powerSpeedLabel)` key. */
  findByKey(key: KerfPresetKey): KerfPreset | undefined {
    const target = serializePresetKey(key);
    for (const preset of this.#byId.values()) {
      if (serializePresetKey(preset) === target) {
        return preset;
      }
    }
    return undefined;
  }

  /** Insert or update a kerf preset (validating numeric bounds). */
  upsert(preset: KerfPreset): KerfPreset {
    validatePreset(preset);
    const frozen = Object.freeze({ ...preset });
    this.#byId.set(frozen.id, frozen);
    return frozen;
  }

  /** Remove a preset by id; returns true if an entry existed. */
  remove(id: string): boolean {
    return this.#byId.delete(id);
  }

  /** Resolve kerfWidthMm for a given composite key, or undefined if not cataloged. */
  resolveKerfMm(key: KerfPresetKey): number | undefined {
    return this.findByKey(key)?.kerfWidthMm;
  }
}

/** Create a KerfLibrary pre-populated with REFERENCE-SPECS.md §5 default presets. */
export function createDefaultKerfLibrary(): KerfLibrary {
  return new KerfLibrary(DEFAULT_KERF_PRESETS);
}

export interface ApplyKerfResult {
  readonly doc: Export2DDocument;
  readonly diagnostics: readonly ExportDiagnostic[];
}

/**
 * Apply half-kerf offsetting (+kerf/2 outward on outer contours, -kerf/2 inward on holes)
 * to an `Export2DDocument` via `Polygon2DKernel` (ADR 008 §2, X-08).
 *
 * Preserves exact analytic `circle` contours when no collapse occurs and emits typed
 * `KERF_FEATURE_COLLAPSED` diagnostics whenever a hole, narrow slot, or thin feature vanishes.
 */
export function applyKerfCompensation(
  doc: Export2DDocument,
  kerfOptions: KerfCompensationOptions,
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): ApplyKerfResult {
  const kerfWidthMm = kerfOptions.kerfWidthMm;
  if (!Number.isFinite(kerfWidthMm) || kerfWidthMm < 0) {
    throw new RangeError(
      `kerfWidthMm must be a non-negative finite number, received ${String(kerfWidthMm)}`,
    );
  }
  if (kerfWidthMm === 0) {
    return { doc, diagnostics: [] };
  }

  const halfKerf = kerfWidthMm / 2;
  const targetOps = new Set<OperationLayer>(kerfOptions.applyToOperations ?? ['cut']);
  const joinType = kerfOptions.joinMode ?? 'round';
  const miterLimit = kerfOptions.miterLimit ?? 2.0;
  const profileChordTol = getCurveApproxToleranceMm(doc.precisionProfile);
  // Keep kerf discretization tight enough to beat ±1e-4 mm X-08 accuracy on curved profiles.
  const kerfChordTol = Math.min(profileChordTol, 1e-4);

  const diagnostics: ExportDiagnostic[] = [];
  const nextLayers: Layer2D[] = [];

  for (const layer of doc.layers) {
    if (!targetOps.has(layer.operation)) {
      nextLayers.push(layer);
      continue;
    }

    const nextContours: Contour2D[] = [];

    for (const rawContour of layer.contours) {
      if (!rawContour.closed || rawContour.role === 'open' || rawContour.role === 'mark') {
        nextContours.push(rawContour);
        continue;
      }

      const contour = normalizeContourWinding(rawContour, kerfChordTol);
      const isHole = contour.role === 'hole' || (contour.role !== 'outer' && contour.nestingDepth % 2 === 1);

      // Exact analytic circle fast path: r' = r +/- halfKerf
      if (contour.curves.length === 1 && contour.curves[0]!.kind === 'circle') {
        const circle = contour.curves[0]!;
        const newRadius = isHole ? circle.radius - halfKerf : circle.radius + halfKerf;
        if (newRadius <= 1e-6) {
          diagnostics.push({
            severity: 'warning',
            code: 'KERF_FEATURE_COLLAPSED',
            contourId: contour.id,
            message: `Circular ${isHole ? 'hole' : 'contour'} "${contour.id}" (diameter ${String(circle.radius * 2)} mm) collapsed under ${String(kerfWidthMm)} mm kerf.`,
          });
          continue;
        }
        nextContours.push({
          ...contour,
          curves: [{ kind: 'circle', center: circle.center, radius: newRadius }],
        });
        continue;
      }

      // General closed contour offset via Polygon2DKernel
      const ring = discretizeContour(contour, kerfChordTol);
      if (ring.length < 3) {
        diagnostics.push({
          severity: 'warning',
          code: 'DEGENERATE_CURVE_SKIPPED',
          contourId: contour.id,
          message: `Skipped degenerate contour "${contour.id}" with fewer than 3 vertices.`,
        });
        continue;
      }

      const ccwRing = ensurePolygonWinding(ring, true);
      const signedDelta = isHole ? -halfKerf : halfKerf;
      const offsetRes = polygonKernel.offset([ccwRing], signedDelta, {
        joinType,
        endType: 'polygon',
        miterLimit,
        arcToleranceMm: Math.min(kerfChordTol, 1e-4),
      });

      if (offsetRes.paths.length === 0 || offsetRes.collapsedInputCount > 0) {
        diagnostics.push({
          severity: 'warning',
          code: 'KERF_FEATURE_COLLAPSED',
          contourId: contour.id,
          message: `Contour "${contour.id}" collapsed under ${String(kerfWidthMm)} mm kerf compensation.`,
        });
        continue;
      }

      // Detect pinched-off concave slots/notches on outward-offset outer contours:
      // (1) Trapped negative-area pocket rings created by bridging a deep recess, OR
      // (2) Morphological closing area jump: shrink outward offset back by -halfKerf and check
      //     if a concave slot (< kerfWidthMm wide) was permanently filled in.
      if (!isHole) {
        const trappedHoles = offsetRes.paths.filter((p) => signedPolygonArea(p) < 0);
        let notchCollapsed = trappedHoles.length > 0;
        if (!notchCollapsed) {
          const closedBack = polygonKernel.offset(offsetRes.paths, -halfKerf, {
            joinType,
            endType: 'polygon',
            miterLimit,
            arcToleranceMm: Math.min(kerfChordTol, 1e-4),
          });
          const origArea = Math.abs(signedPolygonArea(ccwRing));
          const closedArea = closedBack.paths.reduce((acc, p) => acc + signedPolygonArea(p), 0);
          const filledArea = closedArea - origArea;
          // A clean 90° concave corner round-trip adds at most ~0.215 * halfKerf^2;
          // a collapsed narrow slot/notch fills > kerfWidthMm^2 (= 4 * halfKerf^2).
          if (filledArea > kerfWidthMm * kerfWidthMm) {
            notchCollapsed = true;
          }
        }
        if (notchCollapsed) {
          diagnostics.push({
            severity: 'warning',
            code: 'KERF_FEATURE_COLLAPSED',
            contourId: contour.id,
            message: `Narrow concave feature inside contour "${contour.id}" bridged/collapsed under ${String(kerfWidthMm)} mm kerf compensation.`,
          });
        }
      }

      // Also detect narrow outer strip/tab narrower than kerfWidthMm when user explicitly validates
      // (Note: negative delta on a CCW ring or hole collapse already emitted above.)
      const survivingRings = isHole
        ? offsetRes.paths.map((p) => ensurePolygonWinding(p, false))
        : offsetRes.paths
            .filter((p) => signedPolygonArea(p) > 0)
            .map((p) => ensurePolygonWinding(p, true));

      if (survivingRings.length === 0) {
        diagnostics.push({
          severity: 'warning',
          code: 'KERF_FEATURE_COLLAPSED',
          contourId: contour.id,
          message: `Contour "${contour.id}" produced no surviving loops under ${String(kerfWidthMm)} mm kerf.`,
        });
        continue;
      }

      for (let idx = 0; idx < survivingRings.length; idx += 1) {
        const outId = survivingRings.length === 1 ? contour.id : `${contour.id}#${String(idx)}`;
        nextContours.push(
          polygonToContour2D(
            outId,
            survivingRings[idx]!,
            contour.role,
            contour.nestingDepth,
            contour.parentContourId,
          ),
        );
      }
    }

    nextLayers.push({
      ...layer,
      contours: nextContours,
    });
  }

  const bounds = computeDocumentBounds(nextLayers, profileChordTol);
  return {
    doc: {
      ...doc,
      bounds,
      layers: nextLayers,
    },
    diagnostics,
  };
}
