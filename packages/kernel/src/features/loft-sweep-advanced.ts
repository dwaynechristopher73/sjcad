import {
  type BRepKernel,
  type LoftOptions,
  type LoftSectionInput,
  type ShapeId,
  type SweepGuideContactKind,
  type SweepLawSpec,
  type SweepModeKind,
  type SweepOptions,
  type SweepSpineSpec,
  type SweepTransitionKind,
  type Vec3,
} from '../port/brep-kernel.js';
import { getPrecisionProfile, type PrecisionProfileId } from '../precision/precision-profile.js';
import {
  resolveOriginPlaneFrame,
  type SketchEntity,
  type SketchPlaneFrame,
} from '../sketch/sketch-schema.js';
import type { SketchProfileLoop, SketchProfileRegion } from '../sketch/profile-extractor.js';
import { TopologyOperationError, type BRepEvolution } from '../topology/topology-naming.js';

/** Input specification for `buildAdvancedLoftFeature`. */
export interface AdvancedLoftFeatureSpec {
  readonly sections: readonly LoftSectionInput[];
  readonly isSolid?: boolean | undefined;
  readonly ruled?: boolean | undefined;
  readonly startVertex?: Vec3 | undefined;
  readonly endVertex?: Vec3 | undefined;
}

/** Output of `buildAdvancedLoftFeature`. */
export interface AdvancedLoftFeatureResult {
  readonly shapeId: ShapeId;
  readonly evolution: BRepEvolution;
  readonly volumeMm3: number;
}

/** Input specification for `buildAdvancedSweepFeature`. */
export interface AdvancedSweepFeatureSpec {
  readonly profileFrame: SketchPlaneFrame;
  readonly profileRegion: SketchProfileRegion;
  readonly spine: SweepSpineSpec;
  readonly mode?: SweepModeKind | undefined;
  readonly up?: Vec3 | undefined;
  readonly auxSpine?: SweepSpineSpec | undefined;
  readonly guideContact?: SweepGuideContactKind | undefined;
  readonly curvilinearEquivalence?: boolean | undefined;
  readonly twistAngleRad?: number | undefined;
  readonly transitionMode?: SweepTransitionKind | undefined;
  readonly withContact?: boolean | undefined;
  readonly withCorrection?: boolean | undefined;
  readonly law?: SweepLawSpec | undefined;
  readonly tol3dMm?: number | undefined;
  readonly boundTolMm?: number | undefined;
  readonly tolAngularRad?: number | undefined;
}

/** Output of `buildAdvancedSweepFeature`. */
export interface AdvancedSweepFeatureResult {
  readonly shapeId: ShapeId;
  readonly evolution: BRepEvolution;
  readonly profileEdgeEntityIds: readonly string[];
  readonly volumeMm3: number;
}

/**
 * Build a multi-section Loft feature (smooth/ruled, optional start/end apex vertices)
 * strictly through `BRepKernel` with `K-11` validity verification.
 */
export function buildAdvancedLoftFeature(
  kernel: BRepKernel,
  spec: AdvancedLoftFeatureSpec,
  profileId: PrecisionProfileId = 'machining',
): AdvancedLoftFeatureResult {
  const profile = getPrecisionProfile(profileId);
  const loftOpts: LoftOptions = {
    isSolid: spec.isSolid ?? true,
    ruled: spec.ruled ?? false,
    wireHealingToleranceMm: profile.wireHealingToleranceMm,
    ...(spec.startVertex !== undefined ? { startVertex: spec.startVertex } : {}),
    ...(spec.endVertex !== undefined ? { endVertex: spec.endVertex } : {}),
  };

  const res = kernel.loftShape(spec.sections, loftOpts);
  let keep = false;
  try {
    if (!kernel.isValidShape(res.shapeId)) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Advanced loft produced an invalid solid',
      );
    }
    const volumeMm3 = loftOpts.isSolid ? kernel.getVolume(res.shapeId) : 0;
    if (loftOpts.isSolid && (!Number.isFinite(volumeMm3) || volumeMm3 <= 0)) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Advanced loft produced a degenerate or zero-volume solid',
      );
    }
    keep = true;
    return {
      shapeId: res.shapeId,
      evolution: res.evolution,
      volumeMm3,
    };
  } finally {
    if (!keep) {
      kernel.releaseShape(res.shapeId);
    }
  }
}

