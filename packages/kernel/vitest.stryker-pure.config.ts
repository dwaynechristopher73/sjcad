import { defineConfig } from 'vitest/config';

/**
 * Pure-TypeScript Vitest configuration used by StrykerJS for pure-TS kernel solver/profile shards
 * (`ADR 028` §3.1, `R19` §3.2.2).
 *
 * Restricts `include` strictly to the 15 fast (< 1.5 s) pure-TS test suites with ZERO OCCT-WASM
 * imports so pure-TS solver shards avoid paying the ~25–30 s OCCT dry-run/per-mutant drag on
 * 2-vCPU CI runners while preserving `@sjcad/kernel` mutation scores above the locked 58% floor.
 */
export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 15000,
    include: [
      'tests/bench-group-s.test.ts',
      'tests/bench-group-s-robustness.test.ts',
      'tests/m4-1-sketch-spline-g2.test.ts',
      'tests/mutation-hardening.test.ts',
      'tests/mutation-hardening-w11.test.ts',
      'tests/sketch-jacobian.test.ts',
      'tests/sketch-m3-4a.test.ts',
      'tests/sketch-profiles.test.ts',
      'tests/sketch-solver.test.ts',
      'tests/sparse-linear-algebra.test.ts',
      'tests/parameters-evaluator.test.ts',
      'tests/feature-registry.test.ts',
      'tests/bench-browser-ingest.test.ts',
      'tests/bench-registry.test.ts',
      'tests/bench-regression.test.ts',
    ],
  },
});
