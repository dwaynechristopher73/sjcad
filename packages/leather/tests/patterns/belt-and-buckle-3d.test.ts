import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOcctWasmKernel, type BRepKernel } from '@sjcad/kernel';
import {
  decodeUtf8,
  exportStl,
  exportThreeMf,
  getCastingShrinkPreset,
  parseBinaryStl,
  readStoredZip,
  RESIN_PRINTER_CHORD_PRESETS,
  THREEMF_MODEL_CONTENT_TYPE,
} from '@sjcad/interchange';
import {
  BUCKLE_HARDWARE_FINISHES,
  LEATHER_COLOR_SWATCHES,
  getBuckleHardwareFinish,
  getLeatherColorSwatch,
  type LeatherColorId,
} from '../../src/hide-library.js';
import { buildBelt3DAssembly } from '../../src/patterns/belt-3d-builder.js';
import {
  buildBuckle3D,
  type BuckleStyleKind,
} from '../../src/patterns/buckle-3d-builder.js';
import { LeatherPatternError } from '../../src/patterns/pattern-schema.js';

const EXPECTED_SWATCH_PHYSICS_FK: Readonly<Record<LeatherColorId, string>> = {
  'horween-english-tan-dublin': 'horween-veg-retan-full-grain',
  'horween-natural-cxl': 'horween-veg-retan-full-grain',
  'horween-color8-cordovan': 'shell-cordovan-fg',
  'horween-brown-latigo': 'horween-veg-retan-full-grain',
  'horween-black-latigo': 'horween-veg-retan-full-grain',
  'wc-chestnut-bridle': 'wickett-and-craig-veg-tan-bridle',
  'wc-tan-bridle': 'wickett-and-craig-veg-tan-bridle',
  'wc-burgundy-bridle': 'wickett-and-craig-veg-tan-bridle',
  'wc-dark-brown-bridle': 'wickett-and-craig-veg-tan-bridle',
  'baker-australian-nut': 'oak-bark-bridle-fg',
  'baker-london-colour': 'oak-bark-bridle-fg',
  'baker-russet': 'oak-bark-bridle-fg',
  'hermes-gold': 'box-calf-chrome-fg',
  'hermes-etoupe': 'box-calf-chrome-fg',
  'oxblood-hornback': 'buttero-veg-tan-fg',
  'navy-alligator': 'buttero-veg-tan-fg',
  'chocolate-lizard': 'buttero-veg-tan-fg',
};

