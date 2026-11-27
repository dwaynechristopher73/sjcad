/**
 * Horological Movement Blank Generators (`M6.1`).
 *
 * Pure-`BRepKernel` parametric builders (zero imports from Track B's `jewels/**`):
 * - `buildMainspringBarrel`: hollow drum + floor + arbor bore + optional integral gear teeth
 * - `buildWatchArbor`: coaxial stacked pivots, shoulders, wheel seats, pinion body, square along `+Z`
 * - `buildWatchPlateOrBridge`: mainplate / bridge / cock from CCW `outerLoop` + jewel bores/sinks
 *   + steady-pin holes + counterbored screw holes (`P-13 = 0`).
 */

import type {
  BRepKernel,
  PlanarCurve2DSegment,
  ShapeId,
  SketchPlaneFrame,
  Vec3,
} from '@sjcad/kernel';
import { HorologyMathError } from '../iso-286.js';
import { buildInvoluteGear3D, type InvoluteGear3DParams } from '../gears/involute-gear-builder.js';
import { buildWatchGear3D } from '../gears/watch-gear-builder.js';
import type { WatchGear3DParams } from '../gears/watch-gear-profiles.js';

export interface MainspringBarrelParams {
  readonly outerDiameterMm: number;
  readonly wallThicknessMm: number;
  readonly internalHeightMm: number;
  readonly floorThicknessMm: number;
  readonly arborBoreDiameterMm: number;
  /** Optional integral barrel drum teeth (watch epicycloidal/ogival or involute). */
  readonly gearTeeth?:
    | { readonly kind: 'watch'; readonly params: Omit<WatchGear3DParams, 'boreDiameterMm' | 'spokes' | 'origin'> }
    | { readonly kind: 'involute'; readonly params: Omit<InvoluteGear3DParams, 'boreDiameterMm' | 'spokes' | 'origin'> }
    | undefined;
  readonly origin?: Vec3 | undefined;
}

export interface MainspringBarrelBuildResult {
  readonly shapeId: ShapeId;
  readonly outerDiameterMm: number;
  readonly internalDiameterMm: number;
  readonly totalHeightMm: number;
  readonly arborBoreDiameterMm: number;
  readonly hasIntegralGearTeeth: boolean;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}

export interface ArborStepSpec {
  readonly id: string;
  readonly diameterMm: number;
  readonly lengthMm: number;
  readonly role: 'pivot' | 'shoulder' | 'wheel_seat' | 'pinion_body' | 'square';
}

export interface WatchArborParams {
  /** Ordered coaxial steps stacked along `+Z` from `origin`. */
  readonly steps: readonly ArborStepSpec[];
  readonly origin?: Vec3 | undefined;
}

export interface WatchArborBuildResult {
  readonly shapeId: ShapeId;
  readonly totalLengthMm: number;
  readonly maxDiameterMm: number;
  readonly stepCount: number;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}

export interface WatchPlateJewelHoleSpec {
  readonly id: string;
  readonly centerXY: readonly [number, number];
  /** Reamed pocket diameter in mm (derived via `computeFrictionJewelPressFit` or explicit). */
  readonly boreDiameterMm: number;
  /** Optional counterbore / sink diameter & depth from top face. */
  readonly sinkDiameterMm?: number | undefined;
  readonly sinkDepthMm?: number | undefined;
}

/**
 * Structural screw-hole specification for mainplates and bridges (zero cross-track import
 * of Track B's `micro-fasteners.ts` — preserves Wave 6 `∩ = ∅` disjointness).
 */
export interface WatchPlateScrewHoleSpec {
  readonly id: string;
  readonly centerXY: readonly [number, number];
  /** Through-bore or tap-drill diameter in mm. */
  readonly boreDiameterMm: number;
  readonly role: 'clearance' | 'tapped';
  /** Optional counterbore diameter and depth from top face in mm. */
  readonly counterboreDiameterMm?: number | undefined;
  readonly counterboreDepthMm?: number | undefined;
  /** Optional nominal fastener label (e.g. `'S1.0'`) for setup-sheet metadata only. */
  readonly fastenerLabel?: string | undefined;
}

export interface WatchPlateSteadyPinHoleSpec {
  readonly id: string;
  readonly centerXY: readonly [number, number];
  readonly diameterMm: number;
  readonly depthMm: number;
}

