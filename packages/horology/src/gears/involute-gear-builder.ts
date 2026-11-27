/**
 * 3D B-Rep ISO 53 / DIN 867 Involute Gear Builder (`M6.1` / `H-01`).
 *
 * Wraps existing read-only `packages/horology/src/involute-gear.ts` math without
 * duplicating any involute formulas:
 * - `external_spur`: `N = 25` Chebyshev-roll `interpolated` BSpline flanks via
 *   `createPlanarFaceFromCurveLoops` -> `extrudeShape`, achieving `H-01 <= 1e-5 mm`
 *   on real 3D OCCT solids across `m = 0.05–10 mm`.
 * - `external_helical`: ADR 007 Spike #3 winner — multi-section
 *   `loftWiresShape(wires, { isSolid: true, ruled: false })` with adaptive section count
 *   `K = max(5, ceil(|totalTwistRad| / 0.15) + 3)` and optional bore subtraction.
 * - `internal_ring`: CCW circular outer rim + strictly CW internal involute tooth hole loop
 *   via `createPlanarFaceFromCurveLoops` -> `extrudeShape`.
 */

import {
  PRECISION_PROFILES,
  type BRepKernel,
  type PlanarCurve2DSegment,
  type ShapeId,
  type SketchPlaneFrame,
  type Vec2,
  type Vec3,
} from '@sjcad/kernel';
import {
  computeInvoluteGearGeometry,
  involute,
  sampleInvoluteFlank,
  type InvoluteGearGeometry,
  type InvoluteGearInput,
} from '../involute-gear.js';
import { HorologyMathError } from '../iso-286.js';
import { buildSpokeCutoutHoleLoops } from './watch-gear-builder.js';
import type { WatchWheelSpokeSpec } from './watch-gear-profiles.js';

export type InvoluteGearTopology = 'external_spur' | 'external_helical' | 'internal_ring';

export interface InvoluteGear3DParams extends InvoluteGearInput {
  readonly topology: InvoluteGearTopology;
  readonly faceWidthMm: number;
  /** Bore diameter in mm for external gears (`0` or omitted = solid blank). */
  readonly boreDiameterMm?: number | undefined;
  /** Outer rim diameter in mm (required when `topology === 'internal_ring'`, must exceed internal root diameter). */
  readonly outerRimDiameterMm?: number | undefined;
  /** Optional crossing-out spokes for external gears. */
  readonly spokes?: WatchWheelSpokeSpec | undefined;
  /** Number of Chebyshev-roll flank points per tooth flank (default `25` — verified `<= 7.88e-6 mm` at `m = 10 mm`). */
  readonly flankSampleCount?: number | undefined;
  /** Optional helical loft section count override (default `max(5, ceil(|totalTwistRad| / 0.15) + 3)`). */
  readonly helicalSectionCount?: number | undefined;
  readonly phaseAngleRad?: number | undefined;
  readonly origin?: Vec3 | undefined;
}

export interface InternalInvoluteGearGeometry extends InvoluteGearGeometry {
  readonly outerRimRadiusMm: number;
  readonly outerRimDiameterMm: number;
  /** Inner tooth tip radius `r_tip_internal = r_p - m * (ha* - x)`. */
  readonly internalTipRadiusMm: number;
  /** Outer tooth root radius `r_root_internal = r_p + m * (ha* + c* + x)`. */
  readonly internalRootRadiusMm: number;
  /** Half-space angular width at base circle `psi_space_b` (rad). */
  readonly internalBaseHalfSpaceAngleRad: number;
}

export interface InvoluteGearBuildResult {
  readonly shapeId: ShapeId;
  readonly geometry: InvoluteGearGeometry;
  readonly topology: InvoluteGearTopology;
  readonly faceWidthMm: number;
  readonly helicalTwistRad: number;
  readonly helicalSectionCount: number;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}

const DEFAULT_FLANK_SAMPLE_COUNT = 25;
const MIN_TIP_CHORD_MM = PRECISION_PROFILES.horology.minFeatureSizeMm; // 1e-3 mm

function rotate2D(pt: Vec2, angleRad: number): Vec2 {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return [pt[0] * c - pt[1] * s, pt[0] * s + pt[1] * c];
}

