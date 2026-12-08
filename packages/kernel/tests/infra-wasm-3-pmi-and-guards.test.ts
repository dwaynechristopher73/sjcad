import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OcctKernel, type ShapeHandle } from 'occt-wasm';
import { createOcctWasmKernel, type BRepKernel } from '../src/index.js';

/**
 * Build a minimal valid ISO 10303-21 STEP AP214 file containing a single face
 * backed by a `RECTANGULAR_TRIMMED_SURFACE` over a finite bilinear `B_SPLINE_SURFACE_WITH_KNOTS`
 * parameterized on U in [0, 1], V in [0, 1] spanning [0, 10] x [0, 10] mm on Z = 0.
 *
 * Used to exercise OCCT's `StepToGeom::MakeRectangularTrimmedSurface` ->
 * `Geom_RectangularTrimmedSurface::SetTrim` bounded UV clamp (`006-trimmed-surface-uv-clamp.patch`)
 * and negative controls offline with zero external fixtures.
 */
function buildTrimmedBsplineFaceStep(u1: number, u2: number, v1: number, v2: number): string {
  return [
    'ISO-10303-21;',
    'HEADER;',
    "FILE_DESCRIPTION(('SJ Cad UV trim probe'),'2;1');",
    "FILE_NAME('uv_trim_probe.step','2026-12-08T00:00:00',(''),(''),'','','');",
    "FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));",
    'ENDSEC;',
    'DATA;',
    "#10 = APPLICATION_CONTEXT('automotive design');",
    "#11 = APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#10);",
    "#12 = PRODUCT_CONTEXT('',#10,'mechanical');",
    "#13 = PRODUCT('TrimProbe','TrimProbe','',(#12));",
    "#14 = PRODUCT_DEFINITION_FORMATION('','',#13);",
    "#15 = PRODUCT_DEFINITION_CONTEXT('part definition',#10,'design');",
    "#16 = PRODUCT_DEFINITION('design','',#14,#15);",
    "#17 = PRODUCT_DEFINITION_SHAPE('','',#16);",
    '#20 = ( LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.) );',
    '#21 = ( NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.) );',
    '#22 = ( NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT() );',
    "#23 = UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-07),#20,'distance_accuracy_value','');",
    "#24 = ( GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#23)) GLOBAL_UNIT_ASSIGNED_CONTEXT((#20,#21,#22)) REPRESENTATION_CONTEXT('Context3D','3D Context') );",
    "#30 = CARTESIAN_POINT('',(0.,0.,0.));",
    "#31 = CARTESIAN_POINT('',(10.,0.,0.));",
    "#32 = CARTESIAN_POINT('',(0.,10.,0.));",
    "#33 = CARTESIAN_POINT('',(10.,10.,0.));",
    "#34 = DIRECTION('',(0.,0.,1.));",
    "#35 = DIRECTION('',(1.,0.,0.));",
    "#36 = AXIS2_PLACEMENT_3D('',#30,#34,#35);",
    '#40 = B_SPLINE_SURFACE_WITH_KNOTS(\'\',1,1,((#30,#32),(#31,#33)),.UNSPECIFIED.,.F.,.F.,.F.,(2,2),(2,2),(0.,1.),(0.,1.),.UNSPECIFIED.);',
    `#41 = RECTANGULAR_TRIMMED_SURFACE('',#40,${String(u1)},${String(u2)},${String(v1)},${String(v2)},.T.,.T.);`,
    '#50 = VERTEX_POINT(\'\',#30);',
    '#51 = VERTEX_POINT(\'\',#31);',
    '#52 = VERTEX_POINT(\'\',#33);',
    '#53 = VERTEX_POINT(\'\',#32);',
    "#54 = VECTOR('',#35,1.);",
    "#55 = DIRECTION('',(0.,1.,0.));",
    "#56 = VECTOR('',#55,1.);",
    "#57 = DIRECTION('',(-1.,0.,0.));",
    "#58 = VECTOR('',#57,1.);",
    "#59 = DIRECTION('',(0.,-1.,0.));",
    "#60 = VECTOR('',#59,1.);",
    "#61 = LINE('',#30,#54);",
    "#62 = LINE('',#31,#56);",
    "#63 = LINE('',#33,#58);",
    "#64 = LINE('',#32,#60);",
    "#65 = EDGE_CURVE('',#50,#51,#61,.T.);",
    "#66 = EDGE_CURVE('',#51,#52,#62,.T.);",
    "#67 = EDGE_CURVE('',#52,#53,#63,.T.);",
    "#68 = EDGE_CURVE('',#53,#50,#64,.T.);",
    "#69 = ORIENTED_EDGE('',*,*,#65,.T.);",
    "#70 = ORIENTED_EDGE('',*,*,#66,.T.);",
    "#71 = ORIENTED_EDGE('',*,*,#67,.T.);",
    "#72 = ORIENTED_EDGE('',*,*,#68,.T.);",
    "#73 = EDGE_LOOP('',(#69,#70,#71,#72));",
    "#74 = FACE_OUTER_BOUND('',#73,.T.);",
    "#75 = ADVANCED_FACE('',(#74),#41,.T.);",
    "#76 = OPEN_SHELL('',(#75));",
    "#77 = SHELL_BASED_SURFACE_MODEL('',(#76));",
    "#78 = MANIFOLD_SURFACE_SHAPE_REPRESENTATION('',(#36,#77),#24);",
    '#79 = SHAPE_DEFINITION_REPRESENTATION(#17,#78);',
    'ENDSEC;',
    'END-ISO-10303-21;',
  ].join('\n');
}