/**
 * Build a path Sweep feature (including `SweepMode.Auxiliary` guide curves, `SweepContact`,
 * helical twist sweeps, scaling laws, and holed profiles) strictly through `BRepKernel`.
 */
export function buildAdvancedSweepFeature(
  kernel: BRepKernel,
  spec: AdvancedSweepFeatureSpec,
  profileId: PrecisionProfileId = 'machining',
): AdvancedSweepFeatureResult {
  const profile = getPrecisionProfile(profileId);
  const opts: SweepOptions = {
    mode: spec.mode ?? 'fixed',
    transitionMode: spec.transitionMode ?? 'transformed',
    curvilinearEquivalence: spec.curvilinearEquivalence ?? false,
    wireHealingToleranceMm: profile.wireHealingToleranceMm,
    tol3dMm: spec.tol3dMm ?? profile.sweepTol3dMm,
    boundTolMm: spec.boundTolMm ?? profile.sweepBoundTolMm,
    tolAngularRad: spec.tolAngularRad ?? profile.sweepTolAngularRad,
    booleanSimplifyAngularTolRad: profile.booleanSimplifyAngularTolRad,
    ...(spec.up !== undefined ? { up: spec.up } : {}),
    ...(spec.auxSpine !== undefined ? { auxSpine: spec.auxSpine } : {}),
    ...(spec.guideContact !== undefined ? { guideContact: spec.guideContact } : {}),
    ...(spec.twistAngleRad !== undefined ? { twistAngleRad: spec.twistAngleRad } : {}),
    ...(spec.withContact !== undefined ? { withContact: spec.withContact } : {}),
    ...(spec.withCorrection !== undefined ? { withCorrection: spec.withCorrection } : {}),
    ...(spec.law !== undefined ? { law: spec.law } : {}),
  };

  const res = kernel.sweepShape(spec.profileFrame, spec.profileRegion, spec.spine, opts);
  let keep = false;
  try {
    if (!kernel.isValidShape(res.shapeId)) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Advanced sweep produced an invalid solid',
      );
    }
    const volumeMm3 = kernel.getVolume(res.shapeId);
    if (!Number.isFinite(volumeMm3) || volumeMm3 <= 0) {
      throw new TopologyOperationError(
        'INVALID_SOLID_OPERATION',
        'Advanced sweep produced a degenerate or zero-volume solid',
      );
    }
    keep = true;
    return {
      shapeId: res.shapeId,
      evolution: res.evolution,
      profileEdgeEntityIds: res.profileEdgeEntityIds,
      volumeMm3,
    };
  } finally {
    if (!keep) {
      kernel.releaseShape(res.shapeId);
    }
  }
}

// ---------------------------------------------------------------------------
// Reusable 20-Case ADR 011 F-10 Loft/Sweep Benchmark Corpus
// ---------------------------------------------------------------------------

/** Single deterministic benchmark case for ADR 011 metric `F-10`. */
export interface F10CorpusCase {
  readonly id: string;
  readonly name: string;
  readonly kind: 'sweep' | 'loft';
  /** Exact analytical closed-form reference volume in mm^3 when analytically exact, or null for non-closed-form solids. */
  readonly expectedVolumeMm3: number | null;
  /** Maximum allowed relative volume error when `expectedVolumeMm3 !== null` (defaults to `1e-6`). */
  readonly maxRelVolError?: number | undefined;
  /** Build the case solid strictly via `BRepKernel`; caller releases the returned `ShapeId`. */
  readonly build: (kernel: BRepKernel) => ShapeId;
}

