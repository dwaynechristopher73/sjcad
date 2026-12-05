import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JoinType, OcctKernel, type ShapeHandle } from 'occt-wasm';
import { createOcctWasmKernel, type BRepKernel } from '../src/index.js';

const HASH_UPPER = 1 << 30;
const DEG = Math.PI / 180;

function findFaceByNormal(
  occt: OcctKernel,
  solid: ShapeHandle,
  targetNormal: readonly [number, number, number],
  dotMin = 0.999,
): { face: ShapeHandle; index: number; faces: ShapeHandle[] } {
  const faces = occt.getSubShapes(solid, 'face');
  for (let i = 0; i < faces.length; i++) {
    const face = faces[i]!;
    if (occt.surfaceType(face) !== 'plane') {
      continue;
    }
    const uv = occt.uvBounds(face);
    const n = occt.surfaceNormal(face, 0.5 * (uv.uMin + uv.uMax), 0.5 * (uv.vMin + uv.vMax));
    const dot = n.x * targetNormal[0] + n.y * targetNormal[1] + n.z * targetNormal[2];
    if (dot >= dotMin) {
      return { face, index: i, faces };
    }
  }
  throw new Error(`No planar face matching normal [${targetNormal.join(', ')}]`);
}

function findFacesByType(
  occt: OcctKernel,
  solid: ShapeHandle,
  kind: string,
): { matched: ShapeHandle[]; all: ShapeHandle[] } {
  const all = occt.getSubShapes(solid, 'face');
  const matched = all.filter((f) => occt.surfaceType(f) === kind);
  return { matched, all };
}

function getFaceOutwardNormal(
  occt: OcctKernel,
  face: ShapeHandle,
): { x: number; y: number; z: number } {
  const uv = occt.uvBounds(face);
  return occt.surfaceNormal(face, 0.5 * (uv.uMin + uv.uMax), 0.5 * (uv.vMin + uv.vMax));
}

function angleBetween(
  a: { x: number; y: number; z: number },
  b: { x: number; y: number; z: number },
): number {
  const dot = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  return Math.acos(dot);
}

/** Parse OCCT ASCII BREP text to extract maximum vertex/edge/face tolerance (K-04). */
function getMaxBrepTolerance(brepText: string): number {
  const lines = brepText.split('\n');
  let maxTol = 0;
  for (let i = 0; i + 1 < lines.length; i++) {
    const tag = lines[i]!.trim();
    if (tag === 'Ve' || tag === 'Ed' || tag === 'Fa') {
      const next = lines[i + 1]!.trim();
      const firstToken = next.split(/\s+/)[0];
      const tol = Number(firstToken);
      if (Number.isFinite(tol) && tol > maxTol) {
        maxTol = tol;
      }
    }
  }
  return maxTol;
}

