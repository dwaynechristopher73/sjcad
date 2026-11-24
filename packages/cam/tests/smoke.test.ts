import { describe, expect, it } from 'vitest';
import {
  CAM_PACKAGE_META,
  getCamPrecisionProfile,
  type CamOperationSpec,
  type PrecisionProfileId,
} from '../src/index.js';

describe('@sjcad/cam smoke', () => {
  it('exposes immutable package metadata, axis tiers, and post-processor dialects', () => {
    expect(CAM_PACKAGE_META.name).toBe('@sjcad/cam');
    expect(CAM_PACKAGE_META.domain).toBe('cam');
    expect(CAM_PACKAGE_META.featureNamespace).toBe('cam');
    expect(CAM_PACKAGE_META.defaultPrecisionProfile).toBe('machining');
    expect(CAM_PACKAGE_META.supportedAxisTiers).toContain('5-axis-simultaneous');
    expect(CAM_PACKAGE_META.postProcessorDialects).toContain('grbl');
    expect(CAM_PACKAGE_META.postProcessorDialects).toContain('fanuc');
    expect(Object.isFrozen(CAM_PACKAGE_META)).toBe(true);
  });

  it('resolves canonical machining precision profile and supports overrides', () => {
    const profile = getCamPrecisionProfile();
    expect(profile.id).toBe('machining');
    expect(profile.brepToleranceMm).toBe(1e-3);

    const microProfile = getCamPrecisionProfile('horology');
    expect(microProfile.id).toBe('horology');

    const op: CamOperationSpec = {
      id: 'op-pocket-1',
      axisTier: '2.5-axis',
      tool: { toolNumber: 1, kind: 'flat-endmill', diameterMm: 6, fluteLengthMm: 18 },
      stepoverMm: 2.4,
      stepdownMm: 1.5,
      feedRateMmPerMin: 1200,
      spindleRpm: 12000,
    };
    expect(op.tool.diameterMm).toBe(6);
  });

  it('rejects unknown precision profile identifiers', () => {
    expect(() => getCamPrecisionProfile('invalid' as unknown as PrecisionProfileId)).toThrow(
      RangeError,
    );
  });
});
