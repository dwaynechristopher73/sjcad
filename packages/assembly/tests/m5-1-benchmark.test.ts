import { describe, expect, it } from 'vitest';
import { createOcctWasmKernel } from '@sjcad/kernel';
import {
  buildVoronClassAssemblyFixture,
  runM51AssemblyBenchmarks,
  runM51AssemblyBenchmarksDetailed,
} from '../src/assembly-benchmark.js';
import { instantiateAssemblyShapes } from '../src/assembly-dag.js';

describe('M5.1 Voron-class 500-part instanced assembly benchmark functional suite', () => {
  it(
    'builds 500-part Voron-class assembly via locateShape under 2.5 GB WASM heap and returns valid dynamic benchmark metrics with zero leaks',
    { timeout: 30_000 },
    async () => {
      // Quick direct fixture & locateShape sanity check first.
      const kernel = await createOcctWasmKernel();
      try {
        const fixture = buildVoronClassAssemblyFixture(kernel, 500);
        try {
          expect(fixture.prototypeCount).toBeGreaterThanOrEqual(10);
          expect(fixture.instanceCount).toBe(500);

          const located = instantiateAssemblyShapes(
            kernel,
            fixture.document,
            fixture.prototypeShapes,
          );
          try {
            expect(located.instances).toHaveLength(500);
            const heapGb = kernel.getWasmHeapBytes() / 1024 ** 3;
            expect(Number.isFinite(heapGb)).toBe(true);
            expect(heapGb).toBeGreaterThan(0);
            expect(heapGb).toBeLessThanOrEqual(2.5);
          } finally {
            located.releaseAll();
          }
        } finally {
          fixture.releasePrototypes();
        }
        expect(kernel.getActiveShapeCount()).toBe(0);
        expect(kernel.getWasmShapeCount()).toBe(0);
      } finally {
        kernel.dispose();
      }

      // Run full dynamic benchmark entrypoint (exercises 500-part P-12/P-14 + 2,000-part A-04).
      const detail = await runM51AssemblyBenchmarksDetailed();
      expect(detail.part500InstanceCount).toBe(500);
      expect(detail.part500PrototypeCount).toBeGreaterThanOrEqual(10);
      expect(detail.part500ImportedShapeCount).toBe(500);
      expect(detail.part500StepBytes).toBeGreaterThan(10_000);
      expect(detail.part500PeakHeapGb).toBeGreaterThan(0);
      expect(detail.part500PeakHeapGb).toBeLessThanOrEqual(2.5);
      expect(detail.part2000InstanceCount).toBe(2000);
      expect(detail.part2000PeakHeapGb).toBeGreaterThan(0);

      const byId = new Map(detail.metrics.map((m) => [m.id, m]));
      const p12 = byId.get('P-12');
      const p14 = byId.get('P-14');
      const a04 = byId.get('A-04');

      expect(p12).toBeDefined();
      expect(p12!.unit).toBe('GB');
      expect(Number.isFinite(p12!.value)).toBe(true);
      expect(p12!.value).toBeLessThanOrEqual(2.5);
      expect(p12!.pass).toBe(true);

      expect(p14).toBeDefined();
      expect(p14!.unit).toBe('ms');
      expect(Number.isFinite(p14!.value)).toBe(true);
      expect(p14!.value).toBeGreaterThan(0);
      expect(p14!.notes).toContain('exportMs=');
      expect(p14!.notes).toContain('importMs=');

      expect(a04).toBeDefined();
      expect(a04!.unit).toBe('count');
      expect(a04!.value).toBe(2000);
      expect(a04!.pass).toBe(true);
      expect(a04!.notes).toContain('DECLARED-GAP');

      // Verify public entrypoint export type and shape.
      expect(typeof runM51AssemblyBenchmarks).toBe('function');
    },
  );
});