describe('INFRA-WASM-2 custom occt-wasm (5.18.6-sjcad.2) direct-edit, gtransform & BBox guard', () => {
  let occt: OcctKernel;
  let kernel: BRepKernel;

  beforeAll(async () => {
    occt = await OcctKernel.init();
    kernel = await createOcctWasmKernel();
  });

  afterAll(() => {
    kernel.dispose();
    occt[Symbol.dispose]();
  });

  describe('1. offsetFacesWithHistory', () => {
    it('offsets a planar +Z box face (+5 mm and -5 mm) with exact volume, K-04 tol, and evolution', () => {
      const mark = occt.checkpoint();
      try {
        const box = occt.makeBox(40, 30, 20);
        const hashes = occt.subShapeHashes(box, 'face', HASH_UPPER);
        const { face: topFace } = findFaceByNormal(occt, box, [0, 0, 1]);

        const evoPos = occt.offsetFacesWithHistory(
          box,
          [topFace],
          [5.0],
          1e-4,
          hashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evoPos.result)).toBe(true);
        const volPos = occt.getVolume(evoPos.result);
        expect(Math.abs(volPos - 30_000) / 30_000).toBeLessThanOrEqual(1e-9);
        expect(evoPos.modifiedIndexed.length + evoPos.generatedIndexed.length).toBeGreaterThan(0);

        const maxTol = getMaxBrepTolerance(occt.toBREP(evoPos.result));
        expect(maxTol).toBeLessThanOrEqual(1e-5);

        const evoNeg = occt.offsetFacesWithHistory(
          box,
          [topFace],
          [-5.0],
          1e-4,
          hashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evoNeg.result)).toBe(true);
        const volNeg = occt.getVolume(evoNeg.result);
        expect(Math.abs(volNeg - 18_000) / 18_000).toBeLessThanOrEqual(1e-9);
        expect(evoNeg.modifiedIndexed.length + evoNeg.generatedIndexed.length).toBeGreaterThan(0);
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });

    it('offsets cylindrical bore (Ø10 -> Ø12/Ø8 mm), external boss, conical, and spherical faces', () => {
      const mark = occt.checkpoint();
      try {
        const block = occt.makeBox(40, 30, 20);
        const holeCyl = occt.translate(occt.makeCylinder(5, 30), 20, 15, -5);
        const holed = occt.cut(block, holeCyl);
        const hashes = occt.subShapeHashes(holed, 'face', HASH_UPPER);
        const { matched: cylFaces } = findFacesByType(occt, holed, 'cylinder');
        expect(cylFaces.length).toBeGreaterThanOrEqual(1);

        // Enlarge bore Ø10 -> Ø12 mm (-1.0 mm along inward-pointing bore normal)
        const evoEnlarge = occt.offsetFacesWithHistory(
          holed,
          cylFaces,
          cylFaces.map(() => -1.0),
          1e-4,
          hashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evoEnlarge.result)).toBe(true);
        const expectedEnlarged = 40 * 30 * 20 - Math.PI * 36 * 20;
        const volEnlarged = occt.getVolume(evoEnlarge.result);
        expect(Math.abs(volEnlarged - expectedEnlarged) / expectedEnlarged).toBeLessThanOrEqual(
          1e-7,
        );
        expect(
          evoEnlarge.modifiedIndexed.length + evoEnlarge.generatedIndexed.length,
        ).toBeGreaterThan(0);

        // Shrink bore Ø10 -> Ø8 mm (+1.0 mm)
        const evoShrink = occt.offsetFacesWithHistory(
          holed,
          cylFaces,
          cylFaces.map(() => 1.0),
          1e-4,
          hashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evoShrink.result)).toBe(true);
        const expectedShrunk = 40 * 30 * 20 - Math.PI * 16 * 20;
        const volShrunk = occt.getVolume(evoShrink.result);
        expect(Math.abs(volShrunk - expectedShrunk) / expectedShrunk).toBeLessThanOrEqual(1e-7);

        // External cylindrical boss R=10 -> R=11 mm (+1.0 mm)
        const boss = occt.makeCylinder(10, 20);
        const bossHashes = occt.subShapeHashes(boss, 'face', HASH_UPPER);
        const { matched: bossCyl } = findFacesByType(occt, boss, 'cylinder');
        const evoBoss = occt.offsetFacesWithHistory(
          boss,
          bossCyl,
          bossCyl.map(() => 1.0),
          1e-4,
          bossHashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evoBoss.result)).toBe(true);
        const expectedBoss = Math.PI * 121 * 20;
        expect(
          Math.abs(occt.getVolume(evoBoss.result) - expectedBoss) / expectedBoss,
        ).toBeLessThanOrEqual(1e-7);

        // Conical & spherical faces
        const cone = occt.makeCone(10, 4, 20);
        const coneHashes = occt.subShapeHashes(cone, 'face', HASH_UPPER);
        const { matched: coneFaces } = findFacesByType(occt, cone, 'cone');
        const evoCone = occt.offsetFacesWithHistory(
          cone,
          coneFaces,
          coneFaces.map(() => 1.0),
          1e-4,
          coneHashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evoCone.result)).toBe(true);
        expect(occt.getVolume(evoCone.result)).toBeGreaterThan(occt.getVolume(cone));

        const sphere = occt.makeSphere(10);
        const sphereHashes = occt.subShapeHashes(sphere, 'face', HASH_UPPER);
        const { matched: sphereFaces } = findFacesByType(occt, sphere, 'sphere');
        const evoSphere = occt.offsetFacesWithHistory(
          sphere,
          sphereFaces,
          sphereFaces.map(() => 1.0),
          1e-4,
          sphereHashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evoSphere.result)).toBe(true);
        const expectedSphere = (4 / 3) * Math.PI * 1331;
        expect(
          Math.abs(occt.getVolume(evoSphere.result) - expectedSphere) / expectedSphere,
        ).toBeLessThanOrEqual(1e-6);
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });

    it('offsets a planar face on drafted and filleted solids with zero step discontinuity & leak-free errors', () => {
      const mark = occt.checkpoint();
      try {
        const box = occt.makeBox(40, 30, 20);
        const { face: rightFace } = findFaceByNormal(occt, box, [1, 0, 0]);
        const drafted = occt.draft(
          box,
          [rightFace],
          5 * DEG,
          { x: 0, y: 0, z: 1 },
          { origin: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 0, z: 1 } },
        );
        expect(occt.isValid(drafted)).toBe(true);

        const draftedHashes = occt.subShapeHashes(drafted, 'face', HASH_UPPER);
        const { face: draftedTop } = findFaceByNormal(occt, drafted, [0, 0, 1]);
        const evoDraft = occt.offsetFacesWithHistory(
          drafted,
          [draftedTop],
          [4.0],
          1e-4,
          draftedHashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evoDraft.result)).toBe(true);
        expect(
          evoDraft.modifiedIndexed.length + evoDraft.generatedIndexed.length,
        ).toBeGreaterThan(0);
        const expectedDraftVol = 30 * 24 * (40 - 12 * Math.tan(5 * DEG));
        expect(
          Math.abs(occt.getVolume(evoDraft.result) - expectedDraftVol) / expectedDraftVol,
        ).toBeLessThanOrEqual(1e-6);
        expect(occt.getSubShapes(evoDraft.result, 'face').length).toBe(6);

        // Filleted parent solid
        const edges = occt.getSubShapes(box, 'edge');
        const verticalEdges = edges.filter((e) => {
          const bb = occt.getBoundingBox(e);
          return bb.zmax - bb.zmin > 19.0;
        });
        expect(verticalEdges.length).toBe(4);
        const filleted = occt.fillet(box, verticalEdges, 3.0);
        const filletedHashes = occt.subShapeHashes(filleted, 'face', HASH_UPPER);
        const { face: filletedTop } = findFaceByNormal(occt, filleted, [0, 0, 1]);

        const evoFillet = occt.offsetFacesWithHistory(
          filleted,
          [filletedTop],
          [5.0],
          1e-4,
          filletedHashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evoFillet.result)).toBe(true);
        expect(
          evoFillet.modifiedIndexed.length + evoFillet.generatedIndexed.length,
        ).toBeGreaterThan(0);
        const baseArea = 40 * 30 - (4 - Math.PI) * 9;
        const expectedFilletVol = baseArea * 25;
        expect(
          Math.abs(occt.getVolume(evoFillet.result) - expectedFilletVol) / expectedFilletVol,
        ).toBeLessThanOrEqual(1e-6);
        expect(occt.getSubShapes(evoFillet.result, 'face').length).toBe(10);

        // Negative validation controls must throw without leaking handles
        const countBeforeErrors = occt.shapeCount;
        expect(() =>
          occt.offsetFacesWithHistory(filleted, [], [], 1e-4, filletedHashes, HASH_UPPER),
        ).toThrow(/non-empty/i);
        expect(() =>
          occt.offsetFacesWithHistory(
            filleted,
            [filletedTop],
            [0],
            1e-4,
            filletedHashes,
            HASH_UPPER,
          ),
        ).toThrow(/non-zero/i);
        expect(() =>
          occt.offsetFacesWithHistory(
            filleted,
            [filletedTop],
            [Number.NaN],
            1e-4,
            filletedHashes,
            HASH_UPPER,
          ),
        ).toThrow(/finite/i);
        expect(occt.shapeCount).toBe(countBeforeErrors);
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });
  });

  describe('2. moveFacesWithHistory', () => {
    it('translates planar +Z face by [3, 4, 5] (projected d = 5 mm) and rejects pure in-plane shift', () => {
      const mark = occt.checkpoint();
      try {
        const box = occt.makeBox(40, 30, 20);
        const hashes = occt.subShapeHashes(box, 'face', HASH_UPPER);
        const { face: topFace } = findFaceByNormal(occt, box, [0, 0, 1]);

        const evo = occt.moveFacesWithHistory(
          box,
          [topFace],
          0,
          [3, 4, 5],
          1e-4,
          hashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evo.result)).toBe(true);
        const vol = occt.getVolume(evo.result);
        expect(Math.abs(vol - 30_000) / 30_000).toBeLessThanOrEqual(1e-9);
        expect(evo.modifiedIndexed.length + evo.generatedIndexed.length).toBeGreaterThan(0);

        const countBefore = occt.shapeCount;
        expect(() =>
          occt.moveFacesWithHistory(box, [topFace], 0, [5, 0, 0], 1e-4, hashes, HASH_UPPER),
        ).toThrow(/zero normal displacement/i);
        expect(occt.shapeCount).toBe(countBefore);
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });

    it('relocates a cylindrical through-hole laterally and rejects un-isolable non-planar moves cleanly', () => {
      const mark = occt.checkpoint();
      try {
        const block = occt.makeBox(40, 30, 20);
        const holeCyl = occt.translate(occt.makeCylinder(5, 30), 15, 15, -5);
        const holed = occt.cut(block, holeCyl);
        const hashes = occt.subShapeHashes(holed, 'face', HASH_UPPER);
        const { matched: cylFaces } = findFacesByType(occt, holed, 'cylinder');

        const evo = occt.moveFacesWithHistory(
          holed,
          cylFaces,
          0,
          [8, 0, 0],
          1e-4,
          hashes,
          HASH_UPPER,
          JoinType.Intersection,
        );
        expect(occt.isValid(evo.result)).toBe(true);
        const expectedVol = 40 * 30 * 20 - Math.PI * 25 * 20;
        expect(
          Math.abs(occt.getVolume(evo.result) - expectedVol) / expectedVol,
        ).toBeLessThanOrEqual(1e-7);
        const { matched: movedCyl } = findFacesByType(occt, evo.result, 'cylinder');
        expect(movedCyl.length).toBeGreaterThanOrEqual(1);
        const movedBbox = occt.getBoundingBox(movedCyl[0]!);
        const holeCenterX = 0.5 * (movedBbox.xmin + movedBbox.xmax);
        expect(Math.abs(holeCenterX - 23)).toBeLessThanOrEqual(1e-5);

        // Un-isolable non-planar sphere face must throw DIRECT_EDIT_UNSUPPORTED_FACE_MOVE with 0 leaks
        const sphere = occt.makeSphere(10);
        const sphereFaces = occt.getSubShapes(sphere, 'face');
        const sphereHashes = occt.subShapeHashes(sphere, 'face', HASH_UPPER);
        const countBefore = occt.shapeCount;
        expect(() =>
          occt.moveFacesWithHistory(
            sphere,
            [sphereFaces[0]!],
            0,
            [2, 0, 0],
            1e-4,
            sphereHashes,
            HASH_UPPER,
          ),
        ).toThrow(/DIRECT_EDIT_UNSUPPORTED_FACE_MOVE/);
        expect(occt.shapeCount).toBe(countBefore);
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });

    it('rotates both TopAbs_FORWARD and TopAbs_REVERSED faces with exact right-hand-rule normal & wedge volume', () => {
      const mark = occt.checkpoint();
      try {
        const box = occt.makeBox(40, 30, 20);
        const hashes = occt.subShapeHashes(box, 'face', HASH_UPPER);
        const { face: topFace } = findFaceByNormal(occt, box, [0, 0, 1]);
        const { face: botFace } = findFaceByNormal(occt, box, [0, 0, -1]);

        const topOri = occt.shapeOrientation(topFace);
        const botOri = occt.shapeOrientation(botFace);
        const seenOrientations = new Set([topOri, botOri]);
        expect(seenOrientations.has('forward')).toBe(true);
        expect(seenOrientations.has('reversed')).toBe(true);

        const angleRad = 10 * DEG;
        const expectedWedgeVol = 40 * 30 * 20 - 0.5 * 40 * (40 * Math.tan(angleRad)) * 30;

        // 1) Rotate +Z face (forward) by +10 deg around +Y through (0, 0, 20)
        const evoTop = occt.moveFacesWithHistory(
          box,
          [topFace],
          1,
          [0, 0, 20, 0, 1, 0, angleRad],
          1e-4,
          hashes,
          HASH_UPPER,
        );
        expect(occt.isValid(evoTop.result)).toBe(true);
        expect(
          Math.abs(occt.getVolume(evoTop.result) - expectedWedgeVol) / expectedWedgeVol,
        ).toBeLessThanOrEqual(1e-6);
        const expectedTopNormal = { x: Math.sin(angleRad), y: 0, z: Math.cos(angleRad) };
        const topResultFaces = occt.getSubShapes(evoTop.result, 'face');
        const topMinAngle = Math.min(
          ...topResultFaces.map((f) =>
            angleBetween(getFaceOutwardNormal(occt, f), expectedTopNormal),
          ),
        );
        expect(topMinAngle).toBeLessThanOrEqual(1e-6);
        expect(evoTop.modifiedIndexed.length).toBeGreaterThan(0);

        // 2) Rotate -Z face (reversed) by -10 deg around +Y through (0, 0, 0)
        const evoBot = occt.moveFacesWithHistory(
          box,
          [botFace],
          1,
          [0, 0, 0, 0, 1, 0, -angleRad],
          1e-4,
          hashes,
          HASH_UPPER,
        );
        expect(occt.isValid(evoBot.result)).toBe(true);
        expect(
          Math.abs(occt.getVolume(evoBot.result) - expectedWedgeVol) / expectedWedgeVol,
        ).toBeLessThanOrEqual(1e-6);
        const expectedBotNormal = { x: Math.sin(angleRad), y: 0, z: -Math.cos(angleRad) };
        const botResultFaces = occt.getSubShapes(evoBot.result, 'face');
        const botMinAngle = Math.min(
          ...botResultFaces.map((f) =>
            angleBetween(getFaceOutwardNormal(occt, f), expectedBotNormal),
          ),
        );
        expect(botMinAngle).toBeLessThanOrEqual(1e-6);

        // Negative controls must throw with 0 leaks
        const countBefore = occt.shapeCount;
        expect(() =>
          occt.moveFacesWithHistory(
            box,
            [topFace],
            1,
            [0, 0, 20, 0, 1, 0, 86 * DEG],
            1e-4,
            hashes,
            HASH_UPPER,
          ),
        ).toThrow(/85 deg/i);
        expect(() =>
          occt.moveFacesWithHistory(
            box,
            [topFace],
            1,
            [0, 0, 20, 0, 0, 1, 10 * DEG],
            1e-4,
            hashes,
            HASH_UPPER,
          ),
        ).toThrow(/parallel/i);
        expect(occt.shapeCount).toBe(countBefore);
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });
  });

  describe('3. defeatureWithHistory', () => {
    it('heals 4x R3 fillets and a Ø10 through-hole back to exact 24,000 mm³ and rejects outer box face deletion', () => {
      const mark = occt.checkpoint();
      try {
        const box = occt.makeBox(40, 30, 20);
        const edges = occt.getSubShapes(box, 'edge');
        const verticalEdges = edges.filter((e) => {
          const bb = occt.getBoundingBox(e);
          return bb.zmax - bb.zmin > 19.0;
        });
        const filleted = occt.fillet(box, verticalEdges, 3.0);
        const filletedHashes = occt.subShapeHashes(filleted, 'face', HASH_UPPER);
        const { matched: filletFaces } = findFacesByType(occt, filleted, 'cylinder');
        expect(filletFaces.length).toBe(4);

        const evoFillet = occt.defeatureWithHistory(
          filleted,
          filletFaces,
          1e-4,
          filletedHashes,
          HASH_UPPER,
        );
        expect(occt.isValid(evoFillet.result)).toBe(true);
        expect(Math.abs(occt.getVolume(evoFillet.result) - 24_000) / 24_000).toBeLessThanOrEqual(
          1e-8,
        );
        expect(evoFillet.deleted.length).toBe(4);
        // deletedIndexed stores [inputShapeIdx, faceIdx] pairs -> 4 faces = 8 ints
        expect(evoFillet.deletedIndexed.length).toBe(8);
        expect(occt.getSubShapes(evoFillet.result, 'face').length).toBe(6);

        // Through-hole removal
        const holeCyl = occt.translate(occt.makeCylinder(5, 30), 20, 15, -5);
        const holed = occt.cut(box, holeCyl);
        const holedHashes = occt.subShapeHashes(holed, 'face', HASH_UPPER);
        const { matched: holeFaces } = findFacesByType(occt, holed, 'cylinder');
        expect(holeFaces.length).toBe(1);

        const evoHole = occt.defeatureWithHistory(
          holed,
          holeFaces,
          1e-4,
          holedHashes,
          HASH_UPPER,
        );
        expect(occt.isValid(evoHole.result)).toBe(true);
        expect(Math.abs(occt.getVolume(evoHole.result) - 24_000) / 24_000).toBeLessThanOrEqual(
          1e-8,
        );
        expect(evoHole.deleted.length).toBe(1);
        expect(evoHole.deletedIndexed.length).toBe(2);
        expect(occt.getSubShapes(evoHole.result, 'face').length).toBe(6);

        // Mandatory negative control: deleting an outer planar face of plain 6-face box MUST throw (never silent no-op!)
        const boxHashes = occt.subShapeHashes(box, 'face', HASH_UPPER);
        const { face: topFace } = findFaceByNormal(occt, box, [0, 0, 1]);
        const countBefore = occt.shapeCount;
        expect(() =>
          occt.defeatureWithHistory(box, [topFace], 1e-4, boxHashes, HASH_UPPER),
        ).toThrow(/cannot be healed cleanly/i);
        expect(occt.shapeCount).toBe(countBefore);
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });
  });

  describe('4. gtransformWithHistory (anisotropic gp_GTrsf)', () => {
    it('scales a 20x30x40 mm box anisotropically [1.004, 1.010, 1.015] about centroid with full history & clean mesh', () => {
      const mark = occt.checkpoint();
      try {
        const box = occt.makeBox(20, 30, 40);
        const hashes = occt.subShapeHashes(box, 'face', HASH_UPPER);
        const [sx, sy, sz] = [1.004, 1.01, 1.015];
        const [cx, cy, cz] = [10, 15, 20];
        const m12 = [
          sx, 0, 0, cx * (1 - sx),
          0, sy, 0, cy * (1 - sy),
          0, 0, sz, cz * (1 - sz),
        ];

        const evo = occt.gtransformWithHistory(box, m12, hashes, HASH_UPPER);
        expect(occt.isValid(evo.result)).toBe(true);
        const expectedVol = 20 * 30 * 40 * sx * sy * sz;
        expect(
          Math.abs(occt.getVolume(evo.result) - expectedVol) / expectedVol,
        ).toBeLessThanOrEqual(1e-8);
        const bb = occt.getBoundingBox(evo.result);
        expect(Math.abs(bb.xmax - bb.xmin - 20.08)).toBeLessThanOrEqual(1e-6);
        expect(Math.abs(bb.ymax - bb.ymin - 30.3)).toBeLessThanOrEqual(1e-6);
        expect(Math.abs(bb.zmax - bb.zmin - 40.6)).toBeLessThanOrEqual(1e-6);
        expect(evo.modifiedIndexed.length).toBeGreaterThan(0);

        // Verify tessellation succeeds cleanly after BRepTools::Clean
        const mesh = occt.tessellate(evo.result, { linearDeflection: 0.1, angularDeflection: 0.5 });
        expect(mesh.indices.length).toBeGreaterThan(0);

        // Negative control: singular matrix throws cleanly with 0 leaks
        const countBefore = occt.shapeCount;
        expect(() =>
          occt.gtransformWithHistory(
            box,
            [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0],
            hashes,
            HASH_UPPER,
          ),
        ).toThrow(/determinant/i);
        expect(occt.shapeCount).toBe(countBefore);
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });
  });

  describe('5. BRepMesh 1e12 mm BBox Guard & P-13 = 0 Handle Hygiene', () => {
    it('rejects extreme-coordinate shapes (> 1e12 mm diagonal) cleanly without WASM abort and leaks zero handles', () => {
      const mark = occt.checkpoint();
      try {
        const huge = occt.makeBox(1e12, 1e12, 1e12);
        const countBefore = occt.shapeCount;
        expect(() =>
          occt.tessellate(huge, { linearDeflection: 0.1, angularDeflection: 0.5 }),
        ).toThrow(/exceeds 1e12 mm safe mesh limit/i);
        expect(() =>
          occt.tessellate(huge, { linearDeflection: 0.1, angularDeflection: 0.5, relative: true }),
        ).toThrow(/exceeds 1e12 mm safe mesh limit/i);
        expect(occt.shapeCount).toBe(countBefore);
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);

      // Verify BRepKernel adapter also trips the guard cleanly with zero JS or WASM handle leaks
      const extremeBox = kernel.createBox({ width: 1e12, depth: 1e12, height: 1e12 });
      try {
        expect(() => kernel.tessellate(extremeBox, { linearDeflection: 0.1 })).toThrow(
          /exceeds 1e12 mm safe mesh limit/i,
        );
      } finally {
        kernel.releaseShape(extremeBox);
      }
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    });
  });
});
