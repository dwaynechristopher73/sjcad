/**
 * Laminated multi-layer leather + optional spring-steel/stainless core construction (`OR-06`).
 *
 * Models face leather + liner leather + optional rigid core with per-layer rough-cut
 * allowances, strict core-to-stitch-line clearance enforcement, per-layer grain orientation,
 * and worst-case / RSS total thickness tolerance bands computed via `computeStackThicknessBand`
 * from `../hide-library.js`.
 */

import {
  createClipper2PolygonKernel,
  ensurePolygonWinding,
  signedPolygonArea,
  type Polygon2DKernel,
} from '@sjcad/interchange';
import {
  computeStackThicknessBand,
  getHideMaterialById,
  ozToMm,
  type LaminatedLayerSpec,
  type LaminatedStackThicknessBand,
} from '../hide-library.js';
import type { Point2D } from '../stitch-line.js';
import {
  DEFAULT_LEATHER_LAYER_MAPPING,
  LeatherPatternError,
  type LeatherPattern2D,
} from './pattern-schema.js';

export interface LaminatedLeatherLayerInput {
  readonly id?: string | undefined;
  readonly label: string;
  readonly nominalOz: number;
  readonly isSplit: boolean;
  readonly hideMaterialId?: string | undefined;
  /** Grain orientation in radians (e.g., `0` along backbone or `Math.PI / 2` cross-grain). */
  readonly grainDirectionRad?: number | undefined;
  /** Outward rough-cut trim allowance in mm (`>= 0`, trimmed flush after lamination). */
  readonly roughCutAllowanceMm?: number | undefined;
}

export type LaminatedCoreMaterialKind =
  | 'spring-steel'
  | 'stainless-steel'
  | 'reinforcement-tape'
  | 'salpa-bontex';

export interface LaminatedCoreLayerInput {
  readonly id?: string | undefined;
  readonly label: string;
  readonly material: LaminatedCoreMaterialKind;
  readonly thicknessMm: number;
  readonly toleranceMm?: number | undefined;
  /**
   * Explicit inward inset from the finished net contour edge in mm.
   * When omitted, automatically computed as `stitchEdgeMarginMm + minCoreStitchClearanceMm`.
   */
  readonly insetFromEdgeMm?: number | undefined;
  /** Minimum mandatory clearance inside the stitch line in mm (default `1.5 mm`). */
  readonly minCoreStitchClearanceMm?: number | undefined;
}

export interface LaminatedPatternStackSpec {
  readonly baseId: string;
  readonly baseName: string;
  /** Finished (net) CCW contour of the laminated assembly in canonical mm. */
  readonly netContour: readonly Point2D[];
  /** Optional finished interior CW cut holes (e.g., belt sizing/fastener holes). */
  readonly cutHoles?: readonly (readonly Point2D[])[] | undefined;
  /** Stitch-line inward edge margin in mm (used to enforce safe core needle clearance). */
  readonly stitchEdgeMarginMm?: number | undefined;
  readonly face: LaminatedLeatherLayerInput;
  readonly liner?: LaminatedLeatherLayerInput | undefined;
  readonly core?: LaminatedCoreLayerInput | undefined;
}

export interface LaminatedLayerOutput {
  readonly role: 'face' | 'core' | 'liner';
  readonly label: string;
  readonly pattern: LeatherPattern2D;
  readonly edgeOffsetMm: number;
  readonly hideMaterialName?: string | undefined;
}

export interface LaminatedPatternStackResult {
  readonly layers: readonly LaminatedLayerOutput[];
  readonly thicknessBand: LaminatedStackThicknessBand;
  readonly coreStitchClearanceMm?: number | undefined;
}

