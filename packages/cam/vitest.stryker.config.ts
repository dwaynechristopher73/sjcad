import { defineConfig } from 'vitest/config';

/**
 * Pure-TS Vitest configuration used exclusively by StrykerJS Phase 2A mutation testing
 * (`packages/cam/stryker.config.json`). Excludes OCCT-WASM 3-axis/5-axis/dialect BRep tests.
 */
export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15000,
    include: [
      'tests/m7-1-ir-and-25d.test.ts',
      'tests/m7-2-kinematics.test.ts',
      'tests/m7-3-posts-or08.test.ts',
      'tests/wave-8-seam-prep.test.ts',
      'tests/smoke.test.ts',
      'tests/turning/turning-pure.test.ts',
      'tests/turning/turning-post-backplot.test.ts',
      'tests/turning/millturn-cy.test.ts',
      'tests/turning/millturn-post-backplot.test.ts',
      'tests/verify/cnc-offline-verifier.test.ts',
      'tests/workholding/multi-setup-workholding.test.ts',
      'tests/workholding/probing-and-pickup.test.ts',
      'tests/highspeed/trochoidal-slot-rctf.test.ts',
      'tests/highspeed/deflection-and-chatter-sld.test.ts',
      'tests/holemaking/thread-milling-kinematics.test.ts',
      'tests/holemaking/deep-hole-and-rigid-tap.test.ts',
    ],
  },
});