describe('R14b Realistic 3D Leather Belts, Sculpted Cast Buckles & Authentic Tannery Swatches (H8-T2)', () => {
  let kernel: BRepKernel;

  beforeAll(async () => {
    kernel = await createOcctWasmKernel();
  }, 60_000);

  afterAll(() => {
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
    kernel.dispose();
  });

  it('exposes all 17 tannery leather color swatches with exact R15 §2.3 physicsProfileId FKs & 6 hardware finishes', () => {
    expect(LEATHER_COLOR_SWATCHES).toHaveLength(17);
    expect(BUCKLE_HARDWARE_FINISHES).toHaveLength(6);

    for (const swatch of LEATHER_COLOR_SWATCHES) {
      expect(swatch.physicsProfileId).toBe(EXPECTED_SWATCH_PHYSICS_FK[swatch.id]);
      // Zero duplicated mechanical/DFM physics properties in hide-library.ts (ADR 022 §3)
      const rawKeys = Object.keys(swatch);
      expect(rawKeys).not.toContain('elasticModulusMpa');
      expect(rawKeys).not.toContain('laserCutSafe');
      expect(rawKeys).not.toContain('minSafeSkiveThicknessMm');
    }

    const dublin = getLeatherColorSwatch('horween-english-tan-dublin');
    expect(dublin.colorHex).toBe('#A56336');
    expect(dublin.physicsProfileId).toBe('horween-veg-retan-full-grain');
    expect(dublin.roughness).toBeGreaterThan(0.5);

    const cordovan = getLeatherColorSwatch('horween-color8-cordovan');
    expect(cordovan.colorHex).toBe('#4A1D24');
    expect(cordovan.physicsProfileId).toBe('shell-cordovan-fg');

    const fallbackSwatch = getLeatherColorSwatch('non-existent-swatch');
    expect(fallbackSwatch.id).toBe('horween-english-tan-dublin');

    const brass = getBuckleHardwareFinish('natural-brass');
    expect(brass.colorHex).toBe('#D4B45A');
    expect(brass.metalness).toBeGreaterThan(0.75);

    const fallbackFinish = getBuckleHardwareFinish('non-existent-finish');
    expect(fallbackFinish.id).toBe('natural-brass');
  });

  it.each([
    { style: 'heel-bar' as BuckleStyleKind, strapWidthMm: 38.1, clearanceMm: 1.4, expectedParts: 2 },
    { style: 'center-bar' as BuckleStyleKind, strapWidthMm: 31.75, clearanceMm: 1.4, expectedParts: 2 },
    { style: 'roller' as BuckleStyleKind, strapWidthMm: 38.1, clearanceMm: 1.4, expectedParts: 3 },
    { style: 'watch-tang' as BuckleStyleKind, strapWidthMm: 18.0, clearanceMm: 0.6, expectedParts: 2 },
  ])(
    'builds sculpted 3D $style buckle (actual B-Rep inner wall separation <= 1e-3 mm, curved frame + S-tongue, P-13 = 0)',
    ({ style, strapWidthMm, clearanceMm, expectedParts }) => {
      const res = buildBuckle3D(kernel, {
        style,
        strapWidthMm,
        strapClearanceMm: clearanceMm,
        finishId: style === 'watch-tang' ? 'brushed-stainless' : 'natural-brass',
        filletEdges: true,
      });
      try {
        expect(res.allValid).toBe(true);
        expect(res.parts).toHaveLength(expectedParts);
        expect(res.totalVolumeMm3).toBeGreaterThan(0);

        const expectedInnerW = strapWidthMm + clearanceMm;
        expect(Math.abs(res.innerWindowWidthMm - expectedInnerW)).toBeLessThanOrEqual(1e-3);

        // H8-T2: Measure ACTUAL B-Rep inner planar wall separation directly on frame faces (<= 1e-3 mm)
        const frameFaces = kernel.getFaceDescriptors(res.frameShapeId);
        const topInnerWalls = frameFaces.filter(
          (f) => f.surfaceKind === 'plane' && f.normal[1] < -0.99 && f.centroid[1] > 0,
        );
        const botInnerWalls = frameFaces.filter(
          (f) => f.surfaceKind === 'plane' && f.normal[1] > 0.99 && f.centroid[1] < 0,
        );
        expect(topInnerWalls.length).toBeGreaterThanOrEqual(1);
        expect(botInnerWalls.length).toBeGreaterThanOrEqual(1);
        const minTopInnerY = Math.min(...topInnerWalls.map((f) => f.centroid[1]));
        const maxBotInnerY = Math.max(...botInnerWalls.map((f) => f.centroid[1]));
        const measuredInnerW = minTopInnerY - maxBotInnerY;
        expect(Math.abs(measuredInnerW - expectedInnerW)).toBeLessThanOrEqual(1e-3);

        // Verify frame has genuine curved/cylindrical/filleted surfaces (NOT a 6-face rectangular box)
        const curvedFrameFaces = frameFaces.filter((f) => f.surfaceKind !== 'plane');
        expect(curvedFrameFaces.length).toBeGreaterThanOrEqual(4);

        // Verify sculpted S-curved tongue has curved/BSpline/cylindrical geometry
        const tongueFaces = kernel.getFaceDescriptors(res.tongueShapeId);
        const curvedTongueFaces = tongueFaces.filter((f) => f.surfaceKind !== 'plane');
        expect(curvedTongueFaces.length).toBeGreaterThanOrEqual(3);

        // Roller buckle must include a separate valid coaxial cylindrical roller sleeve sized strictly
        // between strapWidthMm and innerWindowWidthMm (`strapWidthMm < sleeveSpanY < innerWindowWidthMm`)
        if (style === 'roller') {
          expect(res.rollerShapeId).not.toBeNull();
          expect(kernel.isValidShape(res.rollerShapeId!)).toBe(true);
          expect(kernel.getVolume(res.rollerShapeId!)).toBeGreaterThan(500);
          const rollerBbox = kernel.getBoundingBox(res.rollerShapeId!);
          const sleeveSpanY = rollerBbox.max[1] - rollerBbox.min[1];
          expect(sleeveSpanY).toBeGreaterThan(strapWidthMm);
          expect(sleeveSpanY).toBeLessThan(expectedInnerW);
        }

        // Verify outer width exceeds inner strap opening cleanly
        const frameBbox = kernel.getBoundingBox(res.frameShapeId);
        const outerY = frameBbox.max[1] - frameBbox.min[1];
        expect(outerY).toBeGreaterThan(strapWidthMm + 4.0);
      } finally {
        res.releaseAll();
      }
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    },
    60_000,
  );

  it.each([
    { style: 'heel-bar' as BuckleStyleKind, strapWidthMm: 38.1, clearanceMm: 1.4 },
    { style: 'center-bar' as BuckleStyleKind, strapWidthMm: 38.1, clearanceMm: 1.4 },
    { style: 'roller' as BuckleStyleKind, strapWidthMm: 38.1, clearanceMm: 1.4 },
    { style: 'watch-tang' as BuckleStyleKind, strapWidthMm: 18.0, clearanceMm: 0.6 },
  ])(
    'verifies MG-4 casting draft (>= 2.0 deg), OR-03 shrink ratio (<= 1e-6) & X-10 watertight STL/3MF on $style buckle (P-13 = 0)',
    ({ style, strapWidthMm, clearanceMm }) => {
      const draftDeg = 2.5;
      const buckle = buildBuckle3D(kernel, {
        style,
        strapWidthMm,
        strapClearanceMm: clearanceMm,
        finishId: style === 'watch-tang' ? 'brushed-stainless' : 'natural-brass',
        filletEdges: true,
        draftDeg,
      });
      try {
        expect(buckle.allValid).toBe(true);
        expect(
          Math.abs(buckle.innerWindowWidthMm - (strapWidthMm + clearanceMm)),
        ).toBeLessThanOrEqual(1e-3);

        // Verify drafted vertical planar walls actually carry >= 2.0 deg casting draft relative to Z pull direction
        const faces = kernel.getFaceDescriptors(buckle.frameShapeId);
        const minExpectedSin = Math.sin((2.0 * Math.PI) / 180) - 1e-4;
        const draftedWalls = faces.filter(
          (f) =>
            f.surfaceKind === 'plane' &&
            Math.abs(f.normal[2]) >= minExpectedSin &&
            Math.abs(f.normal[2]) < 0.25,
        );
        expect(draftedWalls.length).toBeGreaterThanOrEqual(2);

        // Tessellate at resin casting chord tolerance for X-10 watertight STL/3MF + OR-03 shrink validation
        const chordTol = RESIN_PRINTER_CHORD_PRESETS['casting-pattern-default'].chordToleranceMm;
        const frameMesh = kernel.tessellate(buckle.frameShapeId, {
          linearDeflection: chordTol,
          angularDeflection: 0.25,
        });
        const brepVolumeMm3 = kernel.getVolume(buckle.frameShapeId);

        // 1:1 nominal watertight STL + volume delta <= 1e-3 rel
        const nominalStl = exportStl(frameMesh, {
          format: 'binary',
          solidName: `mg4_${style}_frame_nominal`,
          requireWatertight: true,
        });
        expect(nominalStl.watertightness.isWatertight).toBe(true);
        expect(nominalStl.watertightness.openBoundaryEdgeCount).toBe(0);
        expect(nominalStl.watertightness.nonManifoldEdgeCount).toBe(0);
        expect(nominalStl.watertightness.inconsistentWindingEdgeCount).toBe(0);
        expect(nominalStl.watertightness.hasConsistentOutwardNormals).toBe(true);
        const relVolDelta =
          Math.abs(nominalStl.watertightness.signedVolumeMm3 - brepVolumeMm3) / brepVolumeMm3;
        expect(relVolDelta).toBeLessThanOrEqual(1e-3);

        // Re-parse binary STL to verify 1:1 payload integrity
        const parsedStl = parseBinaryStl(nominalStl.payload as Uint8Array);
        expect(parsedStl.triangleCount).toBe(nominalStl.triangleCount);

        // OR-03 C83600 casting shrink compensation: verify scale ratio fidelity <= 1e-6
        const shrinkPreset = getCastingShrinkPreset('C83600');
        const scaledStl = exportStl(frameMesh, {
          format: 'binary',
          solidName: `mg4_${style}_frame_c83600`,
          shrink: { presetId: 'C83600', anchor: 'centroid' },
          requireWatertight: true,
        });
        expect(scaledStl.watertightness.isWatertight).toBe(true);
        expect(scaledStl.watertightness.openBoundaryEdgeCount).toBe(0);
        expect(scaledStl.watertightness.nonManifoldEdgeCount).toBe(0);
        expect(scaledStl.watertightness.hasConsistentOutwardNormals).toBe(true);

        const nomSpanX = nominalStl.boundsMaxMm[0] - nominalStl.boundsMinMm[0];
        const nomSpanY = nominalStl.boundsMaxMm[1] - nominalStl.boundsMinMm[1];
        const nomSpanZ = nominalStl.boundsMaxMm[2] - nominalStl.boundsMinMm[2];
        const sclSpanX = scaledStl.boundsMaxMm[0] - scaledStl.boundsMinMm[0];
        const sclSpanY = scaledStl.boundsMaxMm[1] - scaledStl.boundsMinMm[1];
        const sclSpanZ = scaledStl.boundsMaxMm[2] - scaledStl.boundsMinMm[2];
        expect(Math.abs(sclSpanX / nomSpanX - shrinkPreset.scaleFactor)).toBeLessThanOrEqual(1e-6);
        expect(Math.abs(sclSpanY / nomSpanY - shrinkPreset.scaleFactor)).toBeLessThanOrEqual(1e-6);
        expect(Math.abs(sclSpanZ / nomSpanZ - shrinkPreset.scaleFactor)).toBeLessThanOrEqual(1e-6);

        // X-10 watertight 3MF export with explicit unit="millimeter" (run on center-bar & roller)
        if (style === 'center-bar' || style === 'roller') {
          const tongueMesh = kernel.tessellate(buckle.tongueShapeId, {
            linearDeflection: chordTol,
            angularDeflection: 0.25,
          });
          const threeMf = exportThreeMf(
            [
              { name: `MG4_${style}_Frame`, mesh: frameMesh },
              { name: `MG4_${style}_Tongue`, mesh: tongueMesh },
            ],
            {
              title: `MG-4 Cast ${style} Buckle (C83600)`,
              shrink: { presetId: 'C83600', anchor: 'origin' },
              requireWatertight: true,
            },
          );
          expect(threeMf.mimeType).toBe(THREEMF_MODEL_CONTENT_TYPE);
          expect(threeMf.objectCount).toBe(2);
          for (const report of threeMf.watertightnessReports) {
            expect(report.isWatertight).toBe(true);
            expect(report.openBoundaryEdgeCount).toBe(0);
            expect(report.nonManifoldEdgeCount).toBe(0);
            expect(report.hasConsistentOutwardNormals).toBe(true);
          }
          const zipEntries = readStoredZip(threeMf.payload);
          const modelEntry = zipEntries.find((e) => e.path === '3D/3dmodel.model');
          expect(modelEntry).toBeDefined();
          const modelXml = decodeUtf8(modelEntry!.data);
          expect(modelXml).toContain('unit="millimeter"');
        }
      } finally {
        buckle.releaseAll();
      }
      expect(kernel.getActiveShapeCount()).toBe(0);
      expect(kernel.getWasmShapeCount()).toBe(0);
    },
    90_000,
  );

  it('builds complete realistic 3D buckled-loop leather belt assembly (Horween English Tan Dublin + Roller Buckle, P-13 = 0)', () => {
    const res = buildBelt3DAssembly(kernel, {
      belt: {
        sizeSystem: 'US',
        sizeValue: 36,
        widthMm: 38.1,
        stylePreset: 'heavy-gun',
        tipShape: 'english-point',
        holeShape: 'oval-teardrop',
      },
      leatherColorId: 'horween-english-tan-dublin',
      buckleStyle: 'roller',
      hardwareFinishId: 'natural-brass',
      displayMode: 'buckled-loop',
    });
    try {
      expect(res.allValid).toBe(true);
      // Strap coil + chape + contoured tip + wrapped 3D keeper + 2 brass fasteners + buckle frame + roller + tongue = 9 parts
      expect(res.parts).toHaveLength(9);
      expect(res.leatherSwatch.colorHex).toBe('#A56336');
      expect(res.leatherSwatch.physicsProfileId).toBe('horween-veg-retan-full-grain');
      expect(res.hardwareFinish.colorHex).toBe('#D4B45A');

      // Contoured tip must have cylindrical sizing holes punched cleanly through it (non-box)
      const tipPart = res.parts.find((p) => p.role === 'tip');
      expect(tipPart).toBeDefined();
      const tipFaces = kernel.getFaceDescriptors(tipPart!.shapeId);
      const punchedHoleFaces = tipFaces.filter((f) => f.surfaceKind === 'cylinder');
      expect(punchedHoleFaces.length).toBeGreaterThanOrEqual(2);

      // Coiled strap must have cylindrical curved walls (not a flat rectangle)
      const strapPart = res.parts.find((p) => p.role === 'strap');
      expect(strapPart).toBeDefined();
      const strapFaces = kernel.getFaceDescriptors(strapPart!.shapeId);
      expect(strapFaces.filter((f) => f.surfaceKind === 'cylinder').length).toBeGreaterThanOrEqual(4);
    } finally {
      res.releaseAll();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  }, 60_000);

  it('builds 1:1 flat-pattern 3D leather belt assembly matching L = F + S + T within <= 5e-2 mm & pierced holes (P-13 = 0)', () => {
    const res = buildBelt3DAssembly(kernel, {
      belt: {
        sizeSystem: 'US',
        sizeValue: 34,
        widthMm: 31.75,
        stylePreset: 'dress',
        tipShape: 'english-point',
      },
      leatherColorId: 'horween-color8-cordovan',
      buckleStyle: 'heel-bar',
      hardwareFinishId: 'polished-nickel',
      displayMode: 'flat-pattern',
    });
    try {
      expect(res.allValid).toBe(true);
      expect(res.parts).toHaveLength(7); // strap + chape + keeper + 2 fasteners + buckle frame + tongue

      const expectedL = res.belt2D.buckleFoldMmF + res.belt2D.sizeMmS + res.belt2D.tipLengthMmT;
      expect(Math.abs(res.belt2D.cutLengthMmL - expectedL)).toBeLessThanOrEqual(1e-9);

      const strapPart = res.parts.find((p) => p.role === 'strap')!;
      const lenX = strapPart.boundingBox.max[0] - strapPart.boundingBox.min[0];
      const widY = strapPart.boundingBox.max[1] - strapPart.boundingBox.min[1];
      const thickZ = strapPart.boundingBox.max[2] - strapPart.boundingBox.min[2];
      expect(Math.abs(lenX - expectedL)).toBeLessThanOrEqual(5e-2);
      expect(Math.abs(widY - 31.75)).toBeLessThanOrEqual(5e-2);
      expect(Math.abs(thickZ - res.belt2D.primaryPattern.leatherThicknessMm)).toBeLessThanOrEqual(5e-2);

      // Verify sizing holes + oblong prong slot + fastener holes pierced cleanly through the 3D solid
      expect(res.belt2D.primaryPattern.cutHoles.length).toBeGreaterThanOrEqual(6);
      const strapFaces = kernel.getFaceDescriptors(strapPart.shapeId);
      // Top + bottom + outer perimeter walls + pierced hole inner walls >> 20 faces
      expect(strapFaces.length).toBeGreaterThan(20);
      // Solid volume must be strictly less than unpierced bounding-box volume
      expect(strapPart.volumeMm3).toBeLessThan(lenX * widY * thickZ);
    } finally {
      res.releaseAll();
    }
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  }, 60_000);

  it('negative-control trap: rejects zero-thickness and negative-thickness straps with 0 leaked WASM handles (P-13 = 0)', () => {
    for (const displayMode of ['buckled-loop', 'flat-pattern'] as const) {
      for (const badThickness of [0, -2.5, Number.NaN]) {
        expect(() =>
          buildBelt3DAssembly(kernel, {
            belt: {
              sizeSystem: 'US',
              sizeValue: 34,
              widthMm: 38.1,
              stylePreset: 'dress',
              leatherThicknessMm: badThickness,
            },
            displayMode,
          }),
        ).toThrow(LeatherPatternError);
        expect(kernel.getActiveShapeCount()).toBe(0);
        expect(kernel.getWasmShapeCount()).toBe(0);
      }
    }

    // Invalid negative buckle draft angle or negative clearance must also throw cleanly with 0 leaks
    expect(() =>
      buildBuckle3D(kernel, {
        style: 'heel-bar',
        strapWidthMm: 38.1,
        draftDeg: -2.0,
      }),
    ).toThrow(LeatherPatternError);
    expect(() =>
      buildBuckle3D(kernel, {
        style: 'heel-bar',
        strapWidthMm: 38.1,
        strapClearanceMm: -0.5,
      }),
    ).toThrow(LeatherPatternError);
    expect(kernel.getActiveShapeCount()).toBe(0);
    expect(kernel.getWasmShapeCount()).toBe(0);
  });
});