function buildLeatherLayerPattern(
  baseId: string,
  role: 'face' | 'liner',
  netCcw: readonly Point2D[],
  cutHoles: readonly (readonly Point2D[])[],
  input: LaminatedLeatherLayerInput,
  kernel: Polygon2DKernel,
): LaminatedLayerOutput {
  const roughAllowance = input.roughCutAllowanceMm ?? 0;
  if (!Number.isFinite(roughAllowance) || roughAllowance < 0) {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      `Layer "${input.label}" roughCutAllowanceMm must be finite and >= 0; received ${String(roughAllowance)}.`,
    );
  }
  const thicknessMm = ozToMm(input.nominalOz);
  const hideProfile =
    input.hideMaterialId !== undefined ? getHideMaterialById(input.hideMaterialId) : undefined;
  if (input.hideMaterialId !== undefined && hideProfile === undefined) {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      `Unknown hideMaterialId "${input.hideMaterialId}" on layer "${input.label}".`,
    );
  }

  let cutContour: readonly Point2D[] = netCcw;
  if (roughAllowance > 0) {
    const expanded = kernel.offset([netCcw], roughAllowance, {
      joinType: 'miter',
      miterLimit: 2.5,
    });
    const largest = expanded.paths.reduce<readonly Point2D[] | undefined>((best, ring) => {
      if (best === undefined || signedPolygonArea(ring) > signedPolygonArea(best)) {
        return ring;
      }
      return best;
    }, undefined);
    if (largest === undefined || largest.length < 3) {
      throw new LeatherPatternError(
        'INVALID_LAMINATE_SPEC',
        `Failed to expand layer "${input.label}" by ${String(roughAllowance)} mm.`,
      );
    }
    cutContour = ensurePolygonWinding(largest, true);
  }

  const pattern: LeatherPattern2D = {
    id: input.id ?? `${baseId}-${role}`,
    name: input.label,
    leatherThicknessMm: thicknessMm,
    netContour: netCcw,
    cutContour,
    cutHoles: cutHoles.map((h) => ensurePolygonWinding(h, false)),
    grainDirectionRad: input.grainDirectionRad ?? 0,
    stitchLines: [],
    skivingZones: [],
    hardwareMarkers: [],
    alignmentNotches: [],
    layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
    metadata: {
      laminateRole: role,
      nominalOz: input.nominalOz,
      isSplit: input.isSplit,
      roughCutAllowanceMm: roughAllowance,
      ...(hideProfile !== undefined ? { hideMaterialId: hideProfile.id } : {}),
    },
  };

  return {
    role,
    label: input.label,
    pattern,
    edgeOffsetMm: roughAllowance,
    ...(hideProfile !== undefined ? { hideMaterialName: hideProfile.name } : {}),
  };
}

/**
 * Build a multi-layer laminated pattern stack (face + optional rigid core + optional liner)
 * with exact per-layer offsets, needle-to-core clearance safety checks, and thickness bands (`OR-06`).
 */
