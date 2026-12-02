import { defineConfig } from 'vitest/config';

/**
 * Pure-TS Vitest configuration used exclusively by StrykerJS Phase 2A mutation testing
 * (`packages/leather/stryker.config.json`). Excludes OCCT-WASM golden acceptance tests
 * and the multi-second seeded nesting benchmark (`l03-nesting-bench.test.ts`).
 */
export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15000,
    include: ['tests/**/*.test.ts'],
    exclude: [
      'tests/golden/lg1-belt-batch-export.test.ts',
      'tests/golden/lg-full-acceptance.test.ts',
      'tests/nesting/l03-nesting-bench.test.ts',
      'tests/patterns/belt-and-buckle-3d.test.ts',
    ],
  },
});
