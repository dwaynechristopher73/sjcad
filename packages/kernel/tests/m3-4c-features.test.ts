import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '../src/adapter/occt-wasm-kernel.js';
import type { BRepKernel, ShapeId, Vec3 } from '../src/port/brep-kernel.js';
import { resolveOriginPlaneFrame, type SketchPlaneFrame } from '../src/sketch/sketch-schema.js';
import type { SketchProfileRegion } from '../src/sketch/profile-extractor.js';
import { TopologyOperationError } from '../src/topology/topology-naming.js';
import {
  buildAdvancedExtrude,
  buildDraftFeature,
  buildHoleFeature,
  buildMoveCopyBodyFeature,
  buildRibFeature,
  buildScaleBodyFeature,
  buildSplitBodyFeature,
  CASTING_DRAFT_PRESETS_RAD,
  extractHoleDroMetadata,
  ISO_METRIC_THREADS,
} from '../src/features/index.js';

function assertZeroLeaks(kernel: BRepKernel): void {
  expect(kernel.getActiveShapeCount()).toBe(0);
  expect(kernel.getWasmShapeCount()).toBe(0);
}

function makeRectRegion(
  x0: number,
  y0: number,
  width: number,
  height: number,
  prefix = 'r',
): SketchProfileRegion {
  const p0: readonly [number, number] = [x0, y0];
  const p1: readonly [number, number] = [x0 + width, y0];
  const p2: readonly [number, number] = [x0 + width, y0 + height];
  const p3: readonly [number, number] = [x0, y0 + height];
  return {
    id: `${prefix}-region`,
    outerLoop: {
      id: `${prefix}-outer`,
      segments: [
        { kind: 'line', sourceEntityId: `${prefix}-l0`, start: p0, end: p1 },
        { kind: 'line', sourceEntityId: `${prefix}-l1`, start: p1, end: p2 },
        { kind: 'line', sourceEntityId: `${prefix}-l2`, start: p2, end: p3 },
        { kind: 'line', sourceEntityId: `${prefix}-l3`, start: p3, end: p0 },
      ],
      signedArea: width * height,
      boundingBox2D: { min: p0, max: p2 },
    },
    holeLoops: [],
    area: width * height,
    depth: 0,
  };
}

function makeCircleRegion(radius: number, cx = 0, cy = 0, prefix = 'c'): SketchProfileRegion {
  const area = Math.PI * radius * radius;
  return {
    id: `${prefix}-region`,
    outerLoop: {
      id: `${prefix}-outer`,
      segments: [{ kind: 'circle', sourceEntityId: `${prefix}-c0`, center: [cx, cy], radius, ccw: true }],
      signedArea: area,
      boundingBox2D: { min: [cx - radius, cy - radius], max: [cx + radius, cy + radius] },
    },
    holeLoops: [],
    area,
    depth: 0,
  };
}

const XY_FRAME = resolveOriginPlaneFrame('XY');
const GCODE_TOKEN_PATTERN = /\bG(?:0?[0-3]|1[7-9]|2[01]|28|4[0-9]|5[3-9]|7[0-6]|8[0-9]|9[0-9])\b/;