function makeCenteredRectRegion(width: number, height: number, idPrefix = 'rect'): SketchProfileRegion {
  const hw = 0.5 * width;
  const hh = 0.5 * height;
  const p0: readonly [number, number] = [-hw, -hh];
  const p1: readonly [number, number] = [hw, -hh];
  const p2: readonly [number, number] = [hw, hh];
  const p3: readonly [number, number] = [-hw, hh];
  return {
    id: `${idPrefix}-region`,
    outerLoop: {
      id: `${idPrefix}-outer`,
      segments: [
        { kind: 'line', sourceEntityId: `${idPrefix}-l0`, start: p0, end: p1 },
        { kind: 'line', sourceEntityId: `${idPrefix}-l1`, start: p1, end: p2 },
        { kind: 'line', sourceEntityId: `${idPrefix}-l2`, start: p2, end: p3 },
        { kind: 'line', sourceEntityId: `${idPrefix}-l3`, start: p3, end: p0 },
      ],
      signedArea: width * height,
      boundingBox2D: { min: p0, max: p2 },
    },
    holeLoops: [],
    area: width * height,
    depth: 0,
  };
}

function makeCircleRegion(radius: number, cx = 0, cy = 0, idPrefix = 'circ'): SketchProfileRegion {
  const area = Math.PI * radius * radius;
  return {
    id: `${idPrefix}-region`,
    outerLoop: {
      id: `${idPrefix}-outer`,
      segments: [{ kind: 'circle', sourceEntityId: `${idPrefix}-c0`, center: [cx, cy], radius, ccw: true }],
      signedArea: area,
      boundingBox2D: { min: [cx - radius, cy - radius], max: [cx + radius, cy + radius] },
    },
    holeLoops: [],
    area,
    depth: 0,
  };
}

function makeAnnulusRegion(outerR: number, innerR: number, idPrefix = 'ring'): SketchProfileRegion {
  const outerArea = Math.PI * outerR * outerR;
  const innerArea = Math.PI * innerR * innerR;
  const holeLoop: SketchProfileLoop = {
    id: `${idPrefix}-hole`,
    segments: [{ kind: 'circle', sourceEntityId: `${idPrefix}-h0`, center: [0, 0], radius: innerR, ccw: false }],
    signedArea: -innerArea,
    boundingBox2D: { min: [-innerR, -innerR], max: [innerR, innerR] },
  };
  return {
    id: `${idPrefix}-region`,
    outerLoop: {
      id: `${idPrefix}-outer`,
      segments: [{ kind: 'circle', sourceEntityId: `${idPrefix}-o0`, center: [0, 0], radius: outerR, ccw: true }],
      signedArea: outerArea,
      boundingBox2D: { min: [-outerR, -outerR], max: [outerR, outerR] },
    },
    holeLoops: [holeLoop],
    area: outerArea - innerArea,
    depth: 0,
  };
}

function makeLineEntities(x0: number, y0: number, x1: number, y1: number, prefix = 'sp'): readonly SketchEntity[] {
  return [
    { id: `${prefix}-p0`, kind: 'point', x: x0, y: y0, construction: false, fixed: true },
    { id: `${prefix}-p1`, kind: 'point', x: x1, y: y1, construction: false, fixed: true },
    {
      id: `${prefix}-l0`,
      kind: 'line',
      startPointId: `${prefix}-p0`,
      endPointId: `${prefix}-p1`,
      construction: false,
    },
  ];
}

