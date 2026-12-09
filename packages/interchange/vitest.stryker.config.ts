import { defineConfig } from 'vitest/config';

/**
 * Pure-TS Vitest configuration used exclusively by StrykerJS Phase 2A mutation testing
 * (`packages/interchange/stryker.config.json`). Excludes OCCT-WASM/BRep-coupled test files
 * so every mutant evaluation runs fast in pure Node without WASM instantiation overhead.
 */
export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15000,
    include: [
      'tests/2d/clicker-die-and-tiling.test.ts',
      'tests/2d/dxf-exporter.test.ts',
      'tests/2d/dxf-importer.test.ts',
      'tests/2d/edge-cases.test.ts',
      'tests/2d/hpgl-exporter.test.ts',
      'tests/2d/kerf-library.test.ts',
      'tests/2d/knife-kinematics.test.ts',
      'tests/2d/lg-interchange-validation.test.ts',
      'tests/2d/pdf-writer.test.ts',
      'tests/2d/polygon-kernel-spike.test.ts',
      'tests/2d/svg-exporter.test.ts',
      'tests/2d/technical-drawing-gdt.test.ts',
      'tests/2d/technical-drawing-multisheet.test.ts',
      'tests/2d/technical-drawing-pure.test.ts',
      'tests/3d/cax-if-postprocessor.test.ts',
      'tests/3d/pmi-3d-annotations.test.ts',
      'tests/3d/setup-sheet.test.ts',
      'tests/3d/step-ap242-pmi.test.ts',
      'tests/leather-cam-layers.test.ts',
      'tests/material-compensation.test.ts',
      'tests/smoke.test.ts',
      'tests/verify/verify-2d-die-dro.test.ts',
      'tests/verify/verify-3dp-and-coupons.test.ts',
      'tests/verify/verify-certificate-and-catalog.test.ts',
    ],
  },
});