describe('M3.4c-BREP — Headless Feature Builders (Hole/Thread, Draft, Rib, Advanced Extrude, Body Ops)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  });

  afterEach(() => {
    assertZeroLeaks(kernel);
  });

  afterAll(() => {
    assertZeroLeaks(kernel);
    kernel.dispose();
  });

  // -------------------------------------------------------------------------
  // 1. Hole & Thread Builder (G-03, OR-04)
  // -------------------------------------------------------------------------
  describe('Hole & Thread Feature Builder (G-03, OR-04)', () => {
    it('builds simple blind & through holes with exact analytical volume and K-11 validity', () => {
      const plate = kernel.createBox({ width: 40, depth: 30, height: 10 });
      try {
        // Blind hole Ø6 mm x 6 mm deep from top face Z=10 downward (-Z)
        const blind = buildHoleFeature(kernel, plate, {
          kind: 'simple',
          origin: [10, 15, 10],
          axis: [0, 0, -1],
          diameterMm: 6,
          depthMm: 6,
        });
        try {
          expect(kernel.isValidShape(blind.shapeId)).toBe(true);
          expect(blind.through).toBe(false);
          expect(blind.effectiveDepthMm).toBeCloseTo(6, 9);
          const expectedBlindVol = 40 * 30 * 10 - Math.PI * 3 * 3 * 6;
          expect(Math.abs(kernel.getVolume(blind.shapeId) - expectedBlindVol) / expectedBlindVol).toBeLessThan(1e-6);

          // Through hole Ø8 mm at [28, 15, 10]
          const thru = buildHoleFeature(kernel, blind.shapeId, {
            kind: 'simple',
            origin: [28, 15, 10],
            axis: [0, 0, -1],
            diameterMm: 8,
            through: true,
          });
          try {
            expect(kernel.isValidShape(thru.shapeId)).toBe(true);
            expect(thru.through).toBe(true);
            const expectedThruVol = expectedBlindVol - Math.PI * 4 * 4 * 10;
            expect(Math.abs(kernel.getVolume(thru.shapeId) - expectedThruVol) / expectedThruVol).toBeLessThan(1e-6);
          } finally {
            kernel.releaseShape(thru.shapeId);
          }
        } finally {
          kernel.releaseShape(blind.shapeId);
        }
      } finally {
        kernel.releaseShape(plate);
      }
    });

    it('builds counterbore and countersink holes matching closed-form volumes', () => {
      const block = kernel.createBox({ width: 50, depth: 30, height: 12 });
      try {
        // Counterbore: Ø5 through bore, Ø10 x 4 mm counterbore pocket
        const cb = buildHoleFeature(kernel, block, {
          kind: 'counterbore',
          origin: [15, 15, 12],
          axis: [0, 0, -1],
          diameterMm: 5,
          through: true,
          counterbore: { diameterMm: 10, depthMm: 4 },
        });
        try {
          expect(kernel.isValidShape(cb.shapeId)).toBe(true);
          const expectedCbVol =
            50 * 30 * 12 - (Math.PI * 5 * 5 * 4 + Math.PI * 2.5 * 2.5 * 8);
          expect(Math.abs(kernel.getVolume(cb.shapeId) - expectedCbVol) / expectedCbVol).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(cb.shapeId);
        }

        // Countersink: Ø4 through bore, Ø10 x 90° countersink (cone depth = (10-4)/2 = 3 mm)
        const cs = buildHoleFeature(kernel, block, {
          kind: 'countersink',
          origin: [35, 15, 12],
          axis: [0, 0, -1],
          diameterMm: 4,
          through: true,
          countersink: { diameterMm: 10, angleRad: Math.PI / 2 },
        });
        try {
          expect(kernel.isValidShape(cs.shapeId)).toBe(true);
          const r1 = 5;
          const r2 = 2;
          const hCone = 3;
          const coneVol = (Math.PI * hCone / 3) * (r1 * r1 + r2 * r2 + r1 * r2);
          const boreVol = Math.PI * r2 * r2 * (12 - hCone);
          const expectedCsVol = 50 * 30 * 12 - (coneVol + boreVol);
          expect(Math.abs(kernel.getVolume(cs.shapeId) - expectedCsVol) / expectedCsVol).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(cs.shapeId);
        }
      } finally {
        kernel.releaseShape(block);
      }
    });

    it('builds cosmetic & modeled ISO metric threads (RH & LH) and emits OR-04 DRO metadata', () => {
      const block = kernel.createBox({ width: 30, depth: 30, height: 12 });
      try {
        // Cosmetic M5x0.8 tapped hole: uses exact tap-drill Ø4.2 mm bore + full metadata
        const cosmeticSpec = {
          kind: 'simple' as const,
          origin: [15, 15, 12] as Vec3,
          axis: [0, 0, -1] as Vec3,
          diameterMm: 5,
          depthMm: 8,
          threadSpec: { mode: 'cosmetic' as const, designation: 'M5' as const },
          xcafFaceName: 'FACE_M5_TAP_1',
          notes: 'Tap with spiral-point M5x0.8',
        };
        const cosmetic = buildHoleFeature(kernel, block, cosmeticSpec);
        try {
          expect(kernel.isValidShape(cosmetic.shapeId)).toBe(true);
          expect(cosmetic.effectiveBoreDiameterMm).toBe(ISO_METRIC_THREADS.M5.tapDrillDiameterMm);
          expect(cosmetic.threadMetadata?.designation).toBe('M5x0.8');
          expect(cosmetic.threadMetadata?.pitchMm).toBe(0.8);
          const tapR = 4.2 / 2;
          const expectedCosmeticVol = 30 * 30 * 12 - Math.PI * tapR * tapR * 8;
          expect(
            Math.abs(kernel.getVolume(cosmetic.shapeId) - expectedCosmeticVol) / expectedCosmeticVol,
          ).toBeLessThan(1e-6);

          // OR-04 DRO metadata check (structurally compatible with DroHoleInput, 0 G-code tokens)
          const dro = extractHoleDroMetadata(cosmeticSpec, 'H-01', cosmetic.effectiveDepthMm);
          expect(dro).toEqual({
            holeId: 'H-01',
            worldPositionMm: [15, 15],
            diameterMm: 4.2,
            depthMm: 8,
            through: false,
            callout: 'Drill Ø4.2 mm + Tap M5x0.8',
            xcafFaceName: 'FACE_M5_TAP_1',
            notes: 'Tap with spiral-point M5x0.8',
          });
          expect(GCODE_TOKEN_PATTERN.test(dro.callout)).toBe(false);
        } finally {
          kernel.releaseShape(cosmetic.shapeId);
        }

        // Modeled M8x1.25 right-handed thread removes strictly more material than cosmetic bore alone
        const modeledRh = buildHoleFeature(kernel, block, {
          kind: 'simple',
          origin: [15, 15, 12],
          axis: [0, 0, -1],
          diameterMm: 6.8,
          depthMm: 8,
          threadSpec: { mode: 'modeled', designation: 'M8', threadDepthMm: 6 },
        });
        try {
          expect(kernel.isValidShape(modeledRh.shapeId)).toBe(true);
          const bareBoreVol = 30 * 30 * 12 - Math.PI * 3.4 * 3.4 * 8;
          const modeledVol = kernel.getVolume(modeledRh.shapeId);
          expect(modeledVol).toBeLessThan(bareBoreVol - 5);
          expect(modeledVol).toBeGreaterThan(30 * 30 * 12 - Math.PI * 4 * 4 * 8);
          expect(kernel.getFaceDescriptors(modeledRh.shapeId).length).toBeGreaterThan(10);
        } finally {
          kernel.releaseShape(modeledRh.shapeId);
        }

        // Modeled left-handed custom thread (M6x1.0 LH)
        const modeledLh = buildHoleFeature(kernel, block, {
          kind: 'simple',
          origin: [15, 15, 12],
          axis: [0, 0, -1],
          diameterMm: 5.0,
          depthMm: 7,
          threadSpec: {
            mode: 'modeled',
            majorDiameterMm: 6.0,
            pitchMm: 1.0,
            threadDepthMm: 5,
            leftHanded: true,
          },
        });
        try {
          expect(kernel.isValidShape(modeledLh.shapeId)).toBe(true);
          expect(modeledLh.threadMetadata?.leftHanded).toBe(true);
          const bareBoreVol = 30 * 30 * 12 - Math.PI * 2.5 * 2.5 * 7;
          expect(kernel.getVolume(modeledLh.shapeId)).toBeLessThan(bareBoreVol - 2);
        } finally {
          kernel.releaseShape(modeledLh.shapeId);
        }
      } finally {
        kernel.releaseShape(block);
      }
    });
  });

  // -------------------------------------------------------------------------
  // 2. Draft Builder (OR-03)
  // -------------------------------------------------------------------------
  describe('Draft Feature Builder (OR-03)', () => {
    it('drafts all 4 vertical walls of a cast pattern block with exact frustum volume', () => {
      const w = 20;
      const d = 20;
      const h = 10;
      const box = kernel.createBox({ width: w, depth: d, height: h });
      try {
        const faces = kernel.getFaceDescriptors(box);
        const sideFaceIndices = faces
          .filter((f) => Math.abs(f.normal[2]) < 0.1)
          .map((f) => f.faceIndex);
        expect(sideFaceIndices.length).toBe(4);

        const angleRad = CASTING_DRAFT_PRESETS_RAD.investmentBrassHardware; // 2 deg
        const drafted = buildDraftFeature(kernel, box, {
          faceIndices: sideFaceIndices,
          angleRad,
          pullDirection: [0, 0, 1],
          neutralPlane: { origin: [0, 0, 0], normal: [0, 0, 1] },
        });
        try {
          expect(kernel.isValidShape(drafted.shapeId)).toBe(true);
          expect(drafted.draftedFaceCount).toBe(4);
          // Positive draft removes material toward +Z: top side shrinks by 2 * h * tan(angle).
          const wTop = w - 2 * h * Math.tan(angleRad);
          const expectedVol = (h / 3) * (w * d + wTop * wTop + Math.sqrt(w * d * wTop * wTop));
          expect(Math.abs(drafted.volumeMm3 - expectedVol) / expectedVol).toBeLessThan(1e-6);

          // Verify drafted side faces are tilted by exactly angleRad from vertical.
          const draftedFaces = kernel.getFaceDescriptors(drafted.shapeId);
          const tiltedSides = draftedFaces.filter(
            (f) => Math.abs(f.normal[2]) > 0.01 && Math.abs(f.normal[2]) < 0.9,
          );
          expect(tiltedSides.length).toBe(4);
          for (const f of tiltedSides) {
            expect(Math.abs(f.normal[2] - Math.sin(angleRad))).toBeLessThan(1e-6);
          }
        } finally {
          kernel.releaseShape(drafted.shapeId);
        }
      } finally {
        kernel.releaseShape(box);
      }
    });

    it('supports per-face differential draft angles cleanly', () => {
      const box = kernel.createBox({ width: 24, depth: 16, height: 10 });
      try {
        const faces = kernel.getFaceDescriptors(box);
        const xMaxFace = faces.find((f) => f.normal[0] > 0.9)!;
        const xMinFace = faces.find((f) => f.normal[0] < -0.9)!;

        const a1 = (2 * Math.PI) / 180;
        const a2 = (5 * Math.PI) / 180;
        const drafted = buildDraftFeature(kernel, box, {
          faceIndices: [xMaxFace.faceIndex, xMinFace.faceIndex],
          angleRad: [a1, a2],
          pullDirection: [0, 0, 1],
          neutralPlane: { origin: [0, 0, 0], normal: [0, 0, 1] },
        });
        try {
          expect(kernel.isValidShape(drafted.shapeId)).toBe(true);
          const wTop = 24 - 10 * Math.tan(a1) - 10 * Math.tan(a2);
          const expectedVol = 0.5 * (24 + wTop) * 10 * 16;
          expect(Math.abs(drafted.volumeMm3 - expectedVol) / expectedVol).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(drafted.shapeId);
        }
      } finally {
        kernel.releaseShape(box);
      }
    });
  });

  // -------------------------------------------------------------------------
  // 3. Rib Builder (G-03)
  // -------------------------------------------------------------------------
  describe('Rib Feature Builder (G-03)', () => {
    it('builds normal-direction straight and L-chain ribs (both/left/right) fused to base plate', () => {
      const plate = kernel.createBox({ width: 40, depth: 40, height: 4 });
      try {
        const topFrame: SketchPlaneFrame = {
          origin: [0, 0, 4],
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
          normal: [0, 0, 1],
        };

        // Straight rib length 20, thickness 2, height 8 -> added volume = 20 * 2 * 8 = 320 mm^3
        const straightRib = buildRibFeature(kernel, plate, {
          frame: topFrame,
          points2D: [
            [10, 20],
            [30, 20],
          ],
          thicknessMm: 2,
          side: 'both',
          direction: 'normal',
          depthMm: 8,
        });
        try {
          expect(kernel.isValidShape(straightRib.shapeId)).toBe(true);
          expect(Math.abs(straightRib.addedVolumeMm3 - 320) / 320).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(straightRib.shapeId);
        }

        // L-shaped open chain rib on 'left' side
        const lRib = buildRibFeature(kernel, plate, {
          frame: topFrame,
          points2D: [
            [8, 8],
            [28, 8],
            [28, 28],
          ],
          thicknessMm: 2,
          side: 'left',
          direction: 'normal',
          depthMm: 6,
          joinType: 'intersection',
        });
        try {
          expect(kernel.isValidShape(lRib.shapeId)).toBe(true);
          // L-shape on left (inward) side: 20x2 + 18x2 = 76 mm^2 * 6 mm = 456 mm^3
          expect(Math.abs(lRib.addedVolumeMm3 - 456) / 456).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(lRib.shapeId);
        }
      } finally {
        kernel.releaseShape(plate);
      }
    });

    it('builds a parallel triangular stiffener web rib on an L-bracket', () => {
      const floor = kernel.createBox({ width: 30, depth: 20, height: 4 });
      const wall = kernel.createBox({ width: 4, depth: 20, height: 24 });
      let bracket: ShapeId | null = null;
      try {
        bracket = kernel.booleanFuse(floor, [wall], 1e-4);
        // Mid-plane XZ at y = 10; diagonal open rib line from (4, 20) to (20, 4) in XZ coords
        const midXzFrame: SketchPlaneFrame = {
          origin: [0, 10, 0],
          xAxis: [1, 0, 0],
          yAxis: [0, 0, 1],
          normal: [0, -1, 0],
        };
        const rib = buildRibFeature(kernel, bracket, {
          frame: midXzFrame,
          points2D: [
            [4, 20],
            [20, 4],
          ],
          thicknessMm: 3,
          side: 'both',
          direction: 'parallel',
        });
        try {
          expect(kernel.isValidShape(rib.shapeId)).toBe(true);
          // Triangle between (4,4), (4,20), (20,4): area = 0.5 * 16 * 16 = 128 mm^2 * 3 mm = 384 mm^3
          expect(Math.abs(rib.addedVolumeMm3 - 384) / 384).toBeLessThan(1e-5);
        } finally {
          kernel.releaseShape(rib.shapeId);
        }
      } finally {
        if (bracket !== null) kernel.releaseShape(bracket);
        kernel.releaseShape(wall);
        kernel.releaseShape(floor);
      }
    });
  });

  // -------------------------------------------------------------------------
  // 4. Advanced Extrude Builder — All 5 Modes (G-03)
  // -------------------------------------------------------------------------
  describe('Advanced Extrude Builder — All 5 Capabilities (G-03)', () => {
    it('supports upToFace (planar parallel, planar tilted, and curved cylindrical face)', () => {
      // 4a. Planar parallel upToFace
      const stopBlock = kernel.createBox({ width: 30, depth: 30, height: 6, origin: [0, 0, 14] });
      try {
        const bottomFace = kernel
          .getPlanarFaces(stopBlock)
          .find((f) => f.frame.normal[2] < -0.9)!;
        const res = buildAdvancedExtrude(kernel, {
          frame: XY_FRAME,
          region: makeRectRegion(5, 5, 10, 10, 'u2f-p'),
          extent: { kind: 'upToFace', targetShapeId: stopBlock, targetFaceIndex: bottomFace.faceIndex },
          operation: 'new',
        });
        try {
          expect(kernel.isValidShape(res.shapeId)).toBe(true);
          expect(Math.abs(res.volumeMm3 - 10 * 10 * 14) / 1400).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(res.shapeId);
        }
      } finally {
        kernel.releaseShape(stopBlock);
      }

      // 4b. Planar tilted upToFace (15 deg tilted target block face about (0,0,15))
      const rawBlock = kernel.createBox({ width: 30, depth: 30, height: 10, origin: [-15, -15, 15] });
      let tiltedBlock: ShapeId | null = null;
      try {
        const tiltRad = (15 * Math.PI) / 180;
        tiltedBlock = kernel.rotateShape(rawBlock, [0, 0, 15], [0, 1, 0], tiltRad);
        const targetFace = kernel
          .getPlanarFaces(tiltedBlock)
          .find((f) => f.frame.normal[2] < -0.9)!;
        const tn = targetFace.frame.normal;
        const to = targetFace.frame.origin;

        // Centered [-4..4] x [-4..4] prism: verify exact tilted top cap normal, bbox.max[2], and volume
        const centered = buildAdvancedExtrude(kernel, {
          frame: XY_FRAME,
          region: makeRectRegion(-4, -4, 8, 8, 'u2f-tilt'),
          extent: { kind: 'upToFace', targetShapeId: tiltedBlock, targetFaceIndex: targetFace.faceIndex },
          operation: 'new',
        });
        try {
          expect(kernel.isValidShape(centered.shapeId)).toBe(true);
          expect(Math.abs(centered.volumeMm3 - 960) / 960).toBeLessThan(1e-6);

          // Top cap face must be tilted flush with targetFace (NOT flat [0, 0, 1])!
          const topCap = kernel
            .getPlanarFaces(centered.shapeId)
            .find((f) => f.frame.normal[2] > 0.5)!;
          const normalAlign = Math.abs(
            topCap.frame.normal[0] * tn[0] +
              topCap.frame.normal[1] * tn[1] +
              topCap.frame.normal[2] * tn[2],
          );
          expect(normalAlign).toBeGreaterThan(0.999999);
          expect(Math.abs(topCap.frame.normal[0])).toBeCloseTo(Math.sin(tiltRad), 6);

          // Max Z on [-4..4] must reach 15 + 4 * tan(15 deg), strictly > 15.
          const bbox = kernel.getBoundingBox(centered.shapeId);
          expect(bbox.max[2]).toBeCloseTo(15 + 4 * Math.tan(tiltRad), 5);
        } finally {
          kernel.releaseShape(centered.shapeId);
        }

        // Off-center [1..7] x [-3..3] prism (centroid x=4): volume differs materially from flat z=15!
        const offCenter = buildAdvancedExtrude(kernel, {
          frame: XY_FRAME,
          region: makeRectRegion(1, -3, 6, 6, 'u2f-tilt-off'),
          extent: { kind: 'upToFace', targetShapeId: tiltedBlock, targetFaceIndex: targetFace.faceIndex },
          operation: 'new',
        });
        try {
          expect(kernel.isValidShape(offCenter.shapeId)).toBe(true);
          // Exact height at centroid (x=4, y=0) on tilted plane: z(4,0) = to.z - ((4 - to.x)*tn.x + (0 - to.y)*tn.y)/tn.z
          const hMid = to[2] - ((4 - to[0]) * tn[0] + (0 - to[1]) * tn[1]) / tn[2];
          const expectedOffVol = 6 * 6 * hMid;
          expect(Math.abs(expectedOffVol - 6 * 6 * 15)).toBeGreaterThan(30);
          expect(Math.abs(offCenter.volumeMm3 - expectedOffVol) / expectedOffVol).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(offCenter.shapeId);
        }
      } finally {
        if (tiltedBlock !== null) kernel.releaseShape(tiltedBlock);
        kernel.releaseShape(rawBlock);
      }

      // 4c. Curved cylindrical upToFace
      const cylZ = kernel.createCylinder({ radius: 12, height: 40, origin: [0, 0, -20] });
      let horizCyl: ShapeId | null = null;
      try {
        // Horizontal cylinder along X centered at (0, 0, 20), radius 12 (bottom surface at z = 8..20)
        const rot = kernel.rotateShape(cylZ, [0, 0, 0], [0, 1, 0], Math.PI / 2);
        try {
          horizCyl = kernel.translateShape(rot, [0, 0, 20]);
        } finally {
          kernel.releaseShape(rot);
        }
        const cylFace = kernel
          .getFaceDescriptors(horizCyl)
          .find((f) => f.surfaceKind === 'cylinder')!;
        const res = buildAdvancedExtrude(kernel, {
          frame: XY_FRAME,
          region: makeRectRegion(-3, -3, 6, 6, 'u2f-cyl'),
          extent: { kind: 'upToFace', targetShapeId: horizCyl, targetFaceIndex: cylFace.faceIndex },
          operation: 'new',
        });
        try {
          expect(kernel.isValidShape(res.shapeId)).toBe(true);
          // Height z(y) = 20 - sqrt(12^2 - y^2) integrated over x in [-3,3], y in [-3,3]:
          // Exact integral = 6 * [20*6 - (y*sqrt(144-y^2)/2 + 72*asin(y/12))_{-3}^{3}]
          const y = 3;
          const R = 12;
          const exactVol = 6 * (20 * 6 - (y * Math.sqrt(R * R - y * y) + R * R * Math.asin(y / R)));
          expect(Math.abs(res.volumeMm3 - exactVol) / exactVol).toBeLessThan(1e-5);
        } finally {
          kernel.releaseShape(res.shapeId);
        }
      } finally {
        if (horizCyl !== null) kernel.releaseShape(horizCyl);
        kernel.releaseShape(cylZ);
      }
    });

    it('supports upToNext (boss to first wall & cut through first wall) and offsetFromFace', () => {
      // C-channel with bottom wall z in [0,4], top wall z in [16,20], vertical back wall x in [0,4]
      const bot = kernel.createBox({ width: 24, depth: 20, height: 4, origin: [0, 0, 0] });
      const top = kernel.createBox({ width: 24, depth: 20, height: 4, origin: [0, 0, 16] });
      const back = kernel.createBox({ width: 4, depth: 20, height: 20, origin: [0, 0, 0] });
      let cChannel: ShapeId | null = null;
      try {
        cChannel = kernel.booleanFuse(bot, [top, back], 1e-4);
        const baseVol = kernel.getVolume(cChannel);

        // upToNext join: post starting on top of bottom wall (z=4) extruding +Z stops exactly at z=16 (height=12)
        const z4Frame: SketchPlaneFrame = {
          origin: [0, 0, 4],
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
          normal: [0, 0, 1],
        };
        const upNextJoin = buildAdvancedExtrude(kernel, {
          frame: z4Frame,
          region: makeRectRegion(10, 6, 6, 8, 'u2n-join'),
          extent: { kind: 'upToNext', targetShapeId: cChannel },
          operation: 'join',
          targetShapeId: cChannel,
        });
        try {
          expect(kernel.isValidShape(upNextJoin.shapeId)).toBe(true);
          expect(Math.abs(upNextJoin.volumeMm3 - (baseVol + 6 * 8 * 12)) / (baseVol + 576)).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(upNextJoin.shapeId);
        }

        // upToNext cut: circular hole starting at z=20 going -Z cuts ONLY top wall (thickness 4), NOT bottom wall!
        const z20Frame: SketchPlaneFrame = {
          origin: [0, 0, 20],
          xAxis: [1, 0, 0],
          yAxis: [0, 1, 0],
          normal: [0, 0, -1],
        };
        const upNextCut = buildAdvancedExtrude(kernel, {
          frame: z20Frame,
          region: makeCircleRegion(3, 14, 10, 'u2n-cut'),
          extent: { kind: 'upToNext', targetShapeId: cChannel },
          operation: 'cut',
          targetShapeId: cChannel,
        });
        try {
          expect(kernel.isValidShape(upNextCut.shapeId)).toBe(true);
          const expectedCutVol = baseVol - Math.PI * 3 * 3 * 4;
          expect(Math.abs(upNextCut.volumeMm3 - expectedCutVol) / expectedCutVol).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(upNextCut.shapeId);
        }

        // offsetFromFace: stop 2 mm BEFORE the underside of the top wall (z=16 - 2 = 14 -> height 10)
        const topWallUnderside = kernel
          .getPlanarFaces(cChannel)
          .find((f) => f.frame.normal[2] < -0.9 && Math.abs(f.frame.origin[2] - 16) < 1e-3)!;
        const offsetRes = buildAdvancedExtrude(kernel, {
          frame: z4Frame,
          region: makeRectRegion(10, 6, 6, 8, 'off-face'),
          extent: {
            kind: 'offsetFromFace',
            targetShapeId: cChannel,
            targetFaceIndex: topWallUnderside.faceIndex,
            offsetMm: -2,
          },
          operation: 'new',
        });
        try {
          expect(kernel.isValidShape(offsetRes.shapeId)).toBe(true);
          expect(Math.abs(offsetRes.volumeMm3 - 6 * 8 * 10) / 480).toBeLessThan(1e-6);
        } finally {
          kernel.releaseShape(offsetRes.shapeId);
        }
      } finally {
        if (cChannel !== null) kernel.releaseShape(cChannel);
        kernel.releaseShape(back);
        kernel.releaseShape(top);
        kernel.releaseShape(bot);
      }
    });

    it('supports signed taperAngleRad and thinFeature (inward, outward, midplane)', () => {
      // Tapered square prism (inward + outward)
      const taperIn = buildAdvancedExtrude(kernel, {
        frame: XY_FRAME,
        region: makeRectRegion(-5, -5, 10, 10, 'taper-in'),
        extent: { kind: 'blind', distanceMm: 10 },
        taperAngleRad: (5 * Math.PI) / 180,
        operation: 'new',
      });
      const taperOut = buildAdvancedExtrude(kernel, {
        frame: XY_FRAME,
        region: makeRectRegion(-5, -5, 10, 10, 'taper-out'),
        extent: { kind: 'blind', distanceMm: 10 },
        taperAngleRad: (-5 * Math.PI) / 180,
        operation: 'new',
      });
      try {
        expect(kernel.isValidShape(taperIn.shapeId)).toBe(true);
        expect(kernel.isValidShape(taperOut.shapeId)).toBe(true);
        // One shrinks (< 1000), one expands (> 1000) symmetrically!
        const [smaller, larger] =
          taperIn.volumeMm3 < taperOut.volumeMm3
            ? [taperIn.volumeMm3, taperOut.volumeMm3]
            : [taperOut.volumeMm3, taperIn.volumeMm3];
        const tan5 = Math.tan((5 * Math.PI) / 180);
        const wSmall = 10 - 2 * 10 * tan5;
        const wLarge = 10 + 2 * 10 * tan5;
        const expSmall = (10 / 3) * (100 + wSmall * wSmall + 10 * wSmall);
        const expLarge = (10 / 3) * (100 + wLarge * wLarge + 10 * wLarge);
        expect(Math.abs(smaller - expSmall) / expSmall).toBeLessThan(1e-6);
        expect(Math.abs(larger - expLarge) / expLarge).toBeLessThan(1e-6);
      } finally {
        kernel.releaseShape(taperOut.shapeId);
        kernel.releaseShape(taperIn.shapeId);
      }

      // Thin feature: inward, outward, midplane on 20x10 rectangle (sharp intersection corners for exact analytic area)
      const rectRegion = makeRectRegion(0, 0, 20, 10, 'thin');
      const thinIn = buildAdvancedExtrude(kernel, {
        frame: XY_FRAME,
        region: rectRegion,
        extent: { kind: 'blind', distanceMm: 5 },
        thinFeature: { wallThicknessMm: 2, side: 'inward', joinType: 'intersection' },
        operation: 'new',
      });
      const thinOut = buildAdvancedExtrude(kernel, {
        frame: XY_FRAME,
        region: rectRegion,
        extent: { kind: 'blind', distanceMm: 5 },
        thinFeature: { wallThicknessMm: 2, side: 'outward', joinType: 'intersection' },
        operation: 'new',
      });
      const thinMid = buildAdvancedExtrude(kernel, {
        frame: XY_FRAME,
        region: rectRegion,
        extent: { kind: 'blind', distanceMm: 5 },
        thinFeature: { wallThicknessMm: 2, side: 'midplane', joinType: 'intersection' },
        operation: 'new',
      });
      try {
        expect(kernel.isValidShape(thinIn.shapeId)).toBe(true);
        expect(kernel.isValidShape(thinOut.shapeId)).toBe(true);
        expect(kernel.isValidShape(thinMid.shapeId)).toBe(true);
        // Inward: (20*10 - 16*6)*5 = 104*5 = 520
        expect(Math.abs(thinIn.volumeMm3 - 520) / 520).toBeLessThan(1e-6);
        // Outward: (24*14 - 20*10)*5 = 136*5 = 680
        expect(Math.abs(thinOut.volumeMm3 - 680) / 680).toBeLessThan(1e-6);
        // Midplane: (22*12 - 18*8)*5 = 120*5 = 600
        expect(Math.abs(thinMid.volumeMm3 - 600) / 600).toBeLessThan(1e-6);
      } finally {
        kernel.releaseShape(thinMid.shapeId);
        kernel.releaseShape(thinOut.shapeId);
        kernel.releaseShape(thinIn.shapeId);
      }
    });
  });

  // -------------------------------------------------------------------------
  // 5. Split / Scale / Move-Copy Body Ops (G-03)
  // -------------------------------------------------------------------------
  describe('Split, Scale, and Move/Copy Body Feature Builders (G-03)', () => {
    it('splits a solid with a plane (both/positive/negative) and with a tool face deterministically', () => {
      const box = kernel.createBox({ width: 20, depth: 10, height: 10 });
      try {
        // Plane x = 7 splits into [0..7] (vol 700) and [7..20] (vol 1300), sorted lex by centroid!
        const splitBoth = buildSplitBodyFeature(kernel, box, {
          tool: { kind: 'plane', origin: [7, 0, 0], normal: [1, 0, 0] },
          keepSides: 'both',
        });
        try {
          expect(splitBoth.fragmentCount).toBe(2);
          for (const id of splitBoth.shapeIds) {
            expect(kernel.isValidShape(id)).toBe(true);
          }
          expect(Math.abs(splitBoth.volumesMm3[0]! - 700) / 700).toBeLessThan(1e-6);
          expect(Math.abs(splitBoth.volumesMm3[1]! - 1300) / 1300).toBeLessThan(1e-6);
          const c0 = kernel.getCenterOfMass(splitBoth.shapeIds[0]!);
          const c1 = kernel.getCenterOfMass(splitBoth.shapeIds[1]!);
          expect(c0[0]).toBeCloseTo(3.5, 6);
          expect(c1[0]).toBeCloseTo(13.5, 6);
        } finally {
          for (const id of splitBoth.shapeIds) kernel.releaseShape(id);
        }

        // keepSides: 'positive' retains only [7..20] (1300 mm^3)
        const splitPos = buildSplitBodyFeature(kernel, box, {
          tool: { kind: 'plane', origin: [7, 0, 0], normal: [1, 0, 0] },
          keepSides: 'positive',
        });
        try {
          expect(splitPos.fragmentCount).toBe(1);
          expect(Math.abs(splitPos.volumesMm3[0]! - 1300) / 1300).toBeLessThan(1e-6);
        } finally {
          for (const id of splitPos.shapeIds) kernel.releaseShape(id);
        }

        // keepSides: 'negative' retains only [0..7] (700 mm^3)
        const splitNeg = buildSplitBodyFeature(kernel, box, {
          tool: { kind: 'plane', origin: [7, 0, 0], normal: [1, 0, 0] },
          keepSides: 'negative',
        });
        try {
          expect(splitNeg.fragmentCount).toBe(1);
          expect(Math.abs(splitNeg.volumesMm3[0]! - 700) / 700).toBeLessThan(1e-6);
        } finally {
          for (const id of splitNeg.shapeIds) kernel.releaseShape(id);
        }

        // Tool-body split using a cutting planar face at y = 4
        const cutFrame: SketchPlaneFrame = {
          origin: [0, 4, 0],
          xAxis: [1, 0, 0],
          yAxis: [0, 0, 1],
          normal: [0, -1, 0],
        };
        const cutFace = kernel.createPlanarFaceFromProfile(
          cutFrame,
          makeRectRegion(-5, -5, 30, 20, 'cut'),
          1e-4,
        );
        try {
          const splitTool = buildSplitBodyFeature(kernel, box, {
            tool: { kind: 'tools', toolShapeIds: [cutFace] },
          });
          try {
            expect(splitTool.fragmentCount).toBe(2);
            const sumVol = splitTool.volumesMm3[0]! + splitTool.volumesMm3[1]!;
            expect(Math.abs(sumVol - 2000) / 2000).toBeLessThan(1e-6);
          } finally {
            for (const id of splitTool.shapeIds) kernel.releaseShape(id);
          }
        } finally {
          kernel.releaseShape(cutFace);
        }
      } finally {
        kernel.releaseShape(box);
      }
    });

    it('scales a body uniformly with exact factor^3 volume and preserves centroid anchor', () => {
      const box = kernel.createBox({ width: 10, depth: 20, height: 30, origin: [5, 10, 15] });
      try {
        const origVol = kernel.getVolume(box);
        const origCom = kernel.getCenterOfMass(box);
        const factor = 1.015; // Brass casting shrink scale (OR-03)

        const scaled = buildScaleBodyFeature(kernel, box, { factor, anchor: 'centroid' });
        try {
          expect(kernel.isValidShape(scaled.shapeId)).toBe(true);
          const expectedVol = origVol * factor * factor * factor;
          expect(Math.abs(scaled.volumeMm3 - expectedVol) / expectedVol).toBeLessThan(1e-9);
          const newCom = kernel.getCenterOfMass(scaled.shapeId);
          expect(newCom[0]).toBeCloseTo(origCom[0], 6);
          expect(newCom[1]).toBeCloseTo(origCom[1], 6);
          expect(newCom[2]).toBeCloseTo(origCom[2], 6);
        } finally {
          kernel.releaseShape(scaled.shapeId);
        }
      } finally {
        kernel.releaseShape(box);
      }
    });

    it('moves and copies a body via translation, rotation, and Euler transforms with exact volume preservation', () => {
      const box = kernel.createBox({ width: 10, depth: 6, height: 4 });
      try {
        const moved = buildMoveCopyBodyFeature(kernel, box, {
          transform: { kind: 'translation', offsetMm: [15, -5, 8] },
          copy: false,
        });
        try {
          expect(kernel.isValidShape(moved.shapeId)).toBe(true);
          expect(moved.copied).toBe(false);
          expect(Math.abs(moved.volumeMm3 - 240) / 240).toBeLessThan(1e-9);
          const com = kernel.getCenterOfMass(moved.shapeId);
          expect(com[0]).toBeCloseTo(20, 6);
          expect(com[1]).toBeCloseTo(-2, 6);
          expect(com[2]).toBeCloseTo(10, 6);
        } finally {
          kernel.releaseShape(moved.shapeId);
        }

        const copied = buildMoveCopyBodyFeature(kernel, box, {
          transform: {
            kind: 'euler',
            translationMm: [0, 0, 10],
            rotationRad: [0, 0, Math.PI / 2],
            pivotMm: [0, 0, 0],
          },
          copy: true,
        });
        try {
          expect(kernel.isValidShape(copied.shapeId)).toBe(true);
          expect(copied.copied).toBe(true);
          expect(Math.abs(copied.volumeMm3 - 240) / 240).toBeLessThan(1e-9);
          const bbox = kernel.getBoundingBox(copied.shapeId);
          expect(bbox.min[0]).toBeCloseTo(-6, 5);
          expect(bbox.max[0]).toBeCloseTo(0, 5);
          expect(bbox.min[1]).toBeCloseTo(0, 5);
          expect(bbox.max[1]).toBeCloseTo(10, 5);
          expect(bbox.min[2]).toBeCloseTo(10, 5);
          expect(bbox.max[2]).toBeCloseTo(14, 5);
        } finally {
          kernel.releaseShape(copied.shapeId);
        }
      } finally {
        kernel.releaseShape(box);
      }
    });
  });

  // -------------------------------------------------------------------------
  // 6. Edge / Diagnostic Traps & Zero-Leak Guarantee (DoD #3, P-13)
  // -------------------------------------------------------------------------
  describe('Diagnostic Error Handling & Zero-Leak Traps (DoD #3, P-13)', () => {
    it('rejects zero and excessive draft angles (0 deg, >= 45 deg, >= 85 deg) with RangeError and 0 leaks', () => {
      const box = kernel.createBox({ width: 10, depth: 10, height: 10 });
      try {
        const sideFaceIdx = kernel.getFaceDescriptors(box).find((f) => f.normal[0] > 0.9)!.faceIndex;
        const baseSpec = {
          faceIndices: [sideFaceIdx],
          pullDirection: [0, 0, 1] as Vec3,
          neutralPlane: { origin: [0, 0, 0] as Vec3, normal: [0, 0, 1] as Vec3 },
        };

        expect(() => buildDraftFeature(kernel, box, { ...baseSpec, angleRad: 0 })).toThrow(RangeError);
        expect(() =>
          buildDraftFeature(kernel, box, { ...baseSpec, angleRad: (45 * Math.PI) / 180 }),
        ).toThrow(RangeError);
        expect(() =>
          buildDraftFeature(kernel, box, { ...baseSpec, angleRad: (85 * Math.PI) / 180 }),
        ).toThrow(RangeError);
        expect(() =>
          kernel.draftFacesShape(
            box,
            [sideFaceIdx],
            (85 * Math.PI) / 180,
            [0, 0, 1],
            { origin: [0, 0, 0], normal: [0, 0, 1] },
          ),
        ).toThrow(RangeError);
      } finally {
        kernel.releaseShape(box);
      }
      assertZeroLeaks(kernel);
    });

    it('rejects counterbore/countersink diameters <= bore diameter with RangeError and 0 leaks', () => {
      const block = kernel.createBox({ width: 20, depth: 20, height: 10 });
      try {
        expect(() =>
          buildHoleFeature(kernel, block, {
            kind: 'counterbore',
            origin: [10, 10, 10],
            axis: [0, 0, -1],
            diameterMm: 6,
            depthMm: 8,
            counterbore: { diameterMm: 6, depthMm: 3 },
          }),
        ).toThrow(RangeError);

        expect(() =>
          buildHoleFeature(kernel, block, {
            kind: 'counterbore',
            origin: [10, 10, 10],
            axis: [0, 0, -1],
            diameterMm: 6,
            depthMm: 8,
            counterbore: { diameterMm: 4, depthMm: 3 },
          }),
        ).toThrow(RangeError);

        expect(() =>
          buildHoleFeature(kernel, block, {
            kind: 'countersink',
            origin: [10, 10, 10],
            axis: [0, 0, -1],
            diameterMm: 6,
            depthMm: 8,
            countersink: { diameterMm: 5, angleRad: Math.PI / 2 },
          }),
        ).toThrow(RangeError);
      } finally {
        kernel.releaseShape(block);
      }
      assertZeroLeaks(kernel);
    });

    it('rejects upToFace targets parallel to or behind extrusion direction with TopologyOperationError and 0 leaks', () => {
      const target = kernel.createBox({ width: 20, depth: 20, height: 10, origin: [0, 0, -20] });
      try {
        // Side face parallel to +Z extrusion direction
        const sideFace = kernel.getPlanarFaces(target).find((f) => f.frame.normal[0] > 0.9)!;
        expect(() =>
          buildAdvancedExtrude(kernel, {
            frame: XY_FRAME,
            region: makeRectRegion(2, 2, 6, 6, 'trap-par'),
            extent: { kind: 'upToFace', targetShapeId: target, targetFaceIndex: sideFace.faceIndex },
            operation: 'new',
          }),
        ).toThrow(TopologyOperationError);

        // Top face at z = -10 is strictly BEHIND XY_FRAME (+Z extrusion)
        const behindFace = kernel.getPlanarFaces(target).find((f) => f.frame.normal[2] > 0.9)!;
        expect(() =>
          buildAdvancedExtrude(kernel, {
            frame: XY_FRAME,
            region: makeRectRegion(2, 2, 6, 6, 'trap-beh'),
            extent: { kind: 'upToFace', targetShapeId: target, targetFaceIndex: behindFace.faceIndex },
            operation: 'new',
          }),
        ).toThrow(TopologyOperationError);
      } finally {
        kernel.releaseShape(target);
      }
      assertZeroLeaks(kernel);
    });

    it('rejects zero/negative scale factor and singular transform matrix with RangeError and 0 leaks', () => {
      const box = kernel.createBox({ width: 10, depth: 10, height: 10 });
      try {
        expect(() => buildScaleBodyFeature(kernel, box, { factor: 0 })).toThrow(RangeError);
        expect(() => buildScaleBodyFeature(kernel, box, { factor: -2 })).toThrow(RangeError);
        expect(() => buildScaleBodyFeature(kernel, box, { factor: Number.NaN })).toThrow(RangeError);
        expect(() =>
          buildMoveCopyBodyFeature(kernel, box, {
            transform: {
              kind: 'matrix3x4',
              matrix: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            },
          }),
        ).toThrow(RangeError);
      } finally {
        kernel.releaseShape(box);
      }
      assertZeroLeaks(kernel);
    });

    it('validates direct additive port helpers (offsetProfileFace2D, createBSplineWireShape, offsetFaceShape) with 0 leaks', () => {
      // 1. offsetProfileFace2D on non-XY tilted/XZ frame
      const xzFrame = resolveOriginPlaneFrame('XZ');
      const rect = makeRectRegion(0, 0, 10, 6, 'off2d');
      const expandedFace = kernel.offsetProfileFace2D(xzFrame, rect, 2, 'intersection', 1e-4);
      const shrunkFace = kernel.offsetProfileFace2D(xzFrame, rect, -1, 'intersection', 1e-4);
      try {
        expect(kernel.isValidShape(expandedFace)).toBe(true);
        expect(kernel.isValidShape(shrunkFace)).toBe(true);
        // Expanded: 14 x 10 = 140 mm^2; Shrunk: 8 x 4 = 32 mm^2
        expect(Math.abs(kernel.getSurfaceArea(expandedFace) - 140) / 140).toBeLessThan(1e-6);
        expect(Math.abs(kernel.getSurfaceArea(shrunkFace) - 32) / 32).toBeLessThan(1e-6);
      } finally {
        kernel.releaseShape(shrunkFace);
        kernel.releaseShape(expandedFace);
      }

      // 2. createBSplineWireShape + sweep along smooth 3D B-spline spine
      const splineWire = kernel.createBSplineWireShape([
        [0, 0, 0],
        [0, 2, 10],
        [3, 0, 20],
      ]);
      try {
        expect(kernel.isValidShape(splineWire)).toBe(true);
      } finally {
        kernel.releaseShape(splineWire);
      }

      // 3. extractFaceShape + offsetFaceShape on planar face
      const box = kernel.createBox({ width: 10, depth: 10, height: 10 });
      let topFace: ShapeId | null = null;
      let offsetFace: ShapeId | null = null;
      try {
        const topInfo = kernel.getPlanarFaces(box).find((f) => f.frame.normal[2] > 0.9)!;
        topFace = kernel.extractFaceShape(box, topInfo.faceIndex);
        offsetFace = kernel.offsetFaceShape(topFace, 5, 1e-4);
        expect(kernel.isValidShape(offsetFace)).toBe(true);
        const bb = kernel.getBoundingBox(offsetFace);
        expect(bb.min[2]).toBeCloseTo(15, 5);
        expect(bb.max[2]).toBeCloseTo(15, 5);
      } finally {
        if (offsetFace !== null) kernel.releaseShape(offsetFace);
        if (topFace !== null) kernel.releaseShape(topFace);
        kernel.releaseShape(box);
      }
      assertZeroLeaks(kernel);
    });
  });
});