function makeArcEntities(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  ccw = true,
  prefix = 'arc',
): readonly SketchEntity[] {
  return [
    { id: `${prefix}-c`, kind: 'point', x: cx, y: cy, construction: false, fixed: true },
    {
      id: `${prefix}-s`,
      kind: 'point',
      x: cx + radius * Math.cos(startAngle),
      y: cy + radius * Math.sin(startAngle),
      construction: false,
      fixed: true,
    },
    {
      id: `${prefix}-e`,
      kind: 'point',
      x: cx + radius * Math.cos(endAngle),
      y: cy + radius * Math.sin(endAngle),
      construction: false,
      fixed: true,
    },
    {
      id: `${prefix}-a0`,
      kind: 'arc',
      centerPointId: `${prefix}-c`,
      startPointId: `${prefix}-s`,
      endPointId: `${prefix}-e`,
      radius,
      ccw,
      construction: false,
    },
  ];
}

function makeLPathEntities(leg1: number, leg2: number, prefix = 'lp'): readonly SketchEntity[] {
  return [
    { id: `${prefix}-p0`, kind: 'point', x: 0, y: 0, construction: false, fixed: true },
    { id: `${prefix}-p1`, kind: 'point', x: 0, y: leg1, construction: false, fixed: true },
    { id: `${prefix}-p2`, kind: 'point', x: leg2, y: leg1, construction: false, fixed: true },
    { id: `${prefix}-l0`, kind: 'line', startPointId: `${prefix}-p0`, endPointId: `${prefix}-p1`, construction: false },
    { id: `${prefix}-l1`, kind: 'line', startPointId: `${prefix}-p1`, endPointId: `${prefix}-p2`, construction: false },
  ];
}

function frameAtZ(z: number): SketchPlaneFrame {
  return {
    origin: [0, 0, z],
    xAxis: [1, 0, 0],
    yAxis: [0, 1, 0],
    normal: [0, 0, 1],
  };
}

const XY_FRAME = resolveOriginPlaneFrame('XY');
const XZ_FRAME = resolveOriginPlaneFrame('XZ');
const YZ_FRAME = resolveOriginPlaneFrame('YZ');

/**
 * 20 deterministic Loft & Sweep cases for ADR 011 metric `F-10`
 * (covering analytic straight/curved/helical/guide-driven/twisted/scaled sweeps and smooth/ruled/apex lofts).
 */
