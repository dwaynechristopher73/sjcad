import { defineConfig } from 'vitest/config';

/**
 * Vitest configuration used exclusively by StrykerJS mutation testing (`packages/kernel/stryker.config.json`).
 * Excludes:
 *  - Repo-root path tests that resolve `../../..` outside Stryker's sandbox directory
 *    (`boundaries.test.ts`, `bench-bundle-gate.test.ts`, `wave-worktrees.test.ts`).
 *  - Heavy multi-second OCCT/1,000-sequence benchmark torture suites (`bench-group-f.test.ts`,
 *    `bench-group-k.test.ts`) so Phase 1 pure-TS mutation runs stay within CI nightly budgets.
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: [
      'tests/boundaries.test.ts',
      'tests/bench-bundle-gate.test.ts',
      'tests/wave-worktrees.test.ts',
      'tests/bench-group-f.test.ts',
      'tests/bench-group-k.test.ts',
    ],
  },
});
