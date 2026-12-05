import { defineConfig } from 'vitest/config';

/**
 * Vitest configuration used exclusively by StrykerJS mutation testing (`packages/kernel/stryker.config.json`).
 * Excludes:
 *  - Repo-root path tests that resolve `../../..` outside Stryker's sandbox directory
 *    (`boundaries.test.ts`, `bench-bundle-gate.test.ts`, `wave-worktrees.test.ts`).
 *  - Heavy multi-second OCCT/1,000-sequence benchmark torture suites (`bench-group-f.test.ts`,
 *    `bench-group-k.test.ts`) and OCCT/fresh-seed property suites (`tests/property/**`).
 *  - 17 verified non-target OCCT-WASM / benchmark suites (ADR 027 §3.1, R18 §3.2.2) that exercise
 *    unmutated C++ adapter/surfacing/machinery modules rather than the 15 pure-TS kernel modules,
 *    while strictly retaining all 15 pure-TS suites + all 14 DocumentSession/persistence/topology/parameter suites.
 */
export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15000,
    include: ['tests/**/*.test.ts'],
    exclude: [
      'tests/boundaries.test.ts',
      'tests/bench-bundle-gate.test.ts',
      'tests/bench-corpus-manifest.test.ts',
      'tests/bench-fusion-translator.test.ts',
      'tests/bench-w11-ingestion.test.ts',
      'tests/w11-group-q-tools.test.ts',
      'tests/wave-worktrees.test.ts',
      'tests/bench-group-f.test.ts',
      'tests/bench-group-f-robustness.test.ts',
      'tests/bench-group-k.test.ts',
      'tests/bench-group-x-pdq.test.ts',
      'tests/property/**',
      // Wave 15 Q-01 2-vCPU CI optimization: 17 verified non-target OCCT/benchmark suites (R18 §3.2.2, ADR 027 §3.1)
      'tests/bench-group-f-f01.test.ts',
      'tests/perf-1b-cache-and-topology.test.ts',
      'tests/m5-3-machinery.test.ts',
      'tests/m3-4c-features.test.ts',
      'tests/wave-6-seam-prep.test.ts',
      'tests/wave-7-seam-prep.test.ts',
      'tests/m3-4c-loft-sweep-f10.test.ts',
      'tests/m4-1-continuity-and-analysis.test.ts',
      'tests/m4-1-nurbs-surfacing.test.ts',
      'tests/m5-3-sheet-metal.test.ts',
      'tests/infra-wasm-1-custom-occt.test.ts',
      'tests/infra-wasm-2-direct-edit.test.ts',
      'tests/corpus/**',
      'tests/step-healing.test.ts',
      'tests/bench-fusion-remediation.test.ts',
      'tests/box-kernel.test.ts',
      'tests/m3-1-spike.test.ts',
      'tests/wave-4-seam-prep.test.ts',
      'tests/wave-5-seam-prep.test.ts',
    ],
  },
});