export const M3_4C_F10_CORPUS: readonly F10CorpusCase[] = [
  {
    id: 'F10-01',
    name: 'Straight rectangular sweep (fixed)',
    kind: 'sweep',
    expectedVolumeMm3: 10 * 6 * 25,
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCenteredRectRegion(10, 6, 'f10-01'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 0, 25, 's01') },
        mode: 'fixed',
      }).shapeId,
  },
  {
    id: 'F10-02',
    name: 'Straight circular sweep (fixed)',
    kind: 'sweep',
    expectedVolumeMm3: Math.PI * 5 * 5 * 30,
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCircleRegion(5, 0, 0, 'f10-02'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 0, 30, 's02') },
        mode: 'fixed',
      }).shapeId,
  },
  {
    id: 'F10-03',
    name: '90-deg circular-arc elbow pipe sweep (Pappus)',
    kind: 'sweep',
    expectedVolumeMm3: Math.PI * 3 * 3 * (0.5 * Math.PI * 20),
    build: (kernel) => {
      // Arc in XY from (20, 0, 0) to (0, 20, 0) around (0, 0, 0), tangent at start is +Y -> profile in XZ at (20, 0, 0).
      const profFrame: SketchPlaneFrame = {
        origin: [20, 0, 0],
        xAxis: [1, 0, 0],
        yAxis: [0, 0, 1],
        normal: [0, -1, 0],
      };
      return buildAdvancedSweepFeature(kernel, {
        profileFrame: profFrame,
        profileRegion: makeCircleRegion(3, 0, 0, 'f10-03'),
        spine: {
          kind: 'sketchEntities',
          frame: XY_FRAME,
          entities: makeArcEntities(0, 0, 20, 0, 0.5 * Math.PI, true, 's03'),
        },
        mode: 'fixed',
        tol3dMm: 1e-6,
      }).shapeId;
    },
  },
  {
    id: 'F10-04',
    name: '180-deg U-bend circular sweep (frenet)',
    kind: 'sweep',
    expectedVolumeMm3: Math.PI * 2.5 * 2.5 * (Math.PI * 15),
    build: (kernel) => {
      const profFrame: SketchPlaneFrame = {
        origin: [15, 0, 0],
        xAxis: [1, 0, 0],
        yAxis: [0, 0, 1],
        normal: [0, -1, 0],
      };
      return buildAdvancedSweepFeature(kernel, {
        profileFrame: profFrame,
        profileRegion: makeCircleRegion(2.5, 0, 0, 'f10-04'),
        spine: {
          kind: 'sketchEntities',
          frame: XY_FRAME,
          entities: makeArcEntities(0, 0, 15, 0, Math.PI, true, 's04'),
        },
        mode: 'frenet',
        tol3dMm: 1e-6,
      }).shapeId;
    },
  },
  {
    id: 'F10-05',
    name: 'Linear scaling-law tapered square sweep (frustum)',
    kind: 'sweep',
    expectedVolumeMm3: (20 / 3) * (100 + 25 + Math.sqrt(100 * 25)),
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCenteredRectRegion(10, 10, 'f10-05'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 0, 20, 's05') },
        mode: 'fixed',
        law: { kind: 'linear', endFactor: 0.5 },
        tol3dMm: 1e-6,
      }).shapeId,
  },
  {
    id: 'F10-06',
    name: 'S-curve scaling-law circular sweep',
    kind: 'sweep',
    // Exact integral of (1 + delta*(3u^2 - 2u^3))^2 on [0,1] = 1 + delta + (13/35)*delta^2 for delta=0.5.
    expectedVolumeMm3: Math.PI * 4 * 4 * 24 * (1 + 0.5 + (13 / 35) * 0.25),
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCircleRegion(4, 0, 0, 'f10-06'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 0, 24, 's06') },
        mode: 'fixed',
        law: { kind: 'sCurve', endFactor: 1.5 },
        tol3dMm: 1e-6,
      }).shapeId,
  },
  {
    id: 'F10-07',
    name: 'Holed annular profile straight sweep',
    kind: 'sweep',
    expectedVolumeMm3: Math.PI * (8 * 8 - 4 * 4) * 20,
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeAnnulusRegion(8, 4, 'f10-07'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 0, 20, 's07') },
        mode: 'fixed',
      }).shapeId,
  },
  {
    id: 'F10-08',
    name: 'Multi-segment L-path right-corner sweep',
    kind: 'sweep',
    expectedVolumeMm3: null,
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCenteredRectRegion(4, 4, 'f10-08'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLPathEntities(20, 20, 's08') },
        mode: 'fixed',
        transitionMode: 'rightCorner',
      }).shapeId,
  },
  {
    id: 'F10-09',
    name: 'Multi-segment L-path round-corner sweep',
    kind: 'sweep',
    expectedVolumeMm3: null,
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCenteredRectRegion(4, 4, 'f10-09'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLPathEntities(20, 20, 's09') },
        mode: 'fixed',
        transitionMode: 'roundCorner',
      }).shapeId,
  },
  {
    id: 'F10-10',
    name: 'FixedUp circular quarter-arc sweep',
    kind: 'sweep',
    expectedVolumeMm3: Math.PI * 3 * 3 * (0.5 * Math.PI * 18),
    build: (kernel) => {
      const profFrame: SketchPlaneFrame = {
        origin: [18, 0, 0],
        xAxis: [1, 0, 0],
        yAxis: [0, 0, 1],
        normal: [0, -1, 0],
      };
      return buildAdvancedSweepFeature(kernel, {
        profileFrame: profFrame,
        profileRegion: makeCircleRegion(3, 0, 0, 'f10-10'),
        spine: {
          kind: 'sketchEntities',
          frame: XY_FRAME,
          entities: makeArcEntities(0, 0, 18, 0, 0.5 * Math.PI, true, 's10'),
        },
        mode: 'fixedUp',
        up: [0, 0, 1],
        tol3dMm: 1e-6,
      }).shapeId;
    },
  },
  {
    id: 'F10-11',
    name: 'Parallel sweep of square along tilted straight spine (Cavalieri)',
    kind: 'sweep',
    expectedVolumeMm3: 6 * 6 * 20,
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCenteredRectRegion(6, 6, 'f10-11'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 6, 20, 's11') },
        mode: 'parallel',
      }).shapeId,
  },
  {
    id: 'F10-12',
    name: 'Helical coil spring sweep along 3D helix wire',
    kind: 'sweep',
    // Exact helix arc length L = (height / pitch) * hypot(2*pi*R, pitch); circular section orthogonal to helix tangent -> V = pi*r^2*L.
    expectedVolumeMm3: Math.PI * 1.5 * 1.5 * (2 * Math.hypot(2 * Math.PI * 10, 8)),
    build: (kernel) => {
      const helixId = kernel.createHelixWireShape([0, 0, 0], [0, 0, 1], 8, 16, 10, false);
      try {
        // Place profile circle centered at helix start (10, 0, 0) orthogonal to initial helix tangent (0, 2*pi*10, 8).
        const ty = 2 * Math.PI * 10;
        const tz = 8;
        const tLen = Math.hypot(ty, tz);
        const tangent: Vec3 = [0, ty / tLen, tz / tLen];
        const radial: Vec3 = [1, 0, 0];
        const binormal: Vec3 = [0, -tangent[2], tangent[1]];
        const profFrame: SketchPlaneFrame = {
          origin: [10, 0, 0],
          xAxis: radial,
          yAxis: binormal,
          normal: tangent,
        };
        return buildAdvancedSweepFeature(kernel, {
          profileFrame: profFrame,
          profileRegion: makeCircleRegion(1.5, 0, 0, 'f10-12'),
          spine: { kind: 'wireShape', wireShapeId: helixId },
          mode: 'fixed',
          tol3dMm: 1e-6,
        }).shapeId;
      } finally {
        kernel.releaseShape(helixId);
      }
    },
  },
  {
    id: 'F10-13',
    name: 'Twisted square prism (+90 deg twist via SweepMode.Auxiliary)',
    kind: 'sweep',
    expectedVolumeMm3: 4 * 4 * 20,
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCenteredRectRegion(4, 4, 'f10-13'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 0, 20, 's13') },
        mode: 'auxiliary',
        twistAngleRad: 0.5 * Math.PI,
        tol3dMm: 1e-6,
      }).shapeId,
  },
  {
    id: 'F10-14',
    name: 'Left-handed twisted rectangular bar (-180 deg twist via SweepMode.Auxiliary)',
    kind: 'sweep',
    expectedVolumeMm3: 6 * 4 * 30,
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCenteredRectRegion(6, 4, 'f10-14'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 0, 30, 's14') },
        mode: 'auxiliary',
        twistAngleRad: -Math.PI,
        tol3dMm: 1e-6,
      }).shapeId,
  },
  {
    id: 'F10-15',
    name: 'Explicit SweepMode.Auxiliary helical guide wire (guideContact: none)',
    kind: 'sweep',
    expectedVolumeMm3: 5 * 5 * 20,
    build: (kernel) => {
      // Quarter-turn helix (pitch = 80 mm over height 20 mm) centered on Z axis.
      const guideId = kernel.createHelixWireShape([0, 0, -0.5], [0, 0, 1], 80, 21, 8, false);
      try {
        return buildAdvancedSweepFeature(kernel, {
          profileFrame: XY_FRAME,
          profileRegion: makeCenteredRectRegion(5, 5, 'f10-15'),
          spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 0, 20, 's15') },
          mode: 'auxiliary',
          auxSpine: { kind: 'wireShape', wireShapeId: guideId },
          guideContact: 'none',
          curvilinearEquivalence: false,
          tol3dMm: 1e-6,
        }).shapeId;
      } finally {
        kernel.releaseShape(guideId);
      }
    },
  },
  {
    id: 'F10-16',
    name: 'Explicit SweepMode.Auxiliary angled linear guide with SweepContact.Contact (Cavalieri)',
    kind: 'sweep',
    // Offset circle R=3 centered at (3,0,0) swept along Z=0..20 keeping contact with angled guide (6,0,0)->(8,0,20):
    // Constant horizontal cross-section area pi*3^2 along Z=20 -> exact Cavalieri volume = 180*pi.
    expectedVolumeMm3: Math.PI * 3 * 3 * 20,
    build: (kernel) =>
      buildAdvancedSweepFeature(kernel, {
        profileFrame: XY_FRAME,
        profileRegion: makeCircleRegion(3, 3, 0, 'f10-16'),
        spine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(0, 0, 0, 20, 's16') },
        mode: 'auxiliary',
        auxSpine: { kind: 'sketchEntities', frame: XZ_FRAME, entities: makeLineEntities(6, 0, 8, 20, 'g16') },
        guideContact: 'contact',
        curvilinearEquivalence: false,
        tol3dMm: 1e-6,
      }).shapeId,
  },
  {
    id: 'F10-17',
    name: '2-section ruled square frustum loft',
    kind: 'loft',
    expectedVolumeMm3: (15 / 3) * (100 + 36 + Math.sqrt(100 * 36)),
    build: (kernel) =>
      buildAdvancedLoftFeature(kernel, {
        sections: [
          { frame: frameAtZ(0), region: makeCenteredRectRegion(10, 10, 'f10-17a') },
          { frame: frameAtZ(15), region: makeCenteredRectRegion(6, 6, 'f10-17b') },
        ],
        isSolid: true,
        ruled: true,
      }).shapeId,
  },
  {
    id: 'F10-18',
    name: '2-section ruled circular cone-frustum loft',
    kind: 'loft',
    expectedVolumeMm3: ((Math.PI * 18) / 3) * (8 * 8 + 4 * 4 + 8 * 4),
    build: (kernel) =>
      buildAdvancedLoftFeature(kernel, {
        sections: [
          { frame: frameAtZ(0), region: makeCircleRegion(8, 0, 0, 'f10-18a') },
          { frame: frameAtZ(18), region: makeCircleRegion(4, 0, 0, 'f10-18b') },
        ],
        isSolid: true,
        ruled: true,
      }).shapeId,
  },
  {
    id: 'F10-19',
    name: '3-section smooth circular vase loft',
    kind: 'loft',
    expectedVolumeMm3: null,
    build: (kernel) =>
      buildAdvancedLoftFeature(kernel, {
        sections: [
          { frame: frameAtZ(0), region: makeCircleRegion(6, 0, 0, 'f10-19a') },
          { frame: frameAtZ(10), region: makeCircleRegion(9, 0, 0, 'f10-19b') },
          { frame: frameAtZ(20), region: makeCircleRegion(5, 0, 0, 'f10-19c') },
        ],
        isSolid: true,
        ruled: false,
      }).shapeId,
  },
  {
    id: 'F10-20',
    name: 'Square-to-apex ruled pyramid loft (endVertex)',
    kind: 'loft',
    expectedVolumeMm3: (12 * 12 * 18) / 3,
    build: (kernel) =>
      buildAdvancedLoftFeature(kernel, {
        sections: [{ frame: frameAtZ(0), region: makeCenteredRectRegion(12, 12, 'f10-20') }],
        endVertex: [0, 0, 18],
        isSolid: true,
        ruled: true,
      }).shapeId,
  },
];

// Keep YZ_FRAME referenced only if needed by future cases; avoid unused const lint warning.
void YZ_FRAME;
