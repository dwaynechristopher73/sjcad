import { defineConfig } from 'vitest/config';

/**
 * Pure-TS Vitest configuration used exclusively by StrykerJS Phase 2A mutation testing
 * (`packages/assembly/stryker.config.json`). Excludes OCCT-WASM DAG/interference/benchmark tests.
 */
export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15000,
    include: [
      'tests/se3.test.ts',
      'tests/mate-residuals.test.ts',
      'tests/m5-2-mates-and-solver.test.ts',
      'tests/wave-7-seam-prep-warmstart.test.ts',
      'tests/exploded-view.test.ts',
      'tests/smoke.test.ts',
      'tests/mechanisms/planar-kinematics.test.ts',
      'tests/mechanisms/bolted-joint-and-shaft-keyway.test.ts',
      'tests/springs/helical-springs-fatigue-buckling.test.ts',
      'tests/springs/belleville-disc-springs.test.ts',
      'tests/bearings/bearing-life-iso281.test.ts',
      'tests/bearings/shaft-preload-thermal.test.ts',
    ],
  },
});
