import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { BoundingBox } from '@sjcad/kernel';
import {
  createHorologyViewportTessellationResolver,
  HOROLOGY_CLAMP_DIAGONAL_THRESHOLD_MM,
  HOROLOGY_FINE_DEFLECTION_MM,
  HOROLOGY_MACRO_DEFLECTION_RATIO,
  resolveHorologyViewportLinearDeflection,
} from '../src/worker/horology-deflection.js';
import {
  CLASSICAL_REFERENCE_BADGE_TEXT,
  formatHg2MeshSummary,
  formatHorologyVdaSummary,
  getHorologyPartDefaults,
  HOROLOGY_REFERENCE_DEFAULT_BADGE_TEXT,
  validateHorologyFitsInput,
  validateHorologyPartInput,
} from '../src/ui/horology-panel.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const CAD_WORKER_PATH = resolve(__dirname, '../src/worker/cad.worker.ts');

describe('ADR 016 §4 Mixed-Scale horology viewport deflection clamp', () => {
  it('preserves exact 5e-4 mm for watch-scale bodies (bboxDiag <= 100 mm)', () => {
    // m = 0.05 mm 60T watch gear (~3.14 mm dia × 0.22 mm, diag ≈ 4.3 mm)
    const watchGearBbox: BoundingBox = { min: [-1.57, -1.57, 0], max: [1.57, 1.57, 0.22] };
    expect(resolveHorologyViewportLinearDeflection(watchGearBbox, 'horology', 5e-4)).toBe(
      HOROLOGY_FINE_DEFLECTION_MM,
    );

    // HG-3 36.6 mm mainplate (diag ≈ 51.9 mm <= 100 mm)
    const mainplateBbox: BoundingBox = { min: [-18.3, -18.3, 0], max: [18.3, 18.3, 4.5] };
    expect(resolveHorologyViewportLinearDeflection(mainplateBbox, 'horology', 5e-4)).toBe(
      HOROLOGY_FINE_DEFLECTION_MM,
    );

    // Tighter caller base linear deflection is preserved on watch-scale parts
    expect(resolveHorologyViewportLinearDeflection(watchGearBbox, 'horology', 2e-4)).toBe(2e-4);

    // Exact threshold boundary (diag = 100 mm -> still fine 5e-4 mm)
    const boundaryBbox: BoundingBox = { min: [0, 0, 0], max: [100, 0, 0] };
    expect(resolveHorologyViewportLinearDeflection(boundaryBbox, 'horology', 5e-4)).toBe(
      HOROLOGY_FINE_DEFLECTION_MM,
    );
  });

  it('clamps macro bodies (bboxDiag > 100 mm) in horology profile to bboxDiag * 1e-4', () => {
    // Macro R = 50 mm sphere (100×100×100 bbox -> diag = 173.20508 mm -> 0.017320508 mm)
    const macroSphereBbox: BoundingBox = { min: [-50, -50, -50], max: [50, 50, 50] };
    const resolved = resolveHorologyViewportLinearDeflection(macroSphereBbox, 'horology', 5e-4);
    expect(resolved).toBeCloseTo(Math.hypot(100, 100, 100) * HOROLOGY_MACRO_DEFLECTION_RATIO, 12);
    expect(resolved).toBeCloseTo(0.017320508, 6);

    // K-07 2000 × 1000 × 2 mm panel (diag = 2236.068 mm -> 0.2236068 mm)
    const macroPanelBbox: BoundingBox = { min: [0, 0, 0], max: [2000, 1000, 2] };
    const panelDefl = resolveHorologyViewportLinearDeflection(macroPanelBbox, 'horology', 5e-4);
    expect(panelDefl).toBeCloseTo(Math.hypot(2000, 1000, 2) * HOROLOGY_MACRO_DEFLECTION_RATIO, 12);
    expect(HOROLOGY_CLAMP_DIAGONAL_THRESHOLD_MM).toBe(100);
  });

  it('passes non-horology profiles through unchanged', () => {
    const macroSphereBbox: BoundingBox = { min: [-50, -50, -50], max: [50, 50, 50] };
    expect(resolveHorologyViewportLinearDeflection(macroSphereBbox, 'machining', 0.05)).toBe(0.05);
    expect(resolveHorologyViewportLinearDeflection(macroSphereBbox, 'leather', 0.1)).toBe(0.1);
  });

  it('wires DocumentSessionOptions.tessellationResolver cleanly without mutating fine watch parts', () => {
    const resolver = createHorologyViewportTessellationResolver();
    const watchBbox: BoundingBox = { min: [-1.5, -1.5, 0], max: [1.5, 1.5, 0.2] };
    const macroBbox: BoundingBox = { min: [-50, -50, -50], max: [50, 50, 50] };

    // Non-horology returns undefined (preserve DocumentSession defaults)
    expect(resolver(macroBbox, 'machining', { linearDeflection: 0.05, angularDeflection: 0.2 })).toBeUndefined();
    // Watch-scale part already at 5e-4 returns undefined (no redundant override)
    expect(resolver(watchBbox, 'horology', { linearDeflection: 5e-4, angularDeflection: 0.15 })).toBeUndefined();
    // Macro sphere in horology profile clamps cleanly
    const clamped = resolver(macroBbox, 'horology', { linearDeflection: 5e-4, angularDeflection: 0.15 });
    expect(clamped).toBeDefined();
    expect(clamped?.linearDeflection).toBeCloseTo(0.017320508, 6);
    expect(clamped?.angularDeflection).toBe(0.15);
  });
});

