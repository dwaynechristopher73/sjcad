import { describe, expect, it } from 'vitest';
import {
  getInterchangePrecisionProfile,
  INTERCHANGE_PACKAGE_META,
  type InterchangeExportRequest,
  type PrecisionProfileId,
} from '../src/index.js';

describe('@sjcad/interchange smoke', () => {
  it('exposes immutable package metadata and Tier-1 interchange capabilities', () => {
    expect(INTERCHANGE_PACKAGE_META.name).toBe('@sjcad/interchange');
    expect(INTERCHANGE_PACKAGE_META.domain).toBe('interchange');
    expect(INTERCHANGE_PACKAGE_META.defaultPrecisionProfile).toBe('machining');
    expect(INTERCHANGE_PACKAGE_META.supportedFormats).toEqual([
      'svg',
      'dxf',
      'hpgl',
      'dst',
      'step',
      'stl',
      '3mf',
    ]);
    expect(INTERCHANGE_PACKAGE_META.operationLayers).toContain('cut');
    expect(INTERCHANGE_PACKAGE_META.operationLayers).toContain('stitch');
    expect(Object.isFrozen(INTERCHANGE_PACKAGE_META)).toBe(true);
  });

  it('resolves default and explicit precision profiles through @sjcad/kernel', () => {
    const defaultProfile = getInterchangePrecisionProfile();
    expect(defaultProfile.id).toBe('machining');
    expect(defaultProfile.brepToleranceMm).toBe(1e-3);

    const leatherProfile = getInterchangePrecisionProfile('leather');
    expect(leatherProfile.id).toBe('leather');
    expect(leatherProfile.brepToleranceMm).toBe(5e-2);

    const horologyProfile = getInterchangePrecisionProfile('horology');
    expect(horologyProfile.id).toBe('horology');
    expect(horologyProfile.brepToleranceMm).toBe(1e-4);

    const request: InterchangeExportRequest = {
      format: 'svg',
      precisionProfileId: 'leather',
      kerfCompensationMm: 0.12,
      includeSetupSheet: true,
    };
    expect(request.format).toBe('svg');
  });

  it('rejects unknown precision profile identifiers', () => {
    expect(() =>
      getInterchangePrecisionProfile('invalid' as unknown as PrecisionProfileId),
    ).toThrow(RangeError);
  });
});