function polar2D(r: number, thetaRad: number): Vec2 {
  return [r * Math.cos(thetaRad), r * Math.sin(thetaRad)];
}

/**
 * Compute exact ISO 53 internal ring gear geometry reusing `computeInvoluteGearGeometry()`
 * for shared transverse pitch/base circle parameters while applying internal addendum/dedendum
 * semantics (`r_tip_internal = r_p - m*(ha* - x)`, `r_root_internal = r_p + m*(ha* + c* + x)`).
 */
export function computeInternalInvoluteGearGeometry(
  input: InvoluteGearInput & { readonly outerRimDiameterMm: number },
): InternalInvoluteGearGeometry {
  const base = computeInvoluteGearGeometry(input);
  const { outerRimDiameterMm } = input;
  if (!Number.isFinite(outerRimDiameterMm) || outerRimDiameterMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Internal ring outerRimDiameterMm (${String(outerRimDiameterMm)}) must be finite and > 0.`,
    );
  }

  const m = base.moduleMm;
  const rp = base.pitchRadiusMm;
  const rb = base.baseRadiusMm;
  const x = base.profileShift;
  const ha = base.addendumCoeff;
  const c = base.clearanceCoeff;

  const internalTipRadiusMm = rp - m * (ha - x);
  const internalRootRadiusMm = rp + m * (ha + c + x);
  const outerRimRadiusMm = 0.5 * outerRimDiameterMm;

  if (internalTipRadiusMm <= 0 || internalRootRadiusMm <= internalTipRadiusMm) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Degenerate internal ring radii (tip=${internalTipRadiusMm.toFixed(6)} mm, root=${internalRootRadiusMm.toFixed(6)} mm).`,
    );
  }
  if (internalRootRadiusMm <= rb) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Internal ring rootRadiusMm (${internalRootRadiusMm.toFixed(6)} mm) must exceed baseRadiusMm (${rb.toFixed(6)} mm).`,
    );
  }
  if (outerRimDiameterMm <= 2 * internalRootRadiusMm) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Internal ring outerRimDiameterMm (${outerRimDiameterMm} mm) must exceed internal rootDiameterMm (${(2 * internalRootRadiusMm).toFixed(6)} mm).`,
    );
  }

  // Space width at pitch circle matches mating external tooth thickness + backlash.
  const spaceWidthAtPitchMm =
    base.transverseModuleMm * (Math.PI / 2 + 2 * x * Math.tan(base.pressureAngleRad)) +
    base.backlashMm;
  const internalBaseHalfSpaceAngleRad =
    spaceWidthAtPitchMm / (2 * rp) + involute(base.transversePressureAngleRad);

  const rStart = Math.max(rb, internalTipRadiusMm);
  const alphaStart = Math.acos(Math.min(1, rb / rStart));
  const halfSpaceAtStart = internalBaseHalfSpaceAngleRad - involute(alphaStart);
  const halfPitchAngle = Math.PI / base.teeth;
  if (halfSpaceAtStart >= halfPitchAngle - 1e-9) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Internal ring teeth self-intersect at inner tip (z=${base.teeth}, m=${m}).`,
    );
  }

  const alphaRoot = Math.acos(Math.min(1, rb / internalRootRadiusMm));
  const halfSpaceAtRoot = internalBaseHalfSpaceAngleRad - involute(alphaRoot);
  if (halfSpaceAtRoot <= 1e-9) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Internal ring root space collapses (z=${base.teeth}, m=${m}, x=${x}).`,
    );
  }

  return {
    ...base,
    tipRadiusMm: internalTipRadiusMm,
    tipDiameterMm: 2 * internalTipRadiusMm,
    rootRadiusMm: internalRootRadiusMm,
    rootDiameterMm: 2 * internalRootRadiusMm,
    outerRimRadiusMm,
    outerRimDiameterMm,
    internalTipRadiusMm,
    internalRootRadiusMm,
    internalBaseHalfSpaceAngleRad,
  };
}

/**
 * Build a CCW closed 2D `PlanarCurve2DSegment[]` contour for an external ISO 53 involute gear
 * using `sampleInvoluteFlank(..., { spacing: 'chebyshev-roll' })` (`N = 25` default) and
 * bit-identical shared vertices across consecutive teeth.
 */
