import { describe, expect, it } from 'vitest';
import type { BoundingBox, Vec3 } from '@sjcad/kernel';
import {
  eulerXYZToRotationMatrix,
  flattenAssemblyInstances,
} from '../src/assembly-dag.js';
import {
  serializeAssemblyDocument,
  type AssemblyDocument,
  type PartBomMetrics,
  type PartDefinitionId,
  type PartMassProperties,
} from '../src/assembly-schema.js';
import { extractAssemblyBom } from '../src/bom.js';
import {
  deserializeExplodedViewSpec,
  evaluateExplodedView,
  EXPLODED_VIEW_SCHEMA_VERSION,
  generateAutoExplodedView,
  MAX_EXPLODE_STEP_DISTANCE_MM,
  serializeExplodedViewSpec,
  validateExplodedViewSpec,
  type ExplodedViewSpecV1,
} from '../src/exploded-view.js';
import { computeAssemblyMassProperties } from '../src/mass-properties.js';
import { createSE3, identitySE3 } from '../src/se3.js';

const STEEL = {
  id: 'steel-316l',
  name: '316L Stainless Steel',
  densityGPerCm3: 8.0,
} as const;

const BRASS = {
  id: 'brass-c360',
  name: 'C360 Brass',
  densityGPerCm3: 8.5,
} as const;

function makeBox(
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number,
): BoundingBox {
  return {
    min: [minX, minY, minZ],
    max: [maxX, maxY, maxZ],
  };
}

function makeStackAssembly(): {
  doc: AssemblyDocument;
  partBounds: Record<PartDefinitionId, BoundingBox>;
} {
  const rotZ90 = eulerXYZToRotationMatrix(0, 0, Math.PI / 2);
  const rot3D = eulerXYZToRotationMatrix(0.35, -0.45, 0.7);

  const doc: AssemblyDocument = {
    id: 'asm-stack',
    name: 'Stacked Movement Assembly',
    precisionProfile: 'horology',
    rootAssemblyId: 'root',
    parts: {
      plate: { id: 'plate', name: 'Mainplate', partNumber: 'P-001', material: BRASS },
      gear: { id: 'gear', name: 'Center Wheel', partNumber: 'P-002', material: STEEL },
      bridge: { id: 'bridge', name: 'Barrel Bridge', partNumber: 'P-003', material: BRASS },
    },
    assemblies: {
      root: {
        id: 'root',
        name: 'Root',
        children: [
          {
            id: 'base',
            name: 'Base Plate',
            targetKind: 'part',
            targetId: 'plate',
            transform: identitySE3(),
            grounded: true,
            suppressed: false,
            visible: true,
          },
          {
            id: 'lower-gear',
            name: 'Lower Gear',
            targetKind: 'part',
            targetId: 'gear',
            transform: createSE3(rotZ90, [0, 0, -12]),
            grounded: false,
            suppressed: false,
            visible: true,
          },
          {
            id: 'sub-upper',
            name: 'Upper Subassembly',
            targetKind: 'subassembly',
            targetId: 'upper',
            transform: createSE3(rot3D, [2, -3, 10]),
            grounded: false,
            suppressed: false,
            visible: true,
          },
        ],
      },
      upper: {
        id: 'upper',
        name: 'Upper',
        children: [
          {
            id: 'wheel-a',
            name: 'Wheel A',
            targetKind: 'part',
            targetId: 'gear',
            transform: createSE3(rotZ90, [0, 0, 8]),
            grounded: false,
            suppressed: false,
            visible: true,
          },
          {
            id: 'bridge-top',
            name: 'Top Bridge',
            targetKind: 'part',
            targetId: 'bridge',
            transform: createSE3(identitySE3().rotation, [0, 0, 20]),
            grounded: false,
            suppressed: false,
            visible: true,
          },
        ],
      },
    },
  };

  const partBounds: Record<PartDefinitionId, BoundingBox> = {
    plate: makeBox(-15, -15, -2, 15, 15, 2),
    gear: makeBox(-6, -4, 0, 10, 8, 4), // non-zero local centroid [2, 2, 2]
    bridge: makeBox(-12, -10, -1, 12, 10, 3), // local centroid [0, 0, 1]
  };

  return { doc, partBounds };
}

function makeRadialAssembly(): {
  doc: AssemblyDocument;
  partBounds: Record<PartDefinitionId, BoundingBox>;
} {
  const rot45 = eulerXYZToRotationMatrix(0, 0, Math.PI / 4);
  const doc: AssemblyDocument = {
    id: 'asm-radial',
    name: 'Radial Gearbox Hub',
    precisionProfile: 'machining',
    rootAssemblyId: 'root',
    parts: {
      hub: { id: 'hub', name: 'Central Hub', partNumber: 'G-01', material: STEEL },
      bolt: { id: 'bolt', name: 'Flange Bolt', partNumber: 'G-02', material: STEEL },
      ring: { id: 'ring', name: 'Outer Ring', partNumber: 'G-03', material: BRASS },
    },
    assemblies: {
      root: {
        id: 'root',
        name: 'Root',
        children: [
          {
            id: 'hub-center',
            name: 'Hub',
            targetKind: 'part',
            targetId: 'hub',
            transform: identitySE3(),
            grounded: true,
            suppressed: false,
            visible: true,
          },
          {
            id: 'bolt-e',
            name: 'Bolt East',
            targetKind: 'part',
            targetId: 'bolt',
            transform: createSE3(rot45, [20, 0, 0]),
            grounded: false,
            suppressed: false,
            visible: true,
          },
          {
            id: 'bolt-n',
            name: 'Bolt North',
            targetKind: 'part',
            targetId: 'bolt',
            transform: createSE3(identitySE3().rotation, [0, 20, 0]),
            grounded: false,
            suppressed: false,
            visible: true,
          },
          {
            id: 'bolt-w',
            name: 'Bolt West',
            targetKind: 'part',
            targetId: 'bolt',
            transform: createSE3(identitySE3().rotation, [-20, 0, 0]),
            grounded: false,
            suppressed: false,
            visible: true,
          },
          {
            id: 'ring-outer',
            name: 'Outer Ring',
            targetKind: 'part',
            targetId: 'ring',
            transform: createSE3(identitySE3().rotation, [40, 0, 2]),
            grounded: false,
            suppressed: false,
            visible: true,
          },
          {
            id: 'cap-on-axis',
            name: 'Center Cap',
            targetKind: 'part',
            targetId: 'bolt',
            transform: createSE3(identitySE3().rotation, [0, 0, 12]),
            grounded: false,
            suppressed: false,
            visible: true,
          },
        ],
      },
    },
  };

  const partBounds: Record<PartDefinitionId, BoundingBox> = {
    hub: makeBox(-10, -10, -5, 10, 10, 5),
    bolt: makeBox(-3, -3, -3, 3, 3, 3),
    ring: makeBox(-5, -5, -2, 5, 5, 2),
  };

  return { doc, partBounds };
}