function findPlanarFaceByNormal(
  occt: OcctKernel,
  solid: ShapeHandle,
  target: readonly [number, number, number],
): ShapeHandle {
  const faces = occt.getSubShapes(solid, 'face');
  for (const face of faces) {
    if (occt.surfaceType(face) !== 'plane') {
      continue;
    }
    const uv = occt.uvBounds(face);
    const n = occt.surfaceNormal(face, 0.5 * (uv.uMin + uv.uMax), 0.5 * (uv.vMin + uv.vMax));
    const dot = n.x * target[0] + n.y * target[1] + n.z * target[2];
    if (dot >= 0.999) {
      return face;
    }
  }
  throw new Error(`Planar face not found for normal [${target.join(', ')}]`);
}

function findCylindricalFace(occt: OcctKernel, solid: ShapeHandle): ShapeHandle {
  const faces = occt.getSubShapes(solid, 'face');
  for (const face of faces) {
    if (occt.surfaceType(face) === 'cylinder') {
      return face;
    }
  }
  throw new Error('Cylindrical face not found on solid');
}

describe('INFRA-WASM-3 custom occt-wasm (5.18.6-sjcad.3) PMI Ex, AddOptimal BBox & UV Trim Guard', () => {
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

  describe('1. Full ISO 10303-242 Semantic PMI Ex bindings (XCAFDoc_DimTolTool)', () => {
    it('round-trips all 7 GD&T characteristics, Ø diameter zone, RFS/MMC/LMC, [A][B][C] datums, 0.0001 mm horology tol, and xcafGetDatums at <= 1e-9 mm with P-13 = 0', () => {
      const mark = occt.checkpoint();
      try {
        // Machined plate (60 x 40 x 15 mm) with Ø10 mm through bore at center
        const plate = occt.makeBox(60, 40, 15);
        const boreCyl = occt.translate(occt.makeCylinder(5, 25), 30, 20, -5);
        const drilled = occt.cut(plate, boreCyl);

        const faceDatumA = findPlanarFaceByNormal(occt, drilled, [0, 0, -1]);
        const faceDatumB = findPlanarFaceByNormal(occt, drilled, [0, -1, 0]);
        const faceDatumC = findPlanarFaceByNormal(occt, drilled, [-1, 0, 0]);
        const faceTop = findPlanarFaceByNormal(occt, drilled, [0, 0, 1]);
        const faceSide = findPlanarFaceByNormal(occt, drilled, [1, 0, 0]);
        const faceBore = findCylindricalFace(occt, drilled);

        const doc = occt.createXCAFDocument();
        let step = '';
        try {
          const partTag = doc.addShape(drilled, { name: 'PmiMachinedPlate' });
          const subA = doc.addSubShape(partTag, faceDatumA);
          const subB = doc.addSubShape(partTag, faceDatumB);
          const subC = doc.addSubShape(partTag, faceDatumC);
          const subTop = doc.addSubShape(partTag, faceTop);
          const subSide = doc.addSubShape(partTag, faceSide);
          const subBore = doc.addSubShape(partTag, faceBore);

          const datumA = doc.addDatum(subA, 'A', 'Primary bottom face', 'A');
          const datumB = doc.addDatum(subB, 'B', 'Secondary front face', 'B');
          const datumC = doc.addDatum(subC, 'C', 'Tertiary left face', 'C');

          // All 7 Wave 19 GD&T characteristics (OCCT XCAFDimTolObjects_GeomToleranceType codes):
          // CircularRunout=2, Concentricity=5, Flatness=7, Parallelism=8,
          // Perpendicularity=9, Position=10, TotalRunout=15
          doc.addGeomToleranceEx(subA, 7, 0.01, 0, 0, [], [], 'Flatness_A');
          doc.addGeomToleranceEx(subSide, 9, 0.025, 0, 0, [datumA], [0], 'Perp_A');
          doc.addGeomToleranceEx(subTop, 8, 0.02, 0, 2, [datumA], [0], 'Parallel_LMC_A');
          doc.addGeomToleranceEx(
            subBore,
            10,
            0.05,
            1, // Diameter Ø
            1, // MMC
            [datumA, datumB, datumC],
            [0, 1, 0], // [A][B Ⓜ][C]
            'Pos_Bore_ABC',
          );
          doc.addGeomToleranceEx(
            subBore,
            5,
            0.0001, // 0.1 µm horology precision floor!
            1, // Diameter Ø
            0, // RFS
            [datumA],
            [0],
            'Conc_Horology_A',
          );
          doc.addGeomToleranceEx(subBore, 2, 0.015, 0, 0, [datumA], [0], 'CircRunout_A');
          doc.addGeomToleranceEx(subBore, 15, 0.02, 0, 0, [datumA], [0], 'TotalRunout_A');

          // In-memory xcafGetDatums must return deduplicated A, B, C
          const memDatums = doc.getDatums();
          expect(memDatums.map((d) => d.name)).toEqual(['A', 'B', 'C']);

          step = doc.exportSTEP({ unit: 'mm', schema: 'AP242' });
        } finally {
          doc.close();
        }

        // Verify ISO 10303-242 Part 21 semantic PMI entities emitted natively by OCCT V8.0.2
        expect(step).toContain('AP242_MANAGED_MODEL_BASED_3D_ENGINEERING');
        expect(step).toContain('FLATNESS_TOLERANCE');
        expect(step).toContain('PERPENDICULARITY_TOLERANCE');
        expect(step).toContain('PARALLELISM_TOLERANCE');
        expect(step).toContain('POSITION_TOLERANCE');
        expect(step).toContain('CONCENTRICITY_TOLERANCE');
        expect(step).toContain('CIRCULAR_RUNOUT_TOLERANCE');
        expect(step).toContain('TOTAL_RUNOUT_TOLERANCE');
        expect(step).toContain('MAXIMUM_MATERIAL_REQUIREMENT');
        expect(step).toContain('LEAST_MATERIAL_REQUIREMENT');
        expect(step).toContain("TOLERANCE_ZONE_FORM('cylindrical or circular')");
        expect(step).toContain('DATUM_SYSTEM(');
        expect(step).toContain('DATUM_REFERENCE_COMPARTMENT(');
        expect(step).toContain('DATUM_FEATURE(');
        // Deduplicated STEP DATUM entities (strictly 3: A, B, C — not duplicated per FCF!)
        expect((step.match(/\bDATUM\(/g) ?? []).length).toBe(3);

        const imported = occt.importXCAFFromSTEP(step);
        try {
          const datums = imported.getDatums();
          expect(datums.map((d) => d.name)).toEqual(['A', 'B', 'C']);

          const tols = imported.getGeomTolerancesEx();
          expect(tols).toHaveLength(7);

          const byType = new Map(tols.map((t) => [t.tolType, t]));

          // 1. Flatness: 0.010 mm, None, RFS, []
          const flat = byType.get(7)!;
          expect(Math.abs(flat.value - 0.01)).toBeLessThanOrEqual(1e-9);
          expect(flat.typeOfValue).toBe(0);
          expect(flat.matReqModif).toBe(0);
          expect(flat.datumNames).toEqual([]);
          expect(flat.datumModifiers).toEqual([]);

          // 2. Perpendicularity: 0.025 mm, None, RFS, [A]
          const perp = byType.get(9)!;
          expect(Math.abs(perp.value - 0.025)).toBeLessThanOrEqual(1e-9);
          expect(perp.typeOfValue).toBe(0);
          expect(perp.matReqModif).toBe(0);
          expect(perp.datumNames).toEqual(['A']);
          expect(perp.datumModifiers).toEqual(['RFS']);

          // 3. Parallelism: 0.020 mm, None, LMC, [A]
          const par = byType.get(8)!;
          expect(Math.abs(par.value - 0.02)).toBeLessThanOrEqual(1e-9);
          expect(par.typeOfValue).toBe(0);
          expect(par.matReqModif).toBe(2);
          expect(par.datumNames).toEqual(['A']);
          expect(par.datumModifiers).toEqual(['RFS']);

          // 4. Position: Ø0.050 mm MMC, [A][B MMC][C]
          const pos = byType.get(10)!;
          expect(Math.abs(pos.value - 0.05)).toBeLessThanOrEqual(1e-9);
          expect(pos.typeOfValue).toBe(1);
          expect(pos.matReqModif).toBe(1);
          expect(pos.datumNames).toEqual(['A', 'B', 'C']);
          expect(pos.datumModifiers).toEqual(['RFS', 'MMC', 'RFS']);

          // 5. Concentricity: Ø0.0001 mm (0.1 µm horology floor), RFS, [A]
          const conc = byType.get(5)!;
          expect(Math.abs(conc.value - 0.0001)).toBeLessThanOrEqual(1e-9);
          expect(conc.typeOfValue).toBe(1);
          expect(conc.matReqModif).toBe(0);
          expect(conc.datumNames).toEqual(['A']);
          expect(conc.datumModifiers).toEqual(['RFS']);

          // 6. Circular Runout: 0.015 mm, None, RFS, [A]
          const cr = byType.get(2)!;
          expect(Math.abs(cr.value - 0.015)).toBeLessThanOrEqual(1e-9);
          expect(cr.typeOfValue).toBe(0);
          expect(cr.matReqModif).toBe(0);
          expect(cr.datumNames).toEqual(['A']);
          expect(cr.datumModifiers).toEqual(['RFS']);

          // 7. Total Runout: 0.020 mm, None, RFS, [A]
          const tr = byType.get(15)!;
          expect(Math.abs(tr.value - 0.02)).toBeLessThanOrEqual(1e-9);
          expect(tr.typeOfValue).toBe(0);
          expect(tr.matReqModif).toBe(0);
          expect(tr.datumNames).toEqual(['A']);
          expect(tr.datumModifiers).toEqual(['RFS']);

          // Legacy getGeomTolerances() remains 100% backward-compatible with exact datum precedence
          const legacyTols = imported.getGeomTolerances();
          expect(legacyTols).toHaveLength(7);
          const legacyPos = legacyTols.find((t) => t.tolType === 10);
          expect(legacyPos?.datumNames).toEqual(['A', 'B', 'C']);
        } finally {
          imported.close();
        }
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });

    it('isolates per-FCF shared-datum precedence ([A][B] vs [B][A]) & per-datum modifiers and enforces validation traps with P-13 = 0', () => {
      const mark = occt.checkpoint();
      try {
        const block = occt.makeBox(40, 30, 20);
        const faceA = findPlanarFaceByNormal(occt, block, [0, 0, -1]);
        const faceB = findPlanarFaceByNormal(occt, block, [0, -1, 0]);
        const faceTop = findPlanarFaceByNormal(occt, block, [0, 0, 1]);
        const faceSide = findPlanarFaceByNormal(occt, block, [1, 0, 0]);

        const doc = occt.createXCAFDocument();
        let step = '';
        try {
          const partTag = doc.addShape(block, { name: 'SharedDatumBlock' });
          const subA = doc.addSubShape(partTag, faceA);
          const subB = doc.addSubShape(partTag, faceB);
          const subTop = doc.addSubShape(partTag, faceTop);
          const subSide = doc.addSubShape(partTag, faceSide);

          const datumA = doc.addDatum(subA, 'A', 'Datum A base', 'A');
          const datumB = doc.addDatum(subB, 'B', 'Datum B side', 'B');

          // FCF #1: Position Ø0.050 mm MMC referencing [A (RFS)][B (MMC)]
          doc.addGeomToleranceEx(subTop, 10, 0.05, 1, 1, [datumA, datumB], [0, 1], 'FCF_AB');
          // FCF #2: Perpendicularity 0.012 mm LMC referencing REVERSED [B (LMC)][A (MMC)]
          doc.addGeomToleranceEx(subSide, 9, 0.012, 0, 2, [datumB, datumA], [2, 1], 'FCF_BA');

          // Verify in-memory BEFORE STEP export (001:480-491 used to overwrite FCF #1!)
          const memTols = doc.getGeomTolerancesEx();
          expect(memTols).toHaveLength(2);
          const memAB = memTols.find((t) => t.tolType === 10)!;
          const memBA = memTols.find((t) => t.tolType === 9)!;
          expect(memAB.datumNames).toEqual(['A', 'B']);
          expect(memAB.datumModifiers).toEqual(['RFS', 'MMC']);
          expect(memBA.datumNames).toEqual(['B', 'A']);
          expect(memBA.datumModifiers).toEqual(['LMC', 'MMC']);

          // Negative validation controls must throw cleanly without corrupting document or leaking shapes
          const countBefore = occt.shapeCount;
          expect(() => doc.addGeomToleranceEx(subTop, 0, 0.01, 0, 0, [], [], '')).toThrow(
            /tolType out of range/i,
          );
          expect(() => doc.addGeomToleranceEx(subTop, 16, 0.01, 0, 0, [], [], '')).toThrow(
            /tolType out of range/i,
          );
          expect(() => doc.addGeomToleranceEx(subTop, 7, -0.01, 0, 0, [], [], '')).toThrow(
            /non-negative finite/i,
          );
          expect(() => doc.addGeomToleranceEx(subTop, 7, Number.NaN, 0, 0, [], [], '')).toThrow(
            /non-negative finite/i,
          );
          expect(() => doc.addGeomToleranceEx(subTop, 10, 0.05, 3, 0, [datumA], [0], '')).toThrow(
            /typeOfValue out of range/i,
          );
          expect(() => doc.addGeomToleranceEx(subTop, 10, 0.05, 1, 3, [datumA], [0], '')).toThrow(
            /matReqModif out of range/i,
          );
          expect(() =>
            doc.addGeomToleranceEx(subTop, 10, 0.05, 1, 0, [datumA, datumB], [0], ''),
          ).toThrow(/datumModifiers length/i);
          expect(() => doc.addGeomToleranceEx(subTop, 10, 0.05, 1, 0, [datumA], [3], '')).toThrow(
            /datumModifier entry out of range/i,
          );
          expect(() => doc.addGeomToleranceEx(subTop, 10, 0.05, 1, 0, [subTop], [0], '')).toThrow(
            /not a datum label/i,
          );
          expect(occt.shapeCount).toBe(countBefore);

          step = doc.exportSTEP({ unit: 'mm', schema: 'AP242' });
        } finally {
          doc.close();
        }

        // STEP file must contain strictly 2 deduplicated DATUM entities (A and B)
        expect((step.match(/\bDATUM\(/g) ?? []).length).toBe(2);

        const imported = occt.importXCAFFromSTEP(step);
        try {
          expect(imported.getDatums().map((d) => d.name)).toEqual(['A', 'B']);
          const tols = imported.getGeomTolerancesEx();
          expect(tols).toHaveLength(2);

          const fcfAB = tols.find((t) => t.tolType === 10)!;
          expect(Math.abs(fcfAB.value - 0.05)).toBeLessThanOrEqual(1e-9);
          expect(fcfAB.typeOfValue).toBe(1);
          expect(fcfAB.matReqModif).toBe(1);
          expect(fcfAB.datumNames).toEqual(['A', 'B']);
          expect(fcfAB.datumModifiers).toEqual(['RFS', 'MMC']);

          const fcfBA = tols.find((t) => t.tolType === 9)!;
          expect(Math.abs(fcfBA.value - 0.012)).toBeLessThanOrEqual(1e-9);
          expect(fcfBA.typeOfValue).toBe(0);
          expect(fcfBA.matReqModif).toBe(2);
          expect(fcfBA.datumNames).toEqual(['B', 'A']);
          expect(fcfBA.datumModifiers).toEqual(['LMC', 'MMC']);
        } finally {
          imported.close();
        }
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
    });
  });

  describe('2. BRepBndLib::AddOptimal fallback & immutable 1e12 mm BBox guard', () => {
    it('meshes finite curved/toroidal shapes cleanly while rejecting 1e13 mm extreme shapes with P-13 = 0', () => {
      const mark = occt.checkpoint();
      try {
        // Finite curved shapes (torus + sphere) mesh & compute tight bounds cleanly
        const torus = occt.makeTorus(25, 6);
        const bbPrecise = occt.getBoundingBox(torus, { precise: true });
        const bbLoose = occt.getBoundingBox(torus, { precise: false });
        expect(Math.abs(bbPrecise.xmax - bbPrecise.xmin - 62)).toBeLessThanOrEqual(1e-5);
        expect(Math.abs(bbPrecise.zmax - bbPrecise.zmin - 12)).toBeLessThanOrEqual(1e-5);
        expect(Number.isFinite(bbLoose.xmax - bbLoose.xmin)).toBe(true);
        const mesh = occt.tessellate(torus, { linearDeflection: 0.1, angularDeflection: 0.5 });
        expect(mesh.indices.length).toBeGreaterThan(0);

        // 00000754-class extreme shape (1e13 mm): AddOptimal STILL computes > 1e12 mm -> hard refusal!
        const huge = occt.makeBox(1e13, 1e13, 1e13);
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

      // Verify via BRepKernel adapter as well
      const hugeBox = kernel.createBox({ width: 1e13, depth: 1e13, height: 1e13 });
      try {
        expect(() => kernel.tessellate(hugeBox, { linearDeflection: 0.1 })).toThrow(
          /exceeds 1e12 mm safe mesh limit/i,
        );
      } finally {
        kernel.releaseShape(hugeBox);
      }
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    });
  });

  describe('3. Bounded Geom_RectangularTrimmedSurface UV clamp & negative controls', () => {
    it('clamps slight finite boundary overshoot cleanly while rejecting grossly invalid, inverted, and disjoint trims with P-13 = 0', () => {
      const mark = occt.checkpoint();
      try {
        // Case A: Exact valid trim [0, 1] x [0, 1] -> area = 100.0 mm² (zero deviation)
        const exactStep = buildTrimmedBsplineFaceStep(0, 1, 0, 1);
        const exactShape = occt.importStep(exactStep);
        expect(occt.isValid(exactShape)).toBe(true);
        expect(Math.abs(occt.getSurfaceArea(exactShape) - 100)).toBeLessThanOrEqual(1e-6);

        // Case B: Slight boundary overshoot [-0.005, 1.005] (0.005 <= max(1e-2, 1e-2*1) = 0.01)
        // Previously threw Standard_ConstructionError("Geom_RectangularTrimmedSurface::V parameters out of range")
        const slightStep = buildTrimmedBsplineFaceStep(-0.005, 1.005, -0.005, 1.005);
        const slightShape = occt.importStep(slightStep);
        expect(occt.isValid(slightShape)).toBe(true);
        expect(Math.abs(occt.getSurfaceArea(slightShape) - 100)).toBeLessThanOrEqual(1e-6);
        const slightMesh = occt.tessellate(slightShape, {
          linearDeflection: 0.1,
          angularDeflection: 0.5,
        });
        expect(slightMesh.indices.length).toBeGreaterThan(0);

        // Helper: verify grossly invalid / inverted / disjoint trims are NOT silently accepted
        // (StepToGeom catches Standard_ConstructionError -> returns null surface -> import throws or 0 faces)
        const assertTrimRejected = (stepText: string): void => {
          const before = occt.shapeCount;
          let imported: ShapeHandle | null = null;
          let threw = false;
          try {
            imported = occt.importStep(stepText);
          } catch {
            threw = true;
          }
          if (!threw && imported !== null) {
            const faces = occt.getSubShapes(imported, 'face');
            // Must NOT yield a valid face with the rejected trimmed surface
            expect(faces.length).toBe(0);
            occt.release(imported);
          }
          expect(occt.shapeCount).toBe(before);
        };

        // Case C: Grossly invalid overshoot (-0.5..1.5, overshoot 0.5 >> 0.01) -> MUST still throw in SetTrim
        assertTrimRejected(buildTrimmedBsplineFaceStep(0, 1, -0.5, 1.5));

        // Case D: Inverted out-of-range trim (V1 = 1.005 > V2 = -0.005) -> MUST still throw in SetTrim
        assertTrimRejected(buildTrimmedBsplineFaceStep(0, 1, 1.005, -0.005));

        // Case E: Disjoint trim completely outside domain ([1.002, 1.008]) -> MUST still throw in SetTrim
        assertTrimRejected(buildTrimmedBsplineFaceStep(0, 1, 1.002, 1.008));
      } finally {
        occt.releaseSince(mark);
      }
      expect(occt.shapeCount).toBe(0);
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    });
  });
});