export interface WatchPlateBridgeParams {
  readonly kind: 'mainplate' | 'bridge' | 'cock';
  readonly thicknessMm: number;
  /** Closed CCW outer boundary loop in local XY plane. */
  readonly outerLoop: readonly PlanarCurve2DSegment[];
  readonly jewelHoles: readonly WatchPlateJewelHoleSpec[];
  readonly steadyPins?: readonly WatchPlateSteadyPinHoleSpec[] | undefined;
  readonly screwHoles?: readonly WatchPlateScrewHoleSpec[] | undefined;
  readonly origin?: Vec3 | undefined;
}

export interface WatchPlateBridgeBuildResult {
  readonly shapeId: ShapeId;
  readonly kind: 'mainplate' | 'bridge' | 'cock';
  readonly thicknessMm: number;
  readonly jewelHoleCount: number;
  readonly steadyPinCount: number;
  readonly screwHoleCount: number;
  readonly volumeMm3: number;
  readonly isValid: boolean;
  readonly maxToleranceMm: number;
}

function assertPositive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Movement part parameter "${name}" (${String(value)}) must be finite and > 0.`,
    );
  }
}

/**
 * Build a parametric mainspring barrel drum with floor, arbor bore, and optional
 * integral gear teeth (`P-13 = 0` internal leak guarantee).
 */
export function buildMainspringBarrel(
  kernel: BRepKernel,
  params: MainspringBarrelParams,
): MainspringBarrelBuildResult {
  assertPositive('outerDiameterMm', params.outerDiameterMm);
  assertPositive('wallThicknessMm', params.wallThicknessMm);
  assertPositive('internalHeightMm', params.internalHeightMm);
  assertPositive('floorThicknessMm', params.floorThicknessMm);
  assertPositive('arborBoreDiameterMm', params.arborBoreDiameterMm);

  const internalDiameterMm = params.outerDiameterMm - 2 * params.wallThicknessMm;
  if (internalDiameterMm <= 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Mainspring barrel wallThicknessMm (${params.wallThicknessMm} mm) leaves no internal cavity for outerDiameterMm (${params.outerDiameterMm} mm).`,
    );
  }
  if (params.arborBoreDiameterMm >= internalDiameterMm) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      `Mainspring barrel arborBoreDiameterMm (${params.arborBoreDiameterMm} mm) must be strictly smaller than internalDiameterMm (${internalDiameterMm.toFixed(6)} mm).`,
    );
  }

  const origin: Vec3 = params.origin ?? [0, 0, 0];
  const totalHeightMm = params.floorThicknessMm + params.internalHeightMm;
  const cutMargin = Math.max(0.05, 0.2 * totalHeightMm);

  let drumId: ShapeId | null = null;
  let gearId: ShapeId | null = null;
  let baseBodyId: ShapeId | null = null;
  let cavityToolId: ShapeId | null = null;
  let boreToolId: ShapeId | null = null;
  let finalId: ShapeId | null = null;

  try {
    drumId = kernel.createCylinder({
      radius: 0.5 * params.outerDiameterMm,
      height: totalHeightMm,
      origin,
    });

    if (params.gearTeeth !== undefined) {
      if (params.gearTeeth.kind === 'watch') {
        const gearRes = buildWatchGear3D(kernel, {
          ...params.gearTeeth.params,
          origin,
        });
        gearId = gearRes.shapeId;
        if (2 * gearRes.rootRadiusMm <= internalDiameterMm + 1e-3) {
          throw new HorologyMathError(
            'INVALID_GEAR_PARAMS',
            `Integral barrel gear rootDiameterMm (${(2 * gearRes.rootRadiusMm).toFixed(6)} mm) must exceed barrel internalDiameterMm (${internalDiameterMm.toFixed(6)} mm).`,
          );
        }
      } else {
        const gearRes = buildInvoluteGear3D(kernel, {
          ...params.gearTeeth.params,
          origin,
        });
        gearId = gearRes.shapeId;
        if (gearRes.geometry.rootDiameterMm <= internalDiameterMm + 1e-3) {
          throw new HorologyMathError(
            'INVALID_GEAR_PARAMS',
            `Integral barrel gear rootDiameterMm (${gearRes.geometry.rootDiameterMm.toFixed(6)} mm) must exceed barrel internalDiameterMm (${internalDiameterMm.toFixed(6)} mm).`,
          );
        }
      }

      baseBodyId = kernel.booleanFuse(drumId, [gearId], 0);
      kernel.releaseShape(drumId);
      drumId = null;
      kernel.releaseShape(gearId);
      gearId = null;
    } else {
      baseBodyId = drumId;
      drumId = null;
    }

    cavityToolId = kernel.createCylinder({
      radius: 0.5 * internalDiameterMm,
      height: params.internalHeightMm + cutMargin,
      origin: [origin[0], origin[1], origin[2] + params.floorThicknessMm],
    });
    boreToolId = kernel.createCylinder({
      radius: 0.5 * params.arborBoreDiameterMm,
      height: totalHeightMm + 2 * cutMargin,
      origin: [origin[0], origin[1], origin[2] - cutMargin],
    });

    finalId = kernel.booleanCut(baseBodyId, [cavityToolId, boreToolId], 0);
    kernel.releaseShape(baseBodyId);
    baseBodyId = null;
    kernel.releaseShape(cavityToolId);
    cavityToolId = null;
    kernel.releaseShape(boreToolId);
    boreToolId = null;

    const isValid = kernel.isValidShape(finalId);
    const volumeMm3 = kernel.getVolume(finalId);
    const tol = kernel.getShapeMaxTolerances(finalId);
    const outId = finalId;
    finalId = null;

    return {
      shapeId: outId,
      outerDiameterMm: params.outerDiameterMm,
      internalDiameterMm,
      totalHeightMm,
      arborBoreDiameterMm: params.arborBoreDiameterMm,
      hasIntegralGearTeeth: params.gearTeeth !== undefined,
      volumeMm3,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
    };
  } finally {
    for (const id of [drumId, gearId, baseBodyId, cavityToolId, boreToolId, finalId]) {
      if (id !== null) {
        kernel.releaseShape(id);
      }
    }
  }
}