export function buildExternalInvoluteGearLoop2D(
  geometry: InvoluteGearGeometry,
  phaseAngleRad = 0,
  flankSampleCount = DEFAULT_FLANK_SAMPLE_COUNT,
): readonly PlanarCurve2DSegment[] {
  if (!Number.isInteger(flankSampleCount) || flankSampleCount < 4) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `flankSampleCount (${String(flankSampleCount)}) must be an integer >= 4.`,
    );
  }
  if (geometry.topLandThicknessMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `External involute gear has pointed or self-intersecting tip (topLand=${geometry.topLandThicknessMm.toFixed(6)} mm <= 0).`,
    );
  }

  const lowerSamples = sampleInvoluteFlank(geometry, flankSampleCount, {
    side: 'lower',
    spacing: 'chebyshev-roll',
  });
  const upperSamples = sampleInvoluteFlank(geometry, flankSampleCount, {
    side: 'upper',
    spacing: 'chebyshev-roll',
  });

  const lowerPts0: Vec2[] = lowerSamples.map((s) => [s.point[0], s.point[1]]);
  // Upper flank descends tip -> root in CCW traversal.
  const upperPts0: Vec2[] = [];
  for (let i = upperSamples.length - 1; i >= 0; i--) {
    const p = upperSamples[i]!.point;
    upperPts0.push([p[0], p[1]]);
  }

  const rb = geometry.baseRadiusMm;
  const rf = geometry.rootRadiusMm;
  const ra = geometry.tipRadiusMm;
  const hasRootStem = rf < rb - 1e-9;

  const lowerStart0 = lowerPts0[0]!;
  const upperEnd0 = upperPts0[upperPts0.length - 1]!;
  const lowerStartAngle0 = Math.atan2(lowerStart0[1], lowerStart0[0]);
  const upperEndAngle0 = Math.atan2(upperEnd0[1], upperEnd0[0]);

  const rootLower0: Vec2 = hasRootStem ? polar2D(rf, lowerStartAngle0) : lowerStart0;
  const rootUpper0: Vec2 = hasRootStem ? polar2D(rf, upperEndAngle0) : upperEnd0;
  const rootArcRadius = hasRootStem ? rf : Math.max(rb, rf);

  const lowerTip0 = lowerPts0[lowerPts0.length - 1]!;
  const upperTip0 = upperPts0[0]!;
  const tipChord = Math.hypot(upperTip0[0] - lowerTip0[0], upperTip0[1] - lowerTip0[1]);
  const collapseTip = tipChord < MIN_TIP_CHORD_MM;
  const tipApex0: Vec2 = [ra, 0];

  const pitchStep = (2 * Math.PI) / geometry.teeth;
  const segments: PlanarCurve2DSegment[] = [];

  for (let k = 0; k < geometry.teeth; k++) {
    const thetaK = phaseAngleRad + k * pitchStep;
    const thetaNext = phaseAngleRad + ((k + 1) % geometry.teeth) * pitchStep;

    // Shared-vertex rule: tooth k start vertex and tooth (k-1) root-arc end vertex share exact formula.
    const toothStartK = rotate2D(rootLower0, thetaK);
    const toothEndK = rotate2D(rootUpper0, thetaK);
    const nextToothStart = rotate2D(rootLower0, thetaNext);

    const lowerPtsK: Vec2[] = lowerPts0.map((p, idx) => {
      if (idx === 0 && !hasRootStem) {
        return toothStartK;
      }
      if (idx === lowerPts0.length - 1 && collapseTip) {
        return rotate2D(tipApex0, thetaK);
      }
      return rotate2D(p, thetaK);
    });
    const lowerTipK = lowerPtsK[lowerPtsK.length - 1]!;

    const upperPtsK: Vec2[] = upperPts0.map((p, idx) => {
      if (idx === 0 && collapseTip) {
        return lowerTipK;
      }
      if (idx === upperPts0.length - 1 && !hasRootStem) {
        return toothEndK;
      }
      return rotate2D(p, thetaK);
    });

    if (hasRootStem) {
      segments.push({ kind: 'line', start: toothStartK, end: lowerPtsK[0]! });
    }
    segments.push({ kind: 'interpolated', points: lowerPtsK });

    if (!collapseTip) {
      segments.push({
        kind: 'arc',
        start: lowerTipK,
        mid: rotate2D(tipApex0, thetaK),
        end: upperPtsK[0]!,
      });
    }

    segments.push({ kind: 'interpolated', points: upperPtsK });
    if (hasRootStem) {
      segments.push({ kind: 'line', start: upperPtsK[upperPtsK.length - 1]!, end: toothEndK });
    }

    segments.push({
      kind: 'arc',
      start: toothEndK,
      mid: polar2D(rootArcRadius, thetaK + 0.5 * pitchStep),
      end: nextToothStart,
    });
  }

  return segments;
}

