import { defineConfig } from 'vitest/config';

/**
 * Pure-TS Vitest configuration used exclusively by StrykerJS Phase 2A mutation testing
 * (`packages/horology/stryker.config.json`). Excludes all 12 OCCT-WASM gear/jewel/kinematic
 * 3D builder test files.
 */
export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15000,
    include: [
      'tests/involute-gear.test.ts',
      'tests/iso-286.test.ts',
      'tests/pmi-tolerance-link.test.ts',
      'tests/tolerance-stack.test.ts',
      'tests/smoke.test.ts',
      'tests/mainspring-barrel.test.ts',
      'tests/balance-escapement-chronometry.test.ts',
      'tests/sealing/case-oring-gland.test.ts',
      'tests/winding/automatic-rotor-and-magic-lever.test.ts',
      'tests/complications/chronograph-mechanics.test.ts',
      'tests/complications/calendar-jumper-quickset.test.ts',
    ],
  },
});
