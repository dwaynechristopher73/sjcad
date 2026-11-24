import { describe, expect, it } from 'vitest';
import {
  getLeatherPrecisionProfile,
  LEATHER_PACKAGE_META,
  type PrecisionProfileId,
  type StitchLineSpec,
} from '../src/index.js';

describe('@sjcad/leather smoke', () => {
  it('exposes immutable package metadata and leathercraft capabilities', () => {
    expect(LEATHER_PACKAGE_META.name).toBe('@sjcad/leather');
    expect(LEATHER_PACKAGE_META.domain).toBe('leather');
    expect(LEATHER_PACKAGE_META.featureNamespace).toBe('leather');
    expect(LEATHER_PACKAGE_META.defaultPrecisionProfile).toBe('leather');
    expect(LEATHER_PACKAGE_META.capabilities).toContain('surface-unroll');
    expect(LEATHER_PACKAGE_META.capabilities).toContain('stitch-lines');
    expect(Object.isFrozen(LEATHER_PACKAGE_META)).toBe(true);
  });

  it('resolves canonical leather precision profile and supports overrides', () => {
    const profile = getLeatherPrecisionProfile();
    expect(profile.id).toBe('leather');
    expect(profile.brepToleranceMm).toBe(5e-2);
    expect(profile.unrollMaxEdgeErrorMm).toBe(5e-2);

    const machiningProfile = getLeatherPrecisionProfile('machining');
    expect(machiningProfile.id).toBe('machining');

    const stitch: StitchLineSpec = {
      pitchMm: 3.38,
      edgeMarginMm: 3.0,
      holeStyle: 'french-slant',
      slantAngleDeg: 45,
      cornerRedistribution: 'anchor-corners',
    };
    expect(stitch.pitchMm).toBeCloseTo(3.38);
  });

  it('rejects unknown precision profile identifiers', () => {
    expect(() =>
      getLeatherPrecisionProfile('unknown' as unknown as PrecisionProfileId),
    ).toThrow(RangeError);
  });
});
