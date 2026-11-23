import { BooleanOp, JoinType, OcctKernel, type ShapeHandle } from 'occt-wasm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const HASH_UPPER_BOUND = 1_000_003;

describe('M3.1 Test #1 — occt-wasm@5.18.1 empirical spike', () => {
  let occt: OcctKernel;

  beforeAll(async () => {
    occt = await OcctKernel.init();
  });

  afterAll(() => {
    expect(occt.shapeCount).toBe(0);
    occt[Symbol.dispose]();
  });

  it('locks occt.shellWithHistory sign convention (inward +, outward -, and empty facesToRemove behavior)', () => {
    const temps: ShapeHandle[] = [];
    try {
      const box = occt.makeBox(20, 20, 10);
      temps.push(box);

      const faces = occt.getSubShapes(box, 'face');
      temps.push(...faces);

      const topFace = faces.find((f) => Math.abs(occt.getSurfaceCenterOfMass(f).z - 10) < 1e-4);
      expect(topFace).toBeDefined();

      const inputHashes = occt.subShapeHashes(box, 'face', HASH_UPPER_BOUND);

      // 1. Positive thickness (+2) with top face removed -> inward open-top shell.
      // Analytical volume: 20*20*10 - 16*16*8 = 4000 - 2048 = 1952 mm³
      const inwardEvo = occt.shellWithHistory(
        box,
        [topFace!],
        2,
        1e-4,
        inputHashes,
        HASH_UPPER_BOUND,
        JoinType.Intersection,
      );
      temps.push(inwardEvo.result);
      expect(occt.isValid(inwardEvo.result)).toBe(true);
      expect(occt.getVolume(inwardEvo.result)).toBeCloseTo(1952, 2);
      const inwardBbox = occt.getBoundingBox(inwardEvo.result, { precise: true });
      expect(inwardBbox.xmin).toBeCloseTo(0, 3);
      expect(inwardBbox.xmax).toBeCloseTo(20, 3);
      expect(inwardBbox.zmin).toBeCloseTo(0, 3);
      expect(inwardBbox.zmax).toBeCloseTo(10, 3);
      expect(inwardEvo.resultCounts).toEqual([11, 24]);
      expect(inwardEvo.generatedIndexed.length).toBeGreaterThan(0);

      // 2. Negative thickness (-2) with top face removed -> outward open-top shell.
      // Analytical JoinType.Intersection volume: 24*24*12 - 20*20*10 = 6912 - 4000 = 2912 mm³
      const outwardIntEvo = occt.shellWithHistory(
        box,
        [topFace!],
        -2,
        1e-4,
        inputHashes,
        HASH_UPPER_BOUND,
        JoinType.Intersection,
      );
      temps.push(outwardIntEvo.result);
      expect(occt.isValid(outwardIntEvo.result)).toBe(true);
      expect(occt.getVolume(outwardIntEvo.result)).toBeCloseTo(2912, 2);
      const outwardBbox = occt.getBoundingBox(outwardIntEvo.result, { precise: true });
      expect(outwardBbox.xmin).toBeCloseTo(-2, 3);
      expect(outwardBbox.xmax).toBeCloseTo(22, 3);
      expect(outwardBbox.zmin).toBeCloseTo(-2, 3);
      expect(outwardBbox.zmax).toBeCloseTo(10, 3);

      // Outward JoinType.Arc rounds exterior offset corners, so volume is strictly less than sharp Intersection.
      const outwardArcEvo = occt.shellWithHistory(
        box,
        [topFace!],
        -2,
        1e-4,
        inputHashes,
        HASH_UPPER_BOUND,
        JoinType.Arc,
      );
      temps.push(outwardArcEvo.result);
      expect(occt.isValid(outwardArcEvo.result)).toBe(true);
      const arcVol = occt.getVolume(outwardArcEvo.result);
      expect(arcVol).toBeGreaterThan(2700);
      expect(arcVol).toBeLessThan(2912);

      // 3. Empirical catch: raw occt.shellWithHistory with facesToRemove = [] falls back
      // to an inward solid offset (6 faces, 16*16*6 = 1536 mm³) rather than a 12-face hollow cavity.
      const emptyRemoveEvo = occt.shellWithHistory(
        box,
        [],
        2,
        1e-4,
        inputHashes,
        HASH_UPPER_BOUND,
        JoinType.Intersection,
      );
      temps.push(emptyRemoveEvo.result);
      expect(occt.isValid(emptyRemoveEvo.result)).toBe(true);
      expect(occt.subShapeCount(emptyRemoveEvo.result, 'face')).toBe(6);
      expect(occt.getVolume(emptyRemoveEvo.result)).toBeCloseTo(1536, 2);

      // True closed hollow cavity (12 faces, 4000 - 1536 = 2464 mm³) is cleanly produced
      // via offsetWithHistory(box, -thickness) subtracted from box.
      const innerCavityEvo = occt.offsetWithHistory(
        box,
        -2,
        1e-4,
        inputHashes,
        HASH_UPPER_BOUND,
        JoinType.Intersection,
      );
      temps.push(innerCavityEvo.result);
      const cavityHashes = occt.subShapeHashes(innerCavityEvo.result, 'face', HASH_UPPER_BOUND);
      const closedHollowEvo = occt.booleanOp(BooleanOp.Cut, [box], [innerCavityEvo.result], {
        fuzzyValue: 1e-4,
        simplifyAngularTolerance: 1e-4,
        hashUpperBound: HASH_UPPER_BOUND,
        inputFaceHashes: [...inputHashes, ...cavityHashes],
      });
      temps.push(closedHollowEvo.result);
      expect(occt.isValid(closedHollowEvo.result)).toBe(true);
      expect(occt.subShapeCount(closedHollowEvo.result, 'face')).toBe(12);
      expect(occt.getVolume(closedHollowEvo.result)).toBeCloseTo(2464, 2);
    } finally {
      for (const h of temps) {
        occt.release(h);
      }
    }
    expect(occt.shapeCount).toBe(0);
  });

  it('locks occt.circularPattern angle semantics (step = angle / count, seed included at i = 0)', () => {
    const temps: ShapeHandle[] = [];
    try {
      const seed = occt.makeBox(2, 2, 2);
      temps.push(seed);
      const shifted = occt.translate(seed, 9, -1, 0); // CoM at (10, 0, 1)
      temps.push(shifted);

      // Empirical result: circularPattern(shape, center, axis, angle, count) places `count`
      // instances (including seed at i = 0) spaced by `angle / count` radians!
      // For angle = π/2 (90°), count = 4 -> 0°, 22.5°, 45°, 67.5°.
      const patterned = occt.circularPattern(
        shifted,
        { x: 0, y: 0, z: 0 },
        { x: 0, y: 0, z: 1 },
        Math.PI / 2,
        4,
      );
      temps.push(patterned);

      const solids = occt.getSubShapes(patterned, 'solid');
      temps.push(...solids);
      expect(solids).toHaveLength(4);

      const anglesDeg = solids.map((s) => {
        const com = occt.getCenterOfMass(s);
        return (Math.atan2(com.y, com.x) * 180) / Math.PI;
      });
      expect(anglesDeg[0]).toBeCloseTo(0, 3);
      expect(anglesDeg[1]).toBeCloseTo(22.5, 3);
      expect(anglesDeg[2]).toBeCloseTo(45, 3);
      expect(anglesDeg[3]).toBeCloseTo(67.5, 3);
    } finally {
      for (const h of temps) {
        occt.release(h);
      }
    }
    expect(occt.shapeCount).toBe(0);
  });

  it('locks EvolutionData.*Indexed layouts and edgeToFaceMap seam detection', () => {
    const temps: ShapeHandle[] = [];
    try {
      // 1. Boolean cut with EvolutionData.*Indexed
      const box = occt.makeBox(20, 20, 10);
      temps.push(box);
      const boxFaceHashes = occt.subShapeHashes(box, 'face', HASH_UPPER_BOUND);

      const cylRaw = occt.makeCylinder(4, 14);
      temps.push(cylRaw);
      const cyl = occt.translate(cylRaw, 10, 10, -2);
      temps.push(cyl);
      const cylFaceHashes = occt.subShapeHashes(cyl, 'face', HASH_UPPER_BOUND);

      const cutEvo = occt.booleanOp(BooleanOp.Cut, [box], [cyl], {
        fuzzyValue: 1e-4,
        simplifyAngularTolerance: 1e-4,
        hashUpperBound: HASH_UPPER_BOUND,
        inputFaceHashes: [...boxFaceHashes, ...cylFaceHashes],
      });
      temps.push(cutEvo.result);
      expect(cutEvo.resultCounts).toEqual([7, 15]);
      expect(cutEvo.modifiedIndexed.length).toBeGreaterThan(0);
      expect(cutEvo.deletedIndexed.length).toBeGreaterThan(0);

      // 2. ExtrudeWithHistory & RevolveWithHistory
      const e0 = occt.makeLineEdge({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 });
      const e1 = occt.makeLineEdge({ x: 10, y: 0, z: 0 }, { x: 10, y: 10, z: 0 });
      const e2 = occt.makeLineEdge({ x: 10, y: 10, z: 0 }, { x: 0, y: 10, z: 0 });
      const e3 = occt.makeLineEdge({ x: 0, y: 10, z: 0 }, { x: 0, y: 0, z: 0 });
      temps.push(e0, e1, e2, e3);
      const wire = occt.makeWire([e0, e1, e2, e3]);
      temps.push(wire);
      const face = occt.makeFace(wire);
      temps.push(face);
      const faceHashes = occt.subShapeHashes(face, 'face', HASH_UPPER_BOUND);

      const extEvo = occt.extrudeWithHistory(face, 0, 0, 5, faceHashes, HASH_UPPER_BOUND);
      temps.push(extEvo.result);
      expect(extEvo.resultCounts).toEqual([6, 12]);
      expect(extEvo.firstShapeIndexed).toHaveLength(1);
      expect(extEvo.lastShapeIndexed).toHaveLength(1);
      expect(extEvo.edgeGeneratedIndexed.length).toBe(20); // 4 edges * 5 ints [0, edgePos, 1, 4, facePos]

      const revFace = occt.translate(face, 5, 0, 0);
      temps.push(revFace);
      const revFaceHashes = occt.subShapeHashes(revFace, 'face', HASH_UPPER_BOUND);
      const revEvo = occt.revolveWithHistory(
        revFace,
        { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } },
        Math.PI,
        revFaceHashes,
        HASH_UPPER_BOUND,
      );
      temps.push(revEvo.result);
      expect(revEvo.resultCounts).toEqual([6, 12]);
      expect(revEvo.firstShapeIndexed).toHaveLength(1);
      expect(revEvo.lastShapeIndexed).toHaveLength(1);
      expect(revEvo.edgeGeneratedIndexed.length).toBe(20);

      // 3. FilletWithHistory & ChamferWithHistory
      const boxEdges = occt.getSubShapes(box, 'edge');
      temps.push(...boxEdges);
      const filletEvo = occt.filletWithHistory(
        box,
        [boxEdges[0]!],
        2,
        boxFaceHashes,
        HASH_UPPER_BOUND,
      );
      temps.push(filletEvo.result);
      expect(filletEvo.resultCounts).toEqual([7, 15]);
      expect(filletEvo.edgeGeneratedIndexed).toHaveLength(5);

      const chamferEvo = occt.chamferWithHistory(
        box,
        [boxEdges[0]!],
        2,
        boxFaceHashes,
        HASH_UPPER_BOUND,
      );
      temps.push(chamferEvo.result);
      expect(chamferEvo.resultCounts).toEqual([7, 15]);
      expect(chamferEvo.edgeGeneratedIndexed).toHaveLength(5);

      // 4. edgeToFaceMap seam edge detection on cylinder (3 edges: 2 circular rims + 1 seam).
      const ce2f = occt.edgeToFaceMap(cylRaw, HASH_UPPER_BOUND);
      const cylEdgeHashes = occt.subShapeHashes(cylRaw, 'edge', HASH_UPPER_BOUND);
      const edgeOccurrences = new Map<number, number>();
      const edgeUniqueFaces = new Map<number, Set<number>>();
      let cursor = 0;
      while (cursor < ce2f.length) {
        const eh = ce2f[cursor++]!;
        const count = ce2f[cursor++]!;
        edgeOccurrences.set(eh, (edgeOccurrences.get(eh) ?? 0) + 1);
        let fset = edgeUniqueFaces.get(eh);
        if (fset === undefined) {
          fset = new Set<number>();
          edgeUniqueFaces.set(eh, fset);
        }
        for (let k = 0; k < count; k++) {
          fset.add(ce2f[cursor++]!);
        }
      }
      const seamEdges = cylEdgeHashes.filter(
        (eh) => (edgeUniqueFaces.get(eh)?.size ?? 0) === 1 && (edgeOccurrences.get(eh) ?? 0) >= 2,
      );
      expect(cylEdgeHashes).toHaveLength(3);
      expect(seamEdges).toHaveLength(1);
    } finally {
      for (const h of temps) {
        occt.release(h);
      }
    }
    expect(occt.shapeCount).toBe(0);
  });
});