function deepFreezeDocument<T>(value: T): T {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  if (ArrayBuffer.isView(value)) {
    return value;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      deepFreezeDocument(item);
    }
    return Object.freeze(value);
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    deepFreezeDocument(record[key]);
  }
  return Object.freeze(value);
}

function assertSO3(matrix3x4: readonly number[]): void {
  const r = [
    matrix3x4[0]!,
    matrix3x4[1]!,
    matrix3x4[2]!,
    matrix3x4[4]!,
    matrix3x4[5]!,
    matrix3x4[6]!,
    matrix3x4[8]!,
    matrix3x4[9]!,
    matrix3x4[10]!,
  ];

  for (let c0 = 0; c0 < 3; c0 += 1) {
    for (let c1 = 0; c1 < 3; c1 += 1) {
      const dot =
        r[c0]! * r[c1]! + r[3 + c0]! * r[3 + c1]! + r[6 + c0]! * r[6 + c1]!;
      expect(Math.abs(dot - (c0 === c1 ? 1 : 0))).toBeLessThanOrEqual(1e-12);
    }
  }

  const det =
    r[0]! * (r[4]! * r[8]! - r[5]! * r[7]!) -
    r[1]! * (r[3]! * r[8]! - r[5]! * r[6]!) +
    r[2]! * (r[3]! * r[7]! - r[4]! * r[6]!);
  expect(Math.abs(det - 1)).toBeLessThanOrEqual(1e-12);
}