/**
 * Build a coaxial multi-step watch arbor (pivots, shoulders, wheel seats, pinion body, square)
 * stacked along `+Z` from `origin` (`P-13 = 0` internal leak guarantee).
 */
export function buildWatchArbor(
  kernel: BRepKernel,
  params: WatchArborParams,
): WatchArborBuildResult {
  if (params.steps.length === 0) {
    throw new HorologyMathError('INVALID_GEAR_PARAMS', 'Watch arbor requires at least one step.');
  }

  let totalLengthMm = 0;
  let maxDiameterMm = 0;
  for (const step of params.steps) {
    if (step.id.trim().length === 0) {
      throw new HorologyMathError('INVALID_GEAR_PARAMS', 'Arbor step id must be non-empty.');
    }
    assertPositive(`step[${step.id}].diameterMm`, step.diameterMm);
    assertPositive(`step[${step.id}].lengthMm`, step.lengthMm);
    totalLengthMm += step.lengthMm;
    if (step.diameterMm > maxDiameterMm) {
      maxDiameterMm = step.diameterMm;
    }
  }

  const origin: Vec3 = params.origin ?? [0, 0, 0];
  const stepIds: ShapeId[] = [];
  let fusedId: ShapeId | null = null;

  try {
    let cursorZ = origin[2];
    for (const step of params.steps) {
      if (step.role === 'square') {
        const half = 0.5 * step.diameterMm;
        stepIds.push(
          kernel.createBox({
            width: step.diameterMm,
            depth: step.diameterMm,
            height: step.lengthMm,
            origin: [origin[0] - half, origin[1] - half, cursorZ],
          }),
        );
      } else {
        stepIds.push(
          kernel.createCylinder({
            radius: 0.5 * step.diameterMm,
            height: step.lengthMm,
            origin: [origin[0], origin[1], cursorZ],
          }),
        );
      }
      cursorZ += step.lengthMm;
    }

    if (stepIds.length === 1) {
      fusedId = stepIds.pop()!;
    } else {
      const base = stepIds[0]!;
      const rest = stepIds.slice(1);
      fusedId = kernel.booleanFuse(base, rest, 0);
      for (const id of stepIds) {
        kernel.releaseShape(id);
      }
      stepIds.length = 0;
    }

    const isValid = kernel.isValidShape(fusedId);
    const volumeMm3 = kernel.getVolume(fusedId);
    const tol = kernel.getShapeMaxTolerances(fusedId);
    const outId = fusedId;
    fusedId = null;

    return {
      shapeId: outId,
      totalLengthMm,
      maxDiameterMm,
      stepCount: params.steps.length,
      volumeMm3,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
    };
  } finally {
    for (const id of stepIds) {
      kernel.releaseShape(id);
    }
    if (fusedId !== null) {
      kernel.releaseShape(fusedId);
    }
  }
}

