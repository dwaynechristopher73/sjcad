import { describe, expect, it } from 'vitest';
import {
  getHorologyPrecisionProfile,
  HOROLOGY_PACKAGE_META,
  type PrecisionProfileId,
  type WatchGearSpec,
} from '../src/index.js';

describe('@sjcad/horology smoke', () => {
  it('exposes immutable package metadata and micron-precision horology capabilities', () => {
    expect(HOROLOGY_PACKAGE_META.name).toBe('@sjcad/horology');
    expect(HOROLOGY_PACKAGE_META.domain).toBe('horology');
    expect(HOROLOGY_PACKAGE_META.featureNamespace).toBe('horology');
    expect(HOROLOGY_PACKAGE_META.defaultPrecisionProfile).toBe('horology');
    expect(HOROLOGY_PACKAGE_META.minSupportedModuleMm).toBe(0.05);
    expect(HOROLOGY_PACKAGE_META.capabilities).toContain('epicycloidal-gears');
    expect(HOROLOGY_PACKAGE_META.capabilities).toContain('iso-286-fits');
    expect(Object.isFrozen(HOROLOGY_PACKAGE_META)).toBe(true);
  });

  it('resolves canonical horology precision profile (0.1 um B-Rep, 1e-6 mm solver)', () => {
    const profile = getHorologyPrecisionProfile();
    expect(profile.id).toBe('horology');
    expect(profile.brepToleranceMm).toBe(1e-4);
    expect(profile.solverToleranceMm).toBe(1e-6);

    const gear: WatchGearSpec = {
      profile: 'epicycloidal-nihs-20-02',
      moduleMm: 0.08,
      toothCount: 64,
      faceWidthMm: 0.25,
      boreDiameterMm: 0.6,
    };
    expect(gear.moduleMm).toBeGreaterThanOrEqual(HOROLOGY_PACKAGE_META.minSupportedModuleMm);
  });

  it('rejects unknown precision profile identifiers', () => {
    expect(() =>
      getHorologyPrecisionProfile('invalid' as unknown as PrecisionProfileId),
    ).toThrow(RangeError);
  });
});