describe('W7-UI HorologyPanel pure validators, formatters, badges & monolith ban', () => {
  it('exposes exact classical-reference and reference-default badge texts and generator defaults', () => {
    expect(CLASSICAL_REFERENCE_BADGE_TEXT).toContain('Classical Reference');
    expect(CLASSICAL_REFERENCE_BADGE_TEXT).toContain('normativelyVerified: false');
    expect(HOROLOGY_REFERENCE_DEFAULT_BADGE_TEXT).toContain('reference-default');

    const wheel = getHorologyPartDefaults('watch-wheel');
    expect(wheel.moduleMm).toBe(0.05);
    expect(wheel.teeth).toBe(60);
    expect(wheel.matingTeeth).toBe(10);
    expect(wheel.spokesEnabled).toBe(true);

    const spur = getHorologyPartDefaults('involute-spur');
    expect(spur.moduleMm).toBe(0.5);
    expect(spur.spokesEnabled).toBe(false);
  });

  it('rejects invalid module, tooth count, thickness, and jewel/pivot inputs deterministically', () => {
    expect(
      validateHorologyPartInput({
        kind: 'watch-wheel',
        moduleMm: 0.01,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 0.22,
      }).ok,
    ).toBe(false);
    expect(
      validateHorologyPartInput({
        kind: 'watch-wheel',
        moduleMm: 0.05,
        teeth: 3,
        matingTeeth: 10,
        thicknessMm: 0.22,
      }).ok,
    ).toBe(false);
    expect(
      validateHorologyPartInput({
        kind: 'watch-wheel',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 0,
      }).ok,
    ).toBe(false);
    expect(
      validateHorologyPartInput({
        kind: 'watch-wheel',
        moduleMm: 0.05,
        teeth: 60,
        matingTeeth: 10,
        thicknessMm: 0.22,
      }),
    ).toEqual({ ok: true });

    expect(
      validateHorologyFitsInput({
        jewelOdMm: 1.2,
        jewelHoleMm: 0.16,
        pivotDiameterMm: 0.18, // invalid: pivot >= bore
        isoNominalMm: 8,
        isoFitDesignation: 'H7/g6',
        bearingHousingZone: 'JS7',
        screwDesignation: 'S0.8',
        symmetricPinFaultDemo: false,
      }).ok,
    ).toBe(false);
    expect(
      validateHorologyFitsInput({
        jewelOdMm: 1.2,
        jewelHoleMm: 0.16,
        pivotDiameterMm: 0.15,
        isoNominalMm: 0, // invalid ISO nominal
        isoFitDesignation: 'H7/g6',
        bearingHousingZone: 'JS7',
        screwDesignation: 'S0.8',
        symmetricPinFaultDemo: false,
      }).ok,
    ).toBe(false);
    expect(
      validateHorologyFitsInput({
        jewelOdMm: 1.2,
        jewelHoleMm: 0.16,
        pivotDiameterMm: 0.15,
        isoNominalMm: 8,
        isoFitDesignation: 'H7/g6',
        bearingHousingZone: 'JS7',
        screwDesignation: 'S0.8',
        symmetricPinFaultDemo: false,
      }),
    ).toEqual({ ok: true });
  });

  it('formats H-06 VDA 4955 and HG-2 12-step mesh summaries deterministically', () => {
    const vdaText = formatHorologyVdaSummary({
      thresholdMm: 0.02,
      hasWarnings: true,
      subThresholdEdgeCount: 120,
      subThresholdFaceCount: 0,
      minEdgeLengthMm: 0.01362,
      advisoryMessage: 'advisory',
    });
    expect(vdaText).toContain('120 edges');
    expect(vdaText).toContain('0.01362 mm');

    const meshText = formatHg2MeshSummary({
      steps: 12,
      centerDistanceMm: 1.75,
      gearRatio: 6,
      maxOverlapVolumeMm3: 0,
      interferenceStepCount: 0,
      passed: true,
      durationMs: 912.4,
    });
    expect(meshText).toContain('PASS: 12-step Common(fuzzy=0)');
    expect(meshText).toContain('0 clashes');
  });

  it('enforces the A3 §2.2 monolith ban in cad.worker.ts (0 references to MG-2/HG-2 test-fixture monoliths)', () => {
    const workerSrc = readFileSync(CAD_WORKER_PATH, 'utf8');
    expect(workerSrc).not.toContain('buildMg2GearReducerAssembly');
    expect(workerSrc).not.toContain('buildHg2JewelArborSubassembly');
    expect(workerSrc).toContain('createHorologyViewportTessellationResolver');
    expect(workerSrc).toContain('resolveHorologyViewportLinearDeflection');
  });
});