/**
 * Build a parametric watch mainplate, bridge, or cock blank from a closed CCW `outerLoop`
 * with jewel bores/sinks, steady-pin holes, and counterbored screw holes (`P-13 = 0`).
 */
export function buildWatchPlateOrBridge(
  kernel: BRepKernel,
  params: WatchPlateBridgeParams,
): WatchPlateBridgeBuildResult {
  assertPositive('thicknessMm', params.thicknessMm);
  if (params.outerLoop.length === 0) {
    throw new HorologyMathError(
      'INVALID_GEAR_PARAMS',
      'Watch plate/bridge requires a non-empty CCW outerLoop.',
    );
  }

  const origin: Vec3 = params.origin ?? [0, 0, 0];
  const steadyPins = params.steadyPins ?? [];
  const screwHoles = params.screwHoles ?? [];

  const throughHoleLoops: (readonly PlanarCurve2DSegment[])[] = [];
  const blindCuts: { readonly centerXY: readonly [number, number]; readonly diameterMm: number; readonly depthMm: number }[] = [];

  for (const jh of params.jewelHoles) {
    assertPositive(`jewelHole[${jh.id}].boreDiameterMm`, jh.boreDiameterMm);
    throughHoleLoops.push([
      {
        kind: 'circle',
        center: [jh.centerXY[0], jh.centerXY[1]],
        radius: 0.5 * jh.boreDiameterMm,
        ccw: false,
      },
    ]);
    if (jh.sinkDiameterMm !== undefined || jh.sinkDepthMm !== undefined) {
      if (jh.sinkDiameterMm === undefined || jh.sinkDepthMm === undefined) {
        throw new HorologyMathError(
          'INVALID_GEAR_PARAMS',
          `Jewel hole "${jh.id}" must provide both sinkDiameterMm and sinkDepthMm when specifying a sink.`,
        );
      }
      assertPositive(`jewelHole[${jh.id}].sinkDiameterMm`, jh.sinkDiameterMm);
      assertPositive(`jewelHole[${jh.id}].sinkDepthMm`, jh.sinkDepthMm);
      if (jh.sinkDiameterMm <= jh.boreDiameterMm) {
        throw new HorologyMathError(
          'INVALID_GEAR_PARAMS',
          `Jewel hole "${jh.id}" sinkDiameterMm (${jh.sinkDiameterMm}) must exceed boreDiameterMm (${jh.boreDiameterMm}).`,
        );
      }
      if (jh.sinkDepthMm >= params.thicknessMm) {
        throw new HorologyMathError(
          'INVALID_GEAR_PARAMS',
          `Jewel hole "${jh.id}" sinkDepthMm (${jh.sinkDepthMm}) must be < plate thicknessMm (${params.thicknessMm}).`,
        );
      }
      blindCuts.push({
        centerXY: jh.centerXY,
        diameterMm: jh.sinkDiameterMm,
        depthMm: jh.sinkDepthMm,
      });
    }
  }

  for (const pin of steadyPins) {
    assertPositive(`steadyPin[${pin.id}].diameterMm`, pin.diameterMm);
    assertPositive(`steadyPin[${pin.id}].depthMm`, pin.depthMm);
    if (pin.depthMm >= params.thicknessMm) {
      throughHoleLoops.push([
        {
          kind: 'circle',
          center: [pin.centerXY[0], pin.centerXY[1]],
          radius: 0.5 * pin.diameterMm,
          ccw: false,
        },
      ]);
    } else {
      blindCuts.push({
        centerXY: pin.centerXY,
        diameterMm: pin.diameterMm,
        depthMm: pin.depthMm,
      });
    }
  }

  for (const screw of screwHoles) {
    assertPositive(`screwHole[${screw.id}].boreDiameterMm`, screw.boreDiameterMm);
    throughHoleLoops.push([
      {
        kind: 'circle',
        center: [screw.centerXY[0], screw.centerXY[1]],
        radius: 0.5 * screw.boreDiameterMm,
        ccw: false,
      },
    ]);
    if (screw.counterboreDiameterMm !== undefined || screw.counterboreDepthMm !== undefined) {
      if (screw.counterboreDiameterMm === undefined || screw.counterboreDepthMm === undefined) {
        throw new HorologyMathError(
          'INVALID_GEAR_PARAMS',
          `Screw hole "${screw.id}" must provide both counterboreDiameterMm and counterboreDepthMm.`,
        );
      }
      assertPositive(`screwHole[${screw.id}].counterboreDiameterMm`, screw.counterboreDiameterMm);
      assertPositive(`screwHole[${screw.id}].counterboreDepthMm`, screw.counterboreDepthMm);
      if (screw.counterboreDiameterMm <= screw.boreDiameterMm) {
        throw new HorologyMathError(
          'INVALID_GEAR_PARAMS',
          `Screw hole "${screw.id}" counterboreDiameterMm (${screw.counterboreDiameterMm}) must exceed boreDiameterMm (${screw.boreDiameterMm}).`,
        );
      }
      if (screw.counterboreDepthMm >= params.thicknessMm) {
        throw new HorologyMathError(
          'INVALID_GEAR_PARAMS',
          `Screw hole "${screw.id}" counterboreDepthMm (${screw.counterboreDepthMm}) must be < plate thicknessMm (${params.thicknessMm}).`,
        );
      }
      blindCuts.push({
        centerXY: screw.centerXY,
        diameterMm: screw.counterboreDiameterMm,
        depthMm: screw.counterboreDepthMm,
      });
    }
  }

  const frame: SketchPlaneFrame = {
    origin,
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };

  let faceId: ShapeId | null = null;
  let plateId: ShapeId | null = null;
  let finalId: ShapeId | null = null;
  const toolIds: ShapeId[] = [];

  try {
    faceId = kernel.createPlanarFaceFromCurveLoops(frame, params.outerLoop, throughHoleLoops, 1e-5);
    plateId = kernel.extrudeShape(faceId, [0, 0, params.thicknessMm]);
    kernel.releaseShape(faceId);
    faceId = null;

    if (blindCuts.length > 0) {
      const topMargin = Math.max(0.05, 0.2 * params.thicknessMm);
      for (const cut of blindCuts) {
        toolIds.push(
          kernel.createCylinder({
            radius: 0.5 * cut.diameterMm,
            height: cut.depthMm + topMargin,
            origin: [
              origin[0] + cut.centerXY[0],
              origin[1] + cut.centerXY[1],
              origin[2] + params.thicknessMm - cut.depthMm,
            ],
          }),
        );
      }
      finalId = kernel.booleanCut(plateId, toolIds, 0);
      kernel.releaseShape(plateId);
      plateId = null;
      for (const toolId of toolIds) {
        kernel.releaseShape(toolId);
      }
      toolIds.length = 0;
    } else {
      finalId = plateId;
      plateId = null;
    }

    const isValid = kernel.isValidShape(finalId);
    const volumeMm3 = kernel.getVolume(finalId);
    const tol = kernel.getShapeMaxTolerances(finalId);
    const outId = finalId;
    finalId = null;

    return {
      shapeId: outId,
      kind: params.kind,
      thicknessMm: params.thicknessMm,
      jewelHoleCount: params.jewelHoles.length,
      steadyPinCount: steadyPins.length,
      screwHoleCount: screwHoles.length,
      volumeMm3,
      isValid,
      maxToleranceMm: tol.maxToleranceMm,
    };
  } finally {
    if (faceId !== null) {
      kernel.releaseShape(faceId);
    }
    if (plateId !== null) {
      kernel.releaseShape(plateId);
    }
    for (const toolId of toolIds) {
      kernel.releaseShape(toolId);
    }
    if (finalId !== null) {
      kernel.releaseShape(finalId);
    }
  }
}