export function buildLaminatedPatternStack(
  spec: LaminatedPatternStackSpec,
  polygonKernel: Polygon2DKernel = createClipper2PolygonKernel(),
): LaminatedPatternStackResult {
  if (spec.netContour.length < 3 || Math.abs(signedPolygonArea(spec.netContour)) <= 1e-9) {
    throw new LeatherPatternError(
      'INVALID_CONTOUR',
      `Laminated stack "${spec.baseId}" requires a valid non-degenerate netContour.`,
    );
  }
  const netCcw = ensurePolygonWinding(spec.netContour, true);
  const cutHoles = spec.cutHoles ?? [];

  if (
    spec.stitchEdgeMarginMm !== undefined &&
    (!Number.isFinite(spec.stitchEdgeMarginMm) || spec.stitchEdgeMarginMm < 0)
  ) {
    throw new LeatherPatternError(
      'INVALID_LAMINATE_SPEC',
      `stitchEdgeMarginMm must be finite and >= 0; received ${String(spec.stitchEdgeMarginMm)}.`,
    );
  }

  const stackSpecs: LaminatedLayerSpec[] = [
    {
      label: spec.face.label,
      nominalOz: spec.face.nominalOz,
      isSplit: spec.face.isSplit,
    },
  ];
  const outputs: LaminatedLayerOutput[] = [
    buildLeatherLayerPattern(spec.baseId, 'face', netCcw, cutHoles, spec.face, polygonKernel),
  ];

  let coreStitchClearanceMm: number | undefined;
  if (spec.core !== undefined) {
    const core = spec.core;
    if (!Number.isFinite(core.thicknessMm) || core.thicknessMm <= 0) {
      throw new LeatherPatternError(
        'INVALID_LAMINATE_SPEC',
        `Core layer "${core.label}" thicknessMm must be positive and finite.`,
      );
    }
    const minClearance = core.minCoreStitchClearanceMm ?? 1.5;
    if (!Number.isFinite(minClearance) || minClearance < 0) {
      throw new LeatherPatternError(
        'INVALID_LAMINATE_SPEC',
        `minCoreStitchClearanceMm must be finite and >= 0; received ${String(minClearance)}.`,
      );
    }

    const stitchMargin = spec.stitchEdgeMarginMm ?? 0;
    const coreInsetMm =
      core.insetFromEdgeMm !== undefined ? core.insetFromEdgeMm : stitchMargin + minClearance;

    if (!Number.isFinite(coreInsetMm) || coreInsetMm < 0) {
      throw new LeatherPatternError(
        'INVALID_LAMINATE_SPEC',
        `Core insetFromEdgeMm must be finite and >= 0; received ${String(coreInsetMm)}.`,
      );
    }

    if (spec.stitchEdgeMarginMm !== undefined) {
      const actualClearance = coreInsetMm - stitchMargin;
      if (actualClearance < minClearance - 1e-9) {
        throw new LeatherPatternError(
          'CORE_STITCH_CLEARANCE_VIOLATION',
          `Core "${core.label}" edge inset (${coreInsetMm.toFixed(2)} mm) violates stitch-line clearance: need >= ${(stitchMargin + minClearance).toFixed(2)} mm (stitch margin ${stitchMargin.toFixed(2)} mm + min clearance ${minClearance.toFixed(2)} mm).`,
        );
      }
      coreStitchClearanceMm = actualClearance;
    }

    const coreOffset = polygonKernel.offset([netCcw], -coreInsetMm, {
      joinType: 'miter',
      miterLimit: 2.5,
    });
    if (coreOffset.paths.length === 0 || coreOffset.collapsedInputCount > 0) {
      throw new LeatherPatternError(
        'CORE_STITCH_CLEARANCE_VIOLATION',
        `Core "${core.label}" collapsed under ${coreInsetMm.toFixed(2)} mm inward inset; strap or panel is too narrow for this core + stitch margin.`,
      );
    }

    const coreOuter = ensurePolygonWinding(
      coreOffset.paths.reduce((best, ring) =>
        signedPolygonArea(ring) > signedPolygonArea(best) ? ring : best,
      ),
      true,
    );

    // Keep core clear of interior holes (e.g. belt buckle/sizing holes punched through leather)
    const coreHoles: (readonly Point2D[])[] = [];
    for (const hole of cutHoles) {
      const holeCcw = ensurePolygonWinding(hole, true);
      const enlarged = polygonKernel.offset([holeCcw], 0.5, { joinType: 'round' });
      for (const hRing of enlarged.paths) {
        const intersect = polygonKernel.booleanOp('intersection', [coreOuter], [hRing], 'non-zero');
        if (intersect.length > 0) {
          coreHoles.push(ensurePolygonWinding(hRing, false));
        }
      }
    }

    stackSpecs.push({
      label: core.label,
      nominalOz: 1, // ignored when nonLeatherCoreThicknessMm is set
      isSplit: true,
      nonLeatherCoreThicknessMm: core.thicknessMm,
      ...(core.toleranceMm !== undefined ? { coreToleranceMm: core.toleranceMm } : {}),
    });

    outputs.push({
      role: 'core',
      label: core.label,
      edgeOffsetMm: -coreInsetMm,
      pattern: {
        id: core.id ?? `${spec.baseId}-core`,
        name: core.label,
        leatherThicknessMm: core.thicknessMm,
        netContour: coreOuter,
        cutContour: coreOuter,
        cutHoles: coreHoles,
        grainDirectionRad: 0,
        stitchLines: [],
        skivingZones: [],
        hardwareMarkers: [],
        alignmentNotches: [],
        layerMapping: DEFAULT_LEATHER_LAYER_MAPPING,
        metadata: {
          laminateRole: 'core',
          coreMaterial: core.material,
          insetFromEdgeMm: coreInsetMm,
          ...(coreStitchClearanceMm !== undefined ? { coreStitchClearanceMm } : {}),
        },
      },
    });
  }

  if (spec.liner !== undefined) {
    stackSpecs.push({
      label: spec.liner.label,
      nominalOz: spec.liner.nominalOz,
      isSplit: spec.liner.isSplit,
    });
    outputs.push(
      buildLeatherLayerPattern(spec.baseId, 'liner', netCcw, cutHoles, spec.liner, polygonKernel),
    );
  }

  const thicknessBand = computeStackThicknessBand(stackSpecs);

  return {
    layers: outputs,
    thicknessBand,
    ...(coreStitchClearanceMm !== undefined ? { coreStitchClearanceMm } : {}),
  };
}