/**
 * Build a strictly CW closed 2D `PlanarCurve2DSegment[]` hole contour for an internal ISO 53
 * ring gear (`holeLoops = [internalLoopCW]`) inside a CCW circular outer rim.
 */
export function buildInternalInvoluteGearLoop2D(
  geometry: InternalInvoluteGearGeometry,
  phaseAngleRad = 0,
  flankSampleCount = DEFAULT_FLANK_SAMPLE_COUNT,
): readonly PlanarCurve2DSegment[] {
  if (!Number.isInteger(flankSampleCount) || flankSampleCount < 4) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `flankSampleCount (${String(flankSampleCount)}) must be an integer >= 4.`,
    );
  }

  const rb = geometry.baseRadiusMm;
  const rTip = geometry.internalTipRadiusMm;
  const rRoot = geometry.internalRootRadiusMm;
  const rStart = Math.max(rb, rTip);
  const hasTipStem = rTip < rb - 1e-9;

  const tStart = Math.sqrt(Math.max(0, (rStart / rb) ** 2 - 1));
  const tEnd = Math.sqrt(Math.max(0, (rRoot / rb) ** 2 - 1));
  const psiSpaceB = geometry.internalBaseHalfSpaceAngleRad;

  // Canonical tooth-space 0 centered on +X, traversed in strictly CW (decreasing angle) order:
  // upper space flank (+angle, rStart -> rRoot) -> root space arc (+angle -> -angle) -> lower space flank (-angle, rRoot -> rStart)
  const upperFlank0: Vec2[] = [];
  for (let i = 0; i < flankSampleCount; i++) {
    const u = 0.5 * (1 - Math.cos((Math.PI * i) / (flankSampleCount - 1)));
    const t = tStart + u * (tEnd - tStart);
    const r = rb * Math.sqrt(1 + t * t);
    const alpha = Math.acos(Math.min(1, rb / r));
    const theta = psiSpaceB - involute(alpha);
    upperFlank0.push(polar2D(r, theta));
  }

  const lowerFlank0: Vec2[] = [];
  for (let i = flankSampleCount - 1; i >= 0; i--) {
    const p = upperFlank0[i]!;
    lowerFlank0.push([p[0], -p[1]]);
  }

  const upperStartAngle0 = Math.atan2(upperFlank0[0]![1], upperFlank0[0]![0]);
  const lowerEndAngle0 = -upperStartAngle0;
  const tipStart0: Vec2 = hasTipStem ? polar2D(rTip, upperStartAngle0) : upperFlank0[0]!;
  const tipEnd0: Vec2 = hasTipStem ? polar2D(rTip, lowerEndAngle0) : lowerFlank0[lowerFlank0.length - 1]!;
  const rootMid0: Vec2 = [rRoot, 0];

  const pitchStep = (2 * Math.PI) / geometry.teeth;
  const segments: PlanarCurve2DSegment[] = [];

  for (let k = 0; k < geometry.teeth; k++) {
    // Walk spaces strictly CW (-k * pitchStep) so the internal void stays to the right (CW hole loop).
    const thetaK = phaseAngleRad - k * pitchStep;
    const thetaNext = phaseAngleRad - ((k + 1) % geometry.teeth) * pitchStep;

    const spaceStartK = rotate2D(tipStart0, thetaK);
    const spaceEndK = rotate2D(tipEnd0, thetaK);
    const nextSpaceStart = rotate2D(tipStart0, thetaNext);

    const upperK: Vec2[] = upperFlank0.map((p, idx) =>
      idx === 0 && !hasTipStem ? spaceStartK : rotate2D(p, thetaK),
    );
    const lowerK: Vec2[] = lowerFlank0.map((p, idx) =>
      idx === lowerFlank0.length - 1 && !hasTipStem ? spaceEndK : rotate2D(p, thetaK),
    );

    if (hasTipStem) {
      segments.push({ kind: 'line', start: spaceStartK, end: upperK[0]! });
    }
    segments.push({ kind: 'interpolated', points: upperK });

    // Root space arc (CW from upper root to lower root)
    segments.push({
      kind: 'arc',
      start: upperK[upperK.length - 1]!,
      mid: rotate2D(rootMid0, thetaK),
      end: lowerK[0]!,
    });

    segments.push({ kind: 'interpolated', points: lowerK });
    if (hasTipStem) {
      segments.push({ kind: 'line', start: lowerK[lowerK.length - 1]!, end: spaceEndK });
    }

    // Inner tooth-tip arc (CW from space k lower tip to space (k + 1) % z upper tip)
    segments.push({
      kind: 'arc',
      start: spaceEndK,
      mid: polar2D(rTip, thetaK - 0.5 * pitchStep),
      end: nextSpaceStart,
    });
  }

  return segments;
}

