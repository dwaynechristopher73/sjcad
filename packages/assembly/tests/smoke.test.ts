import { describe, expect, it } from 'vitest';
import {
  ASSEMBLY_PACKAGE_META,
  getAssemblyPrecisionProfile,
  type AssemblyInstanceNode,
  type PrecisionProfileId,
} from '../src/index.js';

describe('@sjcad/assembly smoke', () => {
  it('exposes immutable package metadata and assembly capabilities', () => {
    expect(ASSEMBLY_PACKAGE_META.name).toBe('@sjcad/assembly');
    expect(ASSEMBLY_PACKAGE_META.domain).toBe('assembly');
    expect(ASSEMBLY_PACKAGE_META.featureNamespace).toBe('assembly');
    expect(ASSEMBLY_PACKAGE_META.defaultPrecisionProfile).toBe('machining');
    expect(ASSEMBLY_PACKAGE_META.capabilities).toContain('se3-mate-solver');
    expect(ASSEMBLY_PACKAGE_META.capabilities).toContain('interference-checks');
    expect(Object.isFrozen(ASSEMBLY_PACKAGE_META)).toBe(true);
  });

  it('resolves default machining and explicit horology precision profiles', () => {
    const defaultProfile = getAssemblyPrecisionProfile();
    expect(defaultProfile.id).toBe('machining');
    expect(defaultProfile.solverToleranceMm).toBe(1e-5);

    const watchProfile = getAssemblyPrecisionProfile('horology');
    expect(watchProfile.id).toBe('horology');
    expect(watchProfile.solverToleranceMm).toBe(1e-6);

    const instance: AssemblyInstanceNode = {
      instanceId: 'inst-1',
      partId: 'mainplate',
      name: 'Mainplate',
      grounded: true,
      transform: {
        rotation: [1, 0, 0, 0, 1, 0, 0, 0, 1],
        translationMm: [0, 0, 0],
      },
    };
    expect(instance.grounded).toBe(true);
  });

  it('rejects unknown precision profile identifiers', () => {
    expect(() =>
      getAssemblyPrecisionProfile('bad-profile' as unknown as PrecisionProfileId),
    ).toThrow(RangeError);
  });
});