describe('@sjcad/assembly exploded-view pure-TS engine (EQ-ASSY-005 / H10-T4)', () => {
  it('guarantees exact t = 0 identity (0.000000 mm ===) against canonical worldMatrix3x4', () => {
    const { doc, partBounds } = makeStackAssembly();
    const canonical = flattenAssemblyInstances(doc);
    const spec: ExplodedViewSpecV1 = {
      schemaVersion: EXPLODED_VIEW_SCHEMA_VERSION,
      id: 'collapse-check',
      name: 'Collapsed',
      factor: 0,
      showTraceLines: true,
      steps: [
        {
          id: 's1',
          label: 'Lift top',
          targetPathKeys: ['sub-upper/bridge-top', 'lower-gear'],
          mode: 'linear',
          axis: [0, 0, 1],
          distanceMm: 40,
        },
      ],
    };

    const evaluated = evaluateExplodedView(doc, spec, partBounds);
    expect(evaluated.factor).toBe(0);
    expect(evaluated.maxDisplacementMm).toBe(0);
    expect(evaluated.traceSegmentsMm).toBeInstanceOf(Float32Array);
    expect(evaluated.traceSegmentsMm.length).toBe(0);
    expect(evaluated.poses.length).toBe(canonical.length);

    for (let i = 0; i < canonical.length; i += 1) {
      const pose = evaluated.poses[i]!;
      const canon = canonical[i]!;
      expect(pose.pathKey).toBe(canon.pathKey);
      expect(pose.deltaTranslationMm).toEqual([0, 0, 0]);
      expect(pose.traceStartMm).toEqual(pose.traceEndMm);
      for (let k = 0; k < 12; k += 1) {
        expect(pose.canonicalMatrix3x4[k]).toBe(canon.worldMatrix3x4[k]);
        expect(pose.explodedMatrix3x4[k]).toBe(canon.worldMatrix3x4[k]);
      }
      assertSO3(pose.explodedMatrix3x4);
    }

    // Verify rotated local centroid computation c_k = R_k * c_local + p_k for lower-gear.
    // lower-gear: rotZ90 maps local [2, 2, 2] -> [-2, 2, 2], plus p = [0, 0, -12] -> [-2, 2, -10].
    const lowerPose = evaluated.poses.find((p) => p.pathKey === 'lower-gear')!;
    expect(Math.abs(lowerPose.traceStartMm[0] - -2)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(lowerPose.traceStartMm[1] - 2)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(lowerPose.traceStartMm[2] - -10)).toBeLessThanOrEqual(1e-12);

    // Verify full 3D-rotated subassembly leaf centroid (all 9 entries of R_k non-zero)
    const wheelAPose = evaluated.poses.find((p) => p.pathKey === 'sub-upper/wheel-a')!;
    const wheelACanon = canonical.find((c) => c.pathKey === 'sub-upper/wheel-a')!;
    const wm = wheelACanon.worldMatrix3x4;
    const expectedWx = wm[0] * 2 + wm[1] * 2 + wm[2] * 2 + wm[3];
    const expectedWy = wm[4] * 2 + wm[5] * 2 + wm[6] * 2 + wm[7];
    const expectedWz = wm[8] * 2 + wm[9] * 2 + wm[10] * 2 + wm[11];
    expect(Math.abs(wheelAPose.traceStartMm[0] - expectedWx)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(wheelAPose.traceStartMm[1] - expectedWy)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(wheelAPose.traceStartMm[2] - expectedWz)).toBeLessThanOrEqual(1e-12);

    // Without partBounds, centroid falls back to translation p_k.
    const noBounds = evaluateExplodedView(doc, spec);
    const lowerNoBounds = noBounds.poses.find((p) => p.pathKey === 'lower-gear')!;
    expect(lowerNoBounds.traceStartMm).toEqual([0, 0, -12]);
  });

  it('handles empty active assemblies cleanly at factor = 0 and factor = 1', () => {
    const emptyDoc: AssemblyDocument = {
      id: 'asm-empty',
      name: 'Empty Assembly',
      precisionProfile: 'machining',
      rootAssemblyId: 'root',
      parts: {},
      assemblies: {
        root: { id: 'root', name: 'Root', children: [] },
      },
    };
    const spec0: ExplodedViewSpecV1 = {
      schemaVersion: EXPLODED_VIEW_SCHEMA_VERSION,
      id: 'empty-0',
      name: 'Empty 0',
      factor: 0,
      showTraceLines: true,
      steps: [],
    };
    const spec1: ExplodedViewSpecV1 = { ...spec0, id: 'empty-1', factor: 1 };

    const res0 = evaluateExplodedView(emptyDoc, spec0);
    expect(res0.poses).toEqual([]);
    expect(res0.traceSegmentsMm.length).toBe(0);
    expect(res0.maxDisplacementMm).toBe(0);

    const res1 = evaluateExplodedView(emptyDoc, spec1);
    expect(res1.poses).toEqual([]);
    expect(res1.traceSegmentsMm.length).toBe(0);
    expect(res1.maxDisplacementMm).toBe(0);
  });

  it('evaluates linear (+X, -Z, non-unit axis), radial (off-axis & on-axis fallback), multi-step cumulative offsets, fractional linearity, and Float32 trace packing', () => {
    const { doc, partBounds } = makeRadialAssembly();

    const baseSpec: ExplodedViewSpecV1 = {
      schemaVersion: EXPLODED_VIEW_SCHEMA_VERSION,
      id: 'mixed-steps',
      name: 'Mixed Linear & Radial',
      factor: 1,
      showTraceLines: true,
      steps: [
        {
          id: 'step-lin-x',
          label: 'Linear +X',
          targetPathKeys: ['bolt-e'],
          mode: 'linear',
          axis: [3, 4, 0], // non-unit: norm = 5 -> unit [0.6, 0.8, 0]
          distanceMm: 25,
        },
        {
          id: 'step-lin-neg-z',
          label: 'Linear -Z cumulative',
          targetPathKeys: ['bolt-e', 'non-existent-path'],
          mode: 'linear',
          axis: [0, 0, -2], // unit [0, 0, -1]
          distanceMm: 10,
        },
        {
          id: 'step-zero-dist',
          label: 'Zero distance no-op',
          targetPathKeys: ['hub-center'],
          mode: 'linear',
          axis: [1, 0, 0],
          distanceMm: 0,
        },
        {
          id: 'step-rad-explicit',
          label: 'Radial around tilted axis with explicit origin',
          targetPathKeys: ['bolt-n', 'ring-outer', 'cap-on-axis'],
          mode: 'radial',
          axis: [0, 0, 4], // unit [0, 0, 1]
          distanceMm: 30,
          radialOriginMm: [0, 0, 0],
        },
        {
          id: 'step-rad-default-origin',
          label: 'Radial using default assembly centroid',
          targetPathKeys: ['bolt-w'],
          mode: 'radial',
          axis: [0, 2, 0], // unit [0, 1, 0] -> perpendicular lies in XZ plane
          distanceMm: 15,
        },
      ],
    };

    const eval100 = evaluateExplodedView(doc, baseSpec, partBounds);
    const eval50 = evaluateExplodedView(doc, { ...baseSpec, factor: 0.5 }, partBounds);
    const eval25 = evaluateExplodedView(doc, { ...baseSpec, factor: 0.25 }, partBounds);

    // 1. bolt-e: cumulative [25 * 0.6, 25 * 0.8, -10] = [15, 20, -10]
    const boltE = eval100.poses.find((p) => p.pathKey === 'bolt-e')!;
    expect(Math.abs(boltE.deltaTranslationMm[0] - 15)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(boltE.deltaTranslationMm[1] - 20)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(boltE.deltaTranslationMm[2] - -10)).toBeLessThanOrEqual(1e-12);

    // 2. bolt-n at (0, 20, 0), radial around +Z from (0,0,0) -> outward [0, 30, 0]
    const boltN = eval100.poses.find((p) => p.pathKey === 'bolt-n')!;
    expect(Math.abs(boltN.deltaTranslationMm[0])).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(boltN.deltaTranslationMm[1] - 30)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(boltN.deltaTranslationMm[2])).toBeLessThanOrEqual(1e-12);

    // 3. ring-outer at (40, 0, 2), radial around +Z from (0,0,0): r_perp = [40, 0, 0] -> [30, 0, 0] (Z component projected out!)
    const ringOuter = eval100.poses.find((p) => p.pathKey === 'ring-outer')!;
    expect(Math.abs(ringOuter.deltaTranslationMm[0] - 30)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(ringOuter.deltaTranslationMm[1])).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(ringOuter.deltaTranslationMm[2])).toBeLessThanOrEqual(1e-12);

    // 4. cap-on-axis at (0, 0, 12), lies strictly on Z axis through origin (||r_perp|| = 0 <= 1e-9)
    //    MUST fall back deterministically along +axis_hat = [0, 0, 1] -> [0, 0, 30], zero NaN!
    const cap = eval100.poses.find((p) => p.pathKey === 'cap-on-axis')!;
    expect(cap.deltaTranslationMm.every(Number.isFinite)).toBe(true);
    expect(Math.abs(cap.deltaTranslationMm[0])).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(cap.deltaTranslationMm[1])).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(cap.deltaTranslationMm[2] - 30)).toBeLessThanOrEqual(1e-12);

    // 5. bolt-w at (-20, 0, 0), radial around +Y from default assembly centroid:
    //    centroids sum = [0+20+0-20+40+0, 0+0+20+0+0+0, 0+0+0+0+2+12] = [40, 20, 14] -> avg [40/6, 20/6, 14/6]
    //    r = [-20 - 40/6, -20/6, -14/6] = [-160/6, -20/6, -14/6]; project out Y -> r_perp = [-160/6, 0, -14/6]
    const boltW = eval100.poses.find((p) => p.pathKey === 'bolt-w')!;
    const expectedRx = -20 - 40 / 6;
    const expectedRz = -14 / 6;
    const expectedNorm = Math.hypot(expectedRx, expectedRz);
    expect(Math.abs(boltW.deltaTranslationMm[0] - 15 * (expectedRx / expectedNorm))).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(boltW.deltaTranslationMm[1])).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(boltW.deltaTranslationMm[2] - 15 * (expectedRz / expectedNorm))).toBeLessThanOrEqual(1e-12);

    // 6. hub-center had 0 distance step -> stays at [0, 0, 0]
    const hub = eval100.poses.find((p) => p.pathKey === 'hub-center')!;
    expect(hub.deltaTranslationMm).toEqual([0, 0, 0]);

    // 7. maxDisplacementMm: max of hypot(15,20,-10)=26.9258, 30, 30, 30, 15 = 30
    expect(Math.abs(eval100.maxDisplacementMm - 30)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(eval50.maxDisplacementMm - 15)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(eval25.maxDisplacementMm - 7.5)).toBeLessThanOrEqual(1e-12);

    // 7b. Verify explodedMatrix3x4[3, 7, 11] === canonical[3, 7, 11] + delta for non-zero X/Y/Z deltas
    //     and maxDisplacementMm tracks true max even when the last leaf has smaller displacement
    for (const pose of eval100.poses) {
      expect(
        Math.abs(pose.explodedMatrix3x4[3] - (pose.canonicalMatrix3x4[3] + pose.deltaTranslationMm[0])),
      ).toBeLessThanOrEqual(1e-12);
      expect(
        Math.abs(pose.explodedMatrix3x4[7] - (pose.canonicalMatrix3x4[7] + pose.deltaTranslationMm[1])),
      ).toBeLessThanOrEqual(1e-12);
      expect(
        Math.abs(pose.explodedMatrix3x4[11] - (pose.canonicalMatrix3x4[11] + pose.deltaTranslationMm[2])),
      ).toBeLessThanOrEqual(1e-12);
    }
    const maxNotLast = evaluateExplodedView(
      doc,
      {
        ...baseSpec,
        steps: [
          {
            id: 'only-bolt-e',
            label: 'Move bolt-e only',
            targetPathKeys: ['bolt-e'],
            mode: 'linear',
            axis: [1, 0, 0],
            distanceMm: 42,
          },
        ],
      },
      partBounds,
    );
    expect(Math.abs(maxNotLast.maxDisplacementMm - 42)).toBeLessThanOrEqual(1e-12);

    // 8. Exact linearity across t = 0.25, 0.5, 1.0 (<= 1e-12 mm)
    for (let i = 0; i < eval100.poses.length; i += 1) {
      const p100 = eval100.poses[i]!;
      const p50 = eval50.poses[i]!;
      const p25 = eval25.poses[i]!;
      for (let axis = 0; axis < 3; axis += 1) {
        expect(Math.abs(p50.deltaTranslationMm[axis]! - 0.5 * p100.deltaTranslationMm[axis]!)).toBeLessThanOrEqual(1e-12);
        expect(Math.abs(p25.deltaTranslationMm[axis]! - 0.25 * p100.deltaTranslationMm[axis]!)).toBeLessThanOrEqual(1e-12);
      }
    }

    // 9. Trace lines: 5 moved parts (hub-center did not move) -> 5 * 6 = 30 floats
    //    Also verify traceEndMm === traceStartMm + deltaTranslationMm directly to <= 1e-12 mm
    for (const pose of eval100.poses) {
      for (let axis = 0; axis < 3; axis += 1) {
        expect(
          Math.abs(
            pose.traceEndMm[axis]! - (pose.traceStartMm[axis]! + pose.deltaTranslationMm[axis]!),
          ),
        ).toBeLessThanOrEqual(1e-12);
      }
    }
    expect(eval100.traceSegmentsMm).toBeInstanceOf(Float32Array);
    expect(eval100.traceSegmentsMm.length).toBe(5 * 6);
    const movedPoses = eval100.poses.filter((p) => Math.hypot(...p.deltaTranslationMm) > 0);
    for (let t = 0; t < movedPoses.length; t += 1) {
      const mp = movedPoses[t]!;
      const off = t * 6;
      expect(Math.abs(eval100.traceSegmentsMm[off]! - mp.traceStartMm[0])).toBeLessThanOrEqual(1e-5);
      expect(Math.abs(eval100.traceSegmentsMm[off + 1]! - mp.traceStartMm[1])).toBeLessThanOrEqual(1e-5);
      expect(Math.abs(eval100.traceSegmentsMm[off + 2]! - mp.traceStartMm[2])).toBeLessThanOrEqual(1e-5);
      expect(Math.abs(eval100.traceSegmentsMm[off + 3]! - mp.traceEndMm[0])).toBeLessThanOrEqual(1e-5);
      expect(Math.abs(eval100.traceSegmentsMm[off + 4]! - mp.traceEndMm[1])).toBeLessThanOrEqual(1e-5);
      expect(Math.abs(eval100.traceSegmentsMm[off + 5]! - mp.traceEndMm[2])).toBeLessThanOrEqual(1e-5);
    }

    // 10. showTraceLines: false -> empty Float32Array
    const noTraces = evaluateExplodedView(doc, { ...baseSpec, showTraceLines: false }, partBounds);
    expect(noTraces.traceSegmentsMm.length).toBe(0);
    expect(noTraces.maxDisplacementMm).toBe(eval100.maxDisplacementMm);
  });

  it('respects the 1e-9 radial perpendicular epsilon threshold cleanly without NaN', () => {
    const doc: AssemblyDocument = {
      id: 'asm-eps',
      name: 'Radial Epsilon',
      precisionProfile: 'horology',
      rootAssemblyId: 'root',
      parts: { p: { id: 'p', name: 'Pin', material: STEEL } },
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: [
            {
              id: 'near-axis',
              name: 'Near Axis',
              targetKind: 'part',
              targetId: 'p',
              transform: createSE3(identitySE3().rotation, [5e-10, 0, 5]),
              grounded: false,
              suppressed: false,
              visible: true,
            },
            {
              id: 'just-off-axis',
              name: 'Just Off Axis',
              targetKind: 'part',
              targetId: 'p',
              transform: createSE3(identitySE3().rotation, [2e-9, 0, 5]),
              grounded: false,
              suppressed: false,
              visible: true,
            },
          ],
        },
      },
    };

    const spec: ExplodedViewSpecV1 = {
      schemaVersion: EXPLODED_VIEW_SCHEMA_VERSION,
      id: 'eps-test',
      name: 'Eps',
      factor: 1,
      showTraceLines: false,
      steps: [
        {
          id: 'r1',
          label: 'Radial Z',
          targetPathKeys: ['near-axis', 'just-off-axis'],
          mode: 'radial',
          axis: [0, 0, 1],
          distanceMm: 10,
          radialOriginMm: [0, 0, 0],
        },
      ],
    };

    const res = evaluateExplodedView(doc, spec);
    const near = res.poses.find((p) => p.pathKey === 'near-axis')!;
    const off = res.poses.find((p) => p.pathKey === 'just-off-axis')!;

    // 5e-10 <= 1e-9 -> fallback along +Z
    expect(near.deltaTranslationMm).toEqual([0, 0, 10]);
    // 2e-9 > 1e-9 -> radial outward along +X
    expect(Math.abs(off.deltaTranslationMm[0] - 10)).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(off.deltaTranslationMm[1])).toBeLessThanOrEqual(1e-12);
    expect(Math.abs(off.deltaTranslationMm[2])).toBeLessThanOrEqual(1e-12);
  });

  it('preserves exact SO(3) rotation matrices (R^T R = I, det(R) = +1) on rotated nested instances', () => {
    const { doc, partBounds } = makeStackAssembly();
    const spec = generateAutoExplodedView(doc, partBounds, { strategy: 'axial-z' });
    const res = evaluateExplodedView(doc, { ...spec, factor: 0.75 }, partBounds);

    for (const pose of res.poses) {
      assertSO3(pose.explodedMatrix3x4);
      // Rotation entries copied byte-identically untouched
      for (const idx of [0, 1, 2, 4, 5, 6, 8, 9, 10] as const) {
        expect(pose.explodedMatrix3x4[idx]).toBe(pose.canonicalMatrix3x4[idx]);
      }
      // Translation entries strictly canonical + delta
      expect(pose.explodedMatrix3x4[3]).toBeCloseTo(
        pose.canonicalMatrix3x4[3] + pose.deltaTranslationMm[0],
        12,
      );
      expect(pose.explodedMatrix3x4[7]).toBeCloseTo(
        pose.canonicalMatrix3x4[7] + pose.deltaTranslationMm[1],
        12,
      );
      expect(pose.explodedMatrix3x4[11]).toBeCloseTo(
        pose.canonicalMatrix3x4[11] + pose.deltaTranslationMm[2],
        12,
      );
    }
  });

  it('generates deterministic auto-exploded views across axial-z, radial, auto, anchorGrounded, partBounds, and edge cases', () => {
    // 1. Axial-Z stack with parts above & below grounded plate + tie-break at identical Z
    const { doc: stackDoc, partBounds: stackBounds } = makeStackAssembly();
    const autoStackA = generateAutoExplodedView(stackDoc, stackBounds);
    const autoStackB = generateAutoExplodedView(stackDoc, stackBounds);
    expect(autoStackA).toEqual(autoStackB);
    expect(serializeExplodedViewSpec(autoStackA)).toBe(serializeExplodedViewSpec(autoStackB));
    expect(autoStackA.id).toBe('auto-axial-z');
    expect(autoStackA.name).toBe('Auto Explode (axial-z)');
    expect(autoStackA.factor).toBe(1);
    expect(autoStackA.showTraceLines).toBe(true);
    // Grounded 'base' is anchored -> 3 movable leaves
    expect(autoStackA.steps.length).toBe(3);
    expect(autoStackA.steps.flatMap((s) => s.targetPathKeys)).not.toContain('base');

    const evalStack = evaluateExplodedView(stackDoc, autoStackA, stackBounds);
    expect(evalStack.poses.find((p) => p.pathKey === 'base')!.deltaTranslationMm).toEqual([0, 0, 0]);
    expect(evalStack.poses.find((p) => p.pathKey === 'lower-gear')!.deltaTranslationMm[2]).toBeLessThan(0);
    expect(evalStack.poses.find((p) => p.pathKey === 'sub-upper/wheel-a')!.deltaTranslationMm[2]).toBeGreaterThan(0);
    expect(evalStack.poses.find((p) => p.pathKey === 'sub-upper/bridge-top')!.deltaTranslationMm[2]).toBeGreaterThan(
      evalStack.poses.find((p) => p.pathKey === 'sub-upper/wheel-a')!.deltaTranslationMm[2],
    );

    // anchorGrounded: false includes grounded 'base' too
    const unanchoredStack = generateAutoExplodedView(stackDoc, stackBounds, {
      strategy: 'axial-z',
      anchorGrounded: false,
      spreadFactor: 0.5,
    });
    expect(unanchoredStack.steps.length).toBe(4);
    expect(unanchoredStack.steps.flatMap((s) => s.targetPathKeys)).toContain('base');
    // Higher spreadFactor scales step distance proportionally
    const scaled05 = generateAutoExplodedView(stackDoc, stackBounds, {
      strategy: 'axial-z',
      spreadFactor: 0.5,
    });
    const scaled10 = generateAutoExplodedView(stackDoc, stackBounds, {
      strategy: 'axial-z',
      spreadFactor: 1.0,
    });
    expect(scaled10.steps[0]!.distanceMm).toBeCloseTo(2 * scaled05.steps[0]!.distanceMm, 12);

    // 2. Radial assembly: auto picks radial; symmetric bolts tie-break by pathKey
    const { doc: radialDoc, partBounds: radialBounds } = makeRadialAssembly();
    const autoRadial = generateAutoExplodedView(radialDoc, radialBounds);
    expect(autoRadial.id).toBe('auto-radial');
    expect(autoRadial.steps.length).toBe(5);
    expect(autoRadial.steps.every((s) => s.mode === 'radial')).toBe(true);
    // cap-on-axis has radialDist = 0 -> first step, followed by bolt-e, bolt-n, bolt-w (sorted by pathKey), then ring-outer
    expect(autoRadial.steps.map((s) => s.targetPathKeys[0])).toEqual([
      'cap-on-axis',
      'bolt-e',
      'bolt-n',
      'bolt-w',
      'ring-outer',
    ]);
    // Symmetric bolts at identical R=20 get identical distances; outer ring at R=40 gets larger distance
    expect(autoRadial.steps[1]!.distanceMm).toBeCloseTo(autoRadial.steps[2]!.distanceMm, 12);
    expect(autoRadial.steps[2]!.distanceMm).toBeCloseTo(autoRadial.steps[3]!.distanceMm, 12);
    expect(autoRadial.steps[4]!.distanceMm).toBeGreaterThan(autoRadial.steps[1]!.distanceMm);
    // Radial origin anchored at grounded hub [0, 0, 0]
    expect(autoRadial.steps[0]!.radialOriginMm).toEqual([0, 0, 0]);

    // anchorGrounded: false uses assembly centroid as radial origin and includes hub-center
    const unanchoredRadial = generateAutoExplodedView(radialDoc, radialBounds, {
      strategy: 'radial',
      anchorGrounded: false,
    });
    expect(unanchoredRadial.steps.length).toBe(6);
    expect(unanchoredRadial.steps[0]!.radialOriginMm![0]).toBeCloseTo(40 / 6, 12);

    // 3. Axial-Z deterministic pathKey tie-breaking on equal-Z above AND below leaves
    const tieDoc: AssemblyDocument = {
      id: 'asm-tie',
      name: 'Equal-Z Tie Break',
      precisionProfile: 'machining',
      rootAssemblyId: 'root',
      parts: { p: { id: 'p', name: 'Block', material: STEEL } },
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: [
            {
              id: 'anchor',
              name: 'Anchor',
              targetKind: 'part',
              targetId: 'p',
              transform: identitySE3(),
              grounded: true,
              suppressed: false,
              visible: true,
            },
            {
              id: 'top-b',
              name: 'Top B',
              targetKind: 'part',
              targetId: 'p',
              transform: createSE3(identitySE3().rotation, [5, 0, 10]),
              grounded: false,
              suppressed: false,
              visible: true,
            },
            {
              id: 'top-a',
              name: 'Top A',
              targetKind: 'part',
              targetId: 'p',
              transform: createSE3(identitySE3().rotation, [-5, 0, 10]),
              grounded: false,
              suppressed: false,
              visible: true,
            },
            {
              id: 'bot-b',
              name: 'Bot B',
              targetKind: 'part',
              targetId: 'p',
              transform: createSE3(identitySE3().rotation, [5, 0, -10]),
              grounded: false,
              suppressed: false,
              visible: true,
            },
            {
              id: 'bot-a',
              name: 'Bot A',
              targetKind: 'part',
              targetId: 'p',
              transform: createSE3(identitySE3().rotation, [-5, 0, -10]),
              grounded: false,
              suppressed: false,
              visible: true,
            },
          ],
        },
      },
    };
    const tieSpec = generateAutoExplodedView(tieDoc, undefined, { strategy: 'axial-z' });
    expect(tieSpec.steps.map((s) => s.targetPathKeys[0])).toEqual([
      'top-a',
      'top-b',
      'bot-a',
      'bot-b',
    ]);
    expect(tieSpec.steps[0]!.axis).toEqual([0, 0, 1]);
    expect(tieSpec.steps[2]!.axis).toEqual([0, 0, -1]);
    expect(tieSpec.steps[1]!.distanceMm).toBeCloseTo(2 * tieSpec.steps[0]!.distanceMm, 12);
    expect(tieSpec.steps[3]!.distanceMm).toBeCloseTo(2 * tieSpec.steps[2]!.distanceMm, 12);

    // 4. Coincident centroids with no bounds uses fallback diagonal = 10 -> baseSpacing = 3.5
    const coincidentDoc: AssemblyDocument = {
      id: 'asm-coincident',
      name: 'Coincident',
      precisionProfile: 'leather',
      rootAssemblyId: 'root',
      parts: { p: { id: 'p', name: 'Layer', material: STEEL } },
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: [
            {
              id: 'p1',
              name: 'P1',
              targetKind: 'part',
              targetId: 'p',
              transform: identitySE3(),
              grounded: true,
              suppressed: false,
              visible: true,
            },
            {
              id: 'p2',
              name: 'P2',
              targetKind: 'part',
              targetId: 'p',
              transform: identitySE3(),
              grounded: false,
              suppressed: false,
              visible: true,
            },
          ],
        },
      },
    };
    const coincidentSpec = generateAutoExplodedView(coincidentDoc);
    expect(coincidentSpec.id).toBe('auto-radial');
    expect(coincidentSpec.steps.length).toBe(1);
    expect(coincidentSpec.steps[0]!.distanceMm).toBeCloseTo(3.5, 12);

    // 5. Edge cases: single visible part, empty visible parts (all hidden), and all-grounded
    const singlePartDoc: AssemblyDocument = {
      id: 'asm-single',
      name: 'Single Visible',
      precisionProfile: 'machining',
      rootAssemblyId: 'root',
      parts: { p: { id: 'p', name: 'Part', material: STEEL } },
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: [
            {
              id: 'only',
              name: 'Only',
              targetKind: 'part',
              targetId: 'p',
              transform: identitySE3(),
              grounded: false,
              suppressed: false,
              visible: true,
            },
            {
              id: 'hidden-one',
              name: 'Hidden',
              targetKind: 'part',
              targetId: 'p',
              transform: createSE3(identitySE3().rotation, [0, 0, 20]),
              grounded: false,
              suppressed: false,
              visible: false,
            },
          ],
        },
      },
    };
    const singleSpec = generateAutoExplodedView(singlePartDoc);
    expect(singleSpec.steps).toEqual([]);
    expect(singleSpec.id).toBe('auto-auto');
    expect(() => validateExplodedViewSpec(singleSpec)).not.toThrow();

    const allHiddenDoc: AssemblyDocument = {
      ...singlePartDoc,
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: singlePartDoc.assemblies['root']!.children.map((c) => ({
            ...c,
            visible: false,
          })),
        },
      },
    };
    expect(generateAutoExplodedView(allHiddenDoc).steps).toEqual([]);

    const allGroundedDoc: AssemblyDocument = {
      ...coincidentDoc,
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: coincidentDoc.assemblies['root']!.children.map((c) => ({
            ...c,
            grounded: true,
          })),
        },
      },
    };
    const allGroundedSpec = generateAutoExplodedView(allGroundedDoc);
    expect(allGroundedSpec.steps).toEqual([]);
    expect(() => validateExplodedViewSpec(allGroundedSpec)).not.toThrow();

    // 6. Clamping at MAX_EXPLODE_STEP_DISTANCE_MM for giant assemblies
    const giantDoc: AssemblyDocument = {
      id: 'asm-giant',
      name: 'Giant',
      precisionProfile: 'machining',
      rootAssemblyId: 'root',
      parts: { p: { id: 'p', name: 'Beam', material: STEEL } },
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: [
            {
              id: 'g0',
              name: 'G0',
              targetKind: 'part',
              targetId: 'p',
              transform: identitySE3(),
              grounded: true,
              suppressed: false,
              visible: true,
            },
            {
              id: 'g1',
              name: 'G1',
              targetKind: 'part',
              targetId: 'p',
              transform: createSE3(identitySE3().rotation, [0, 0, 4000]),
              grounded: false,
              suppressed: false,
              visible: true,
            },
          ],
        },
      },
    };
    const giantSpec = generateAutoExplodedView(giantDoc, undefined, { spreadFactor: 5 });
    expect(giantSpec.steps[0]!.distanceMm).toBe(MAX_EXPLODE_STEP_DISTANCE_MM);
    expect(() => validateExplodedViewSpec(giantSpec)).not.toThrow();

    // 6b. Exact OBB->AABB world diagonal scaling with 3D-rotated non-cubic partBounds
    const rotObb = eulerXYZToRotationMatrix(0.4, 0.5, 0.6);
    const obbDoc: AssemblyDocument = {
      id: 'asm-obb',
      name: 'Rotated OBB Bounds',
      precisionProfile: 'machining',
      rootAssemblyId: 'root',
      parts: {
        boxA: { id: 'boxA', name: 'Box A', material: STEEL },
        boxB: { id: 'boxB', name: 'Box B', material: BRASS },
      },
      assemblies: {
        root: {
          id: 'root',
          name: 'Root',
          children: [
            {
              id: 'a',
              name: 'A',
              targetKind: 'part',
              targetId: 'boxA',
              transform: createSE3(rotObb, [0, 0, 0]),
              grounded: true,
              suppressed: false,
              visible: true,
            },
            {
              id: 'b',
              name: 'B',
              targetKind: 'part',
              targetId: 'boxB',
              transform: createSE3(rotObb, [0, 0, 10]),
              grounded: false,
              suppressed: false,
              visible: true,
            },
          ],
        },
      },
    };
    const obbBounds: Record<PartDefinitionId, BoundingBox> = {
      boxA: makeBox(-2, -6, -10, 6, 10, 14), // half-extents [4, 8, 12], center [2, 2, 2]
      boxB: makeBox(-1, -3, -5, 3, 5, 7), // half-extents [2, 4, 6], center [1, 1, 1]
    };
    const obbSpec = generateAutoExplodedView(obbDoc, obbBounds, {
      strategy: 'axial-z',
      spreadFactor: 0.5,
    });
    const r = rotObb;
    const ca = [
      r[0]! * 2 + r[1]! * 2 + r[2]! * 2,
      r[3]! * 2 + r[4]! * 2 + r[5]! * 2,
      r[6]! * 2 + r[7]! * 2 + r[8]! * 2,
    ];
    const ha = [
      Math.abs(r[0]!) * 4 + Math.abs(r[1]!) * 8 + Math.abs(r[2]!) * 12,
      Math.abs(r[3]!) * 4 + Math.abs(r[4]!) * 8 + Math.abs(r[5]!) * 12,
      Math.abs(r[6]!) * 4 + Math.abs(r[7]!) * 8 + Math.abs(r[8]!) * 12,
    ];
    const cb = [
      r[0]! * 1 + r[1]! * 1 + r[2]! * 1,
      r[3]! * 1 + r[4]! * 1 + r[5]! * 1,
      r[6]! * 1 + r[7]! * 1 + r[8]! * 1 + 10,
    ];
    const hb = [
      Math.abs(r[0]!) * 2 + Math.abs(r[1]!) * 4 + Math.abs(r[2]!) * 6,
      Math.abs(r[3]!) * 2 + Math.abs(r[4]!) * 4 + Math.abs(r[5]!) * 6,
      Math.abs(r[6]!) * 2 + Math.abs(r[7]!) * 4 + Math.abs(r[8]!) * 6,
    ];
    const expDiag = Math.hypot(
      Math.max(ca[0]! + ha[0]!, cb[0]! + hb[0]!) - Math.min(ca[0]! - ha[0]!, cb[0]! - hb[0]!),
      Math.max(ca[1]! + ha[1]!, cb[1]! + hb[1]!) - Math.min(ca[1]! - ha[1]!, cb[1]! - hb[1]!),
      Math.max(ca[2]! + ha[2]!, cb[2]! + hb[2]!) - Math.min(ca[2]! - ha[2]!, cb[2]! - hb[2]!),
    );
    expect(Math.abs(obbSpec.steps[0]!.distanceMm - expDiag * 0.5)).toBeLessThanOrEqual(1e-12);

    // 7. Invalid AutoExplodeOptions rejected with RangeError
    expect(() => generateAutoExplodedView(stackDoc, undefined, { spreadFactor: 0 })).toThrow(RangeError);
    expect(() => generateAutoExplodedView(stackDoc, undefined, { spreadFactor: -0.2 })).toThrow(RangeError);
    expect(() => generateAutoExplodedView(stackDoc, undefined, { spreadFactor: 5.01 })).toThrow(RangeError);
    expect(() => generateAutoExplodedView(stackDoc, undefined, { spreadFactor: Number.NaN })).toThrow(RangeError);
    expect(() => generateAutoExplodedView(stackDoc, undefined, { spreadFactor: Number.POSITIVE_INFINITY })).toThrow(RangeError);
    expect(() =>
      generateAutoExplodedView(stackDoc, undefined, {
        strategy: 'diagonal' as unknown as 'auto',
      }),
    ).toThrow(RangeError);
  });

  it('proves adversarial non-destructive zero-leakage at factor = 1.0 on a deeply frozen AssemblyDocument (H10-T4)', () => {
    const { doc, partBounds } = makeStackAssembly();
    const frozenDoc = deepFreezeDocument(doc);

    const partMassProps: Record<PartDefinitionId, PartMassProperties> = {
      plate: {
        partDefinitionId: 'plate',
        volumeMm3: 3600,
        surfaceAreaMm2: 2040,
        densityGPerCm3: 8.5,
        massGrams: 30.6,
        centerOfMassMm: [0, 0, 0],
        inertiaTensorGmm2: [500, 0, 0, 0, 500, 0, 0, 0, 950],
      },
      gear: {
        partDefinitionId: 'gear',
        volumeMm3: 768,
        surfaceAreaMm2: 608,
        densityGPerCm3: 8.0,
        massGrams: 6.144,
        centerOfMassMm: [2, 2, 2],
        inertiaTensorGmm2: [80, 0, 0, 0, 95, 0, 0, 0, 150],
      },
      bridge: {
        partDefinitionId: 'bridge',
        volumeMm3: 1920,
        surfaceAreaMm2: 1136,
        densityGPerCm3: 8.5,
        massGrams: 16.32,
        centerOfMassMm: [0, 0, 1],
        inertiaTensorGmm2: [210, 0, 0, 0, 260, 0, 0, 0, 420],
      },
    };

    const partBomMetrics: Record<PartDefinitionId, PartBomMetrics> = {
      plate: { unitMassGrams: 30.6, boundingBoxMm: partBounds['plate']!, massProperties: partMassProps['plate'] },
      gear: { unitMassGrams: 6.144, boundingBoxMm: partBounds['gear']!, massProperties: partMassProps['gear'] },
      bridge: { unitMassGrams: 16.32, boundingBoxMm: partBounds['bridge']!, massProperties: partMassProps['bridge'] },
    };

    // Snapshot canonical baselines BEFORE explosion
    const jsonBefore = serializeAssemblyDocument(frozenDoc);
    const massBefore = computeAssemblyMassProperties(frozenDoc, partMassProps);
    const bomBefore = extractAssemblyBom(frozenDoc, partBomMetrics);
    const flattenedBefore = flattenAssemblyInstances(frozenDoc);

    // Generate & evaluate full explosion (factor = 1.0) on the frozen document
    const autoSpec = generateAutoExplodedView(frozenDoc, partBounds, { strategy: 'auto' });
    expect(autoSpec.factor).toBe(1);
    const exploded = evaluateExplodedView(frozenDoc, autoSpec, partBounds);
    expect(exploded.maxDisplacementMm).toBeGreaterThan(10);
    expect(exploded.traceSegmentsMm.length).toBeGreaterThan(0);

    // Re-snapshot AFTER explosion -> MUST be strictly bit-identical / 0.000000 delta
    const jsonAfter = serializeAssemblyDocument(frozenDoc);
    const massAfter = computeAssemblyMassProperties(frozenDoc, partMassProps);
    const bomAfter = extractAssemblyBom(frozenDoc, partBomMetrics);
    const flattenedAfter = flattenAssemblyInstances(frozenDoc);

    expect(jsonAfter).toBe(jsonBefore);

    expect(massAfter.volumeMm3 - massBefore.volumeMm3).toBe(0);
    expect(massAfter.surfaceAreaMm2 - massBefore.surfaceAreaMm2).toBe(0);
    expect(massAfter.massGrams - massBefore.massGrams).toBe(0);
    for (let i = 0; i < 3; i += 1) {
      expect(massAfter.centerOfMassMm[i]! - massBefore.centerOfMassMm[i]!).toBe(0);
    }
    for (let i = 0; i < 9; i += 1) {
      expect(massAfter.inertiaTensorGmm2[i]! - massBefore.inertiaTensorGmm2[i]!).toBe(0);
    }

    expect(bomAfter).toEqual(bomBefore);

    expect(flattenedAfter.length).toBe(flattenedBefore.length);
    for (let i = 0; i < flattenedBefore.length; i += 1) {
      expect(flattenedAfter[i]!.pathKey).toBe(flattenedBefore[i]!.pathKey);
      for (let k = 0; k < 12; k += 1) {
        expect(flattenedAfter[i]!.worldMatrix3x4[k]).toBe(flattenedBefore[i]!.worldMatrix3x4[k]);
      }
    }
  });

  it('rejects every invalid ExplodedViewSpecV1 field with structured RangeError and preserves boundary values', () => {
    const validStep = {
      id: 's1',
      label: 'Step 1',
      targetPathKeys: ['a/b'],
      mode: 'linear' as const,
      axis: [0, 0, 1] as Vec3,
      distanceMm: 20,
    };

    const validSpec: ExplodedViewSpecV1 = {
      schemaVersion: EXPLODED_VIEW_SCHEMA_VERSION,
      id: 'valid-spec',
      name: 'Valid Spec',
      factor: 0.5,
      showTraceLines: true,
      steps: [validStep],
    };

    // Boundary pass checks: factor = 0 & 1, distanceMm = 0 & 5000, empty steps
    expect(() => validateExplodedViewSpec(validSpec)).not.toThrow();
    expect(() => validateExplodedViewSpec({ ...validSpec, factor: 0 })).not.toThrow();
    expect(() => validateExplodedViewSpec({ ...validSpec, factor: 1 })).not.toThrow();
    expect(() => validateExplodedViewSpec({ ...validSpec, steps: [] })).not.toThrow();
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, distanceMm: 0 }],
      }),
    ).not.toThrow();
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, distanceMm: MAX_EXPLODE_STEP_DISTANCE_MM }],
      }),
    ).not.toThrow();

    // Top-level negative controls
    expect(() => validateExplodedViewSpec(null as unknown as ExplodedViewSpecV1)).toThrow(/object/i);
    expect(() => validateExplodedViewSpec([] as unknown as ExplodedViewSpecV1)).toThrow(/object/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        schemaVersion: '2.0.0' as unknown as '1.0.0',
      }),
    ).toThrow(/schemaVersion/i);
    expect(() => validateExplodedViewSpec({ ...validSpec, id: '' })).toThrow(/\.id/i);
    expect(() => validateExplodedViewSpec({ ...validSpec, id: '   ' })).toThrow(/\.id/i);
    expect(() => validateExplodedViewSpec({ ...validSpec, name: '' })).toThrow(/\.name/i);
    expect(() => validateExplodedViewSpec({ ...validSpec, name: ' \t ' })).toThrow(/\.name/i);
    expect(() => validateExplodedViewSpec({ ...validSpec, factor: Number.NaN })).toThrow(/factor/i);
    expect(() => validateExplodedViewSpec({ ...validSpec, factor: Number.POSITIVE_INFINITY })).toThrow(/factor/i);
    expect(() => validateExplodedViewSpec({ ...validSpec, factor: -0.01 })).toThrow(/factor/i);
    expect(() => validateExplodedViewSpec({ ...validSpec, factor: 1.01 })).toThrow(/factor/i);
    expect(() =>
      validateExplodedViewSpec({ ...validSpec, factor: '0.5' as unknown as number }),
    ).toThrow(/factor/i);
    expect(() =>
      validateExplodedViewSpec({ ...validSpec, showTraceLines: 1 as unknown as boolean }),
    ).toThrow(/showTraceLines/i);
    expect(() =>
      validateExplodedViewSpec({ ...validSpec, steps: null as unknown as [] }),
    ).toThrow(/steps/i);

    // Per-step negative controls
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [null as unknown as typeof validStep],
      }),
    ).toThrow(/steps\[0\]/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, id: '   ' }],
      }),
    ).toThrow(/steps\[0\]\.id/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [validStep, { ...validStep, label: 'Dup' }],
      }),
    ).toThrow(/Duplicate/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, label: '  ' }],
      }),
    ).toThrow(/steps\[0\]\.label/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, mode: 'spiral' as unknown as 'linear' }],
      }),
    ).toThrow(/mode/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, targetPathKeys: [] }],
      }),
    ).toThrow(/targetPathKeys/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, targetPathKeys: ['ok', '  '] }],
      }),
    ).toThrow(/targetPathKeys\[1\]/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, distanceMm: -1 }],
      }),
    ).toThrow(/distanceMm/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, distanceMm: 5000.1 }],
      }),
    ).toThrow(/distanceMm/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, distanceMm: Number.NaN }],
      }),
    ).toThrow(/distanceMm/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, distanceMm: Number.POSITIVE_INFINITY }],
      }),
    ).toThrow(/distanceMm/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, axis: [0, 0, 0] }],
      }),
    ).toThrow(/non-zero/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, axis: [1e-10, 0, 0] }],
      }),
    ).toThrow(/non-zero/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, axis: [Number.NaN, 0, 1] }],
      }),
    ).toThrow(/finite/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, axis: [0, Number.POSITIVE_INFINITY, 1] }],
      }),
    ).toThrow(/finite/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, axis: [1, 0] as unknown as Vec3 }],
      }),
    ).toThrow(/3-element/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, radialOriginMm: [0, Number.NaN, 0] }],
      }),
    ).toThrow(/radialOriginMm/i);
    expect(() =>
      validateExplodedViewSpec({
        ...validSpec,
        steps: [{ ...validStep, radialOriginMm: [1, 2] as unknown as Vec3 }],
      }),
    ).toThrow(/radialOriginMm/i);
  });

  it('serializes and deserializes canonical K-08 sorted-key JSON with -0 normalization and strict error handling', () => {
    const specWithNegZeros: ExplodedViewSpecV1 = {
      schemaVersion: EXPLODED_VIEW_SCHEMA_VERSION,
      id: 'codec-test',
      name: 'Codec Round Trip',
      factor: -0,
      showTraceLines: false,
      steps: [
        {
          id: 'lin-1',
          label: 'Linear Step',
          targetPathKeys: ['root/a'],
          mode: 'linear',
          axis: [-0, 1, -0],
          distanceMm: -0,
        },
        {
          id: 'rad-2',
          label: 'Radial Step',
          targetPathKeys: ['root/b', 'root/c'],
          mode: 'radial',
          axis: [0, 0, 1],
          distanceMm: 42.5,
          radialOriginMm: [-0, -0, 10],
        },
      ],
    };

    const json = serializeExplodedViewSpec(specWithNegZeros);
    expect(json).not.toContain('-0');

    // Verify top-level and step-level keys are strictly sorted alphabetically (K-08)
    const parsedRaw = JSON.parse(json) as Record<string, unknown>;
    expect(Object.keys(parsedRaw)).toEqual([
      'factor',
      'id',
      'name',
      'schemaVersion',
      'showTraceLines',
      'steps',
    ]);
    const rawSteps = parsedRaw['steps'] as Record<string, unknown>[];
    expect(Object.keys(rawSteps[0]!)).toEqual([
      'axis',
      'distanceMm',
      'id',
      'label',
      'mode',
      'targetPathKeys',
    ]);
    expect(Object.keys(rawSteps[1]!)).toEqual([
      'axis',
      'distanceMm',
      'id',
      'label',
      'mode',
      'radialOriginMm',
      'targetPathKeys',
    ]);

    const restored = deserializeExplodedViewSpec(json);
    expect(Object.is(restored.factor, -0)).toBe(false);
    expect(restored.factor).toBe(0);
    expect(Object.is(restored.steps[0]!.distanceMm, -0)).toBe(false);
    expect(Object.is(restored.steps[0]!.axis[0], -0)).toBe(false);
    expect(Object.is(restored.steps[1]!.radialOriginMm![0], -0)).toBe(false);
    expect(restored.steps[0]!.radialOriginMm).toBeUndefined();
    expect(restored.steps[1]!.radialOriginMm).toEqual([0, 0, 10]);
    expect(serializeExplodedViewSpec(restored)).toBe(json);

    // Deserializing raw JSON containing literal "-0" also normalizes to +0
    const rawWithNegZero = json.replace('"factor": 0', '"factor": -0');
    const restoredNeg = deserializeExplodedViewSpec(rawWithNegZero);
    expect(Object.is(restoredNeg.factor, -0)).toBe(false);

    // Invalid spec rejected before serializing
    expect(() =>
      serializeExplodedViewSpec({ ...specWithNegZeros, factor: 2 }),
    ).toThrow(/factor/i);

    // Malformed / invalid JSON throws RangeError with specific diagnostics
    expect(() => deserializeExplodedViewSpec('{not valid json')).toThrow(/Failed to parse/i);
    expect(() => deserializeExplodedViewSpec('[]')).toThrow(/JSON root must be an object/i);
    expect(() => deserializeExplodedViewSpec('null')).toThrow(/JSON root must be an object/i);
    expect(() => deserializeExplodedViewSpec('42')).toThrow(/JSON root must be an object/i);
    expect(() =>
      deserializeExplodedViewSpec(JSON.stringify({ schemaVersion: '9.9.9' })),
    ).toThrow(/schemaVersion/i);
  });
});