/**
 * Build a valid 3D B-Rep ISO 53 involute gear solid (`external_spur`, multi-section `loft`
 * `external_helical`, or `internal_ring`) with `P-13 = 0` internal leak safety.
 */
export function buildInvoluteGear3D(
  kernel: BRepKernel,
  params: InvoluteGear3DParams,
): InvoluteGearBuildResult {
  if (!Number.isFinite(params.faceWidthMm) || params.faceWidthMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Gear faceWidthMm (${String(params.faceWidthMm)}) must be finite and > 0 mm.`,
    );
  }
  const flankSampleCount = params.flankSampleCount ?? DEFAULT_FLANK_SAMPLE_COUNT;
  if (!Number.isInteger(flankSampleCount) || flankSampleCount < 4) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `flankSampleCount (${String(flankSampleCount)}) must be an integer >= 4.`,
    );
  }
  const phaseAngleRad = params.phaseAngleRad ?? 0;
  if (!Number.isFinite(phaseAngleRad)) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `phaseAngleRad (${String(phaseAngleRad)}) must be finite.`,
    );
  }

  const origin: Vec3 = params.origin ?? [0, 0, 0];
  const makePlaneAtZ = (zOffset: number): SketchPlaneFrame => ({
    origin: [origin[0], origin[1], origin[2] + zOffset],
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  });

  if (params.topology === 'internal_ring') {
    if (params.outerRimDiameterMm === undefined) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        'outerRimDiameterMm is required when topology === "internal_ring".',
      );
    }
    const internalGeom = computeInternalInvoluteGearGeometry({
      ...params,
      outerRimDiameterMm: params.outerRimDiameterMm,
    });
    const wireHealToleranceMm = Math.min(1e-5, Math.max(1e-7, internalGeom.moduleMm * 2e-4));
    const outerCircle: readonly PlanarCurve2DSegment[] = [
      { kind: 'circle', center: [0, 0], radius: internalGeom.outerRimRadiusMm, ccw: true },
    ];
    const innerTeethCW = buildInternalInvoluteGearLoop2D(
      internalGeom,
      phaseAngleRad,
      flankSampleCount,
    );

    let faceId: ShapeId | null = null;
    let solidId: ShapeId | null = null;
    try {
      faceId = kernel.createPlanarFaceFromCurveLoops(
        makePlaneAtZ(0),
        outerCircle,
        [innerTeethCW],
        wireHealToleranceMm,
      );
      solidId = kernel.extrudeShape(faceId, [0, 0, params.faceWidthMm]);
      kernel.releaseShape(faceId);
      faceId = null;

      const isValid = kernel.isValidShape(solidId);
      const volumeMm3 = kernel.getVolume(solidId);
      const tol = kernel.getShapeMaxTolerances(solidId);
      const outId = solidId;
      solidId = null;
      return {
        shapeId: outId,
        geometry: internalGeom,
        topology: 'internal_ring',
        faceWidthMm: params.faceWidthMm,
        helicalTwistRad: 0,
        helicalSectionCount: 1,
        volumeMm3,
        isValid,
        maxToleranceMm: tol.maxToleranceMm,
      };
    } finally {
      if (faceId !== null) {
        kernel.releaseShape(faceId);
      }
      if (solidId !== null) {
        kernel.releaseShape(solidId);
      }
    }
  }

  // External spur or helical gear
  const geometry = computeInvoluteGearGeometry(params);
  const boreDiameterMm = params.boreDiameterMm;
  if (boreDiameterMm !== undefined && boreDiameterMm !== 0) {
    if (!Number.isFinite(boreDiameterMm) || boreDiameterMm < 0) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `boreDiameterMm (${String(boreDiameterMm)}) must be finite and >= 0.`,
      );
    }
    if (boreDiameterMm >= 2 * geometry.rootRadiusMm - MIN_TIP_CHORD_MM) {
      throw new HorologyMathError(
        'INVALID_GEAR_PARAMS',
        `boreDiameterMm (${boreDiameterMm} mm) must be strictly smaller than rootDiameterMm (${geometry.rootDiameterMm.toFixed(6)} mm).`,
      );
    }
  }

  const effectiveBoreMm = boreDiameterMm !== undefined && boreDiameterMm > 0 ? boreDiameterMm : undefined;
  const wireHealToleranceMm = Math.min(1e-5, Math.max(1e-7, geometry.moduleMm * 2e-4));

  if (params.topology === 'external_spur') {
    const outerLoop = buildExternalInvoluteGearLoop2D(geometry, phaseAngleRad, flankSampleCount);
    const holeLoops: (readonly PlanarCurve2DSegment[])[] = [];
    if (effectiveBoreMm !== undefined) {
      holeLoops.push([
        { kind: 'circle', center: [0, 0], radius: 0.5 * effectiveBoreMm, ccw: false },
      ]);
    }
    if (params.spokes !== undefined) {
      holeLoops.push(
        ...buildSpokeCutoutHoleLoops(
          geometry.rootRadiusMm,
          params.spokes,
          effectiveBoreMm,
          phaseAngleRad,
        ),
      );
    }

    let faceId: ShapeId | null = null;
    let solidId: ShapeId | null = null;
    try {
      faceId = kernel.createPlanarFaceFromCurveLoops(
        makePlaneAtZ(0),
        outerLoop,
        holeLoops,
        wireHealToleranceMm,
      );
      solidId = kernel.extrudeShape(faceId, [0, 0, params.faceWidthMm]);
      kernel.releaseShape(faceId);
      faceId = null;

      const isValid = kernel.isValidShape(solidId);
      const volumeMm3 = kernel.getVolume(solidId);
      const tol = kernel.getShapeMaxTolerances(solidId);
      const outId = solidId;
      solidId = null;
      return {
        shapeId: outId,
        geometry,
        topology: 'external_spur',
        faceWidthMm: params.faceWidthMm,
        helicalTwistRad: 0,
        helicalSectionCount: 1,
        volumeMm3,
        isValid,
        maxToleranceMm: tol.maxToleranceMm,
      };
    } finally {
      if (faceId !== null) {
        kernel.releaseShape(faceId);
      }
      if (solidId !== null) {
        kernel.releaseShape(solidId);
      }
    }
  }

  // External helical gear via ADR 007 Spike #3 winner: multi-section loftWiresShape
  const totalTwistRad =
    (params.faceWidthMm * Math.tan(geometry.helixAngleRad)) / geometry.pitchRadiusMm;
  const sectionCount =
    params.helicalSectionCount ?? Math.max(5, Math.ceil(Math.abs(totalTwistRad) / 0.15) + 3);
  if (!Number.isInteger(sectionCount) || sectionCount < 2) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `helicalSectionCount (${String(sectionCount)}) must be an integer >= 2.`,
    );
  }

  // Validate spoke specs upfront before allocating any OCCT handles.
  const spokeHoleLoops =
    params.spokes !== undefined
      ? buildSpokeCutoutHoleLoops(geometry.rootRadiusMm, params.spokes, effectiveBoreMm, phaseAngleRad)
      : [];

  const wireIds: ShapeId[] = [];
  const cutToolIds: ShapeId[] = [];
  let loftSolidId: ShapeId | null = null;
  let finalSolidId: ShapeId | null = null;

  try {
    for (let s = 0; s < sectionCount; s++) {
      const frac = s / (sectionCount - 1);
      const zOffset = frac * params.faceWidthMm;
      const sectionPhase = phaseAngleRad + frac * totalTwistRad;
      const loop = buildExternalInvoluteGearLoop2D(geometry, sectionPhase, flankSampleCount);
      const wireId = kernel.createClosedWireFromCurves2D(
        makePlaneAtZ(zOffset),
        loop,
        wireHealToleranceMm,
      );
      wireIds.push(wireId);
    }

    loftSolidId = kernel.loftWiresShape(wireIds, { isSolid: true, ruled: false });
    for (const wireId of wireIds) {
      kernel.releaseShape(wireId);
    }
    wireIds.length = 0;

    const cutMargin = Math.max(0.05, 0.25 * params.faceWidthMm);
    if (effectiveBoreMm !== undefined) {
      cutToolIds.push(
        kernel.createCylinder({
          radius: 0.5 * effectiveBoreMm,
          height: params.faceWidthMm + 2 * cutMargin,
          origin: [origin[0], origin[1], origin[2] - cutMargin],
        }),
      );
    }
    if (spokeHoleLoops.length > 0) {
      for (const holeLoop of spokeHoleLoops) {
        // Reverse CW hole loop to CCW outer loop for solid cutout prism.
        const ccwCutLoop = reverseLoopSegments(holeLoop);
        let cutFace: ShapeId | null = null;
        try {
          cutFace = kernel.createPlanarFaceFromCurveLoops(
            makePlaneAtZ(-cutMargin),
            ccwCutLoop,
            [],
            wireHealToleranceMm,
          );
          cutToolIds.push(kernel.extrudeShape(cutFace, [0, 0, params.faceWidthMm + 2 * cutMargin]));
        } finally {
          if (cutFace !== null) {
            kernel.releaseShape(cutFace);
          }
        }
      }
    }

    if (cutToolIds.length > 0) {
      finalSolidId = kernel.booleanCut(loftSolidId, cutToolIds, 0);
      kernel.releaseShape(loftSolidId);
      loftSolidId = null;
      for (const toolId of cutToolIds) {
        kernel.releaseShape(toolId);
      }
      cutToolIds.length = 0;
    } else {
      finalSolidId = loftSolidId;
      loftSolidId = null;
    }

    const isValid = kernel.isValidShape(finalSolidId);
    const volumeMm3 = kernel.getVolume(finalSolidId);
    const tol = kernel.getShapeMaxTolerances(finalSolidId);
    const outId = finalSolidId;
    finalSolidId = null;

    return {
      shapeId: outId,
      geometry,
      topology: 'external_helical',
      faceWidthMm: params.faceWidthMm,
      helicalTwistRad: totalTwistRad,
      helicalSectionCount: sectionCount,
      volumeMm3,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
    };
  } finally {
    for (const wireId of wireIds) {
      kernel.releaseShape(wireId);
    }
    for (const toolId of cutToolIds) {
      kernel.releaseShape(toolId);
    }
    if (loftSolidId !== null) {
      kernel.releaseShape(loftSolidId);
    }
    if (finalSolidId !== null) {
      kernel.releaseShape(finalSolidId);
    }
  }
}

function reverseLoopSegments(
  segments: readonly PlanarCurve2DSegment[],
): readonly PlanarCurve2DSegment[] {
  const reversed: PlanarCurve2DSegment[] = [];
  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i]!;
    switch (seg.kind) {
      case 'line':
        reversed.push({ kind: 'line', start: seg.end, end: seg.start });
        break;
      case 'arc':
        reversed.push({ kind: 'arc', start: seg.end, mid: seg.mid, end: seg.start });
        break;
      case 'circle':
        reversed.push({ kind: 'circle', center: seg.center, radius: seg.radius, ccw: !seg.ccw });
        break;
      case 'interpolated':
        reversed.push({
          kind: 'interpolated',
          points: [...seg.points].reverse(),
          periodic: seg.periodic,
        });
        break;
    }
  }
  return reversed;
}
