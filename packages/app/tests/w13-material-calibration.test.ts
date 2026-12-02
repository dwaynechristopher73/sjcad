import { describe, expect, it } from 'vitest';
import {
  createDefaultShopCalibrationProfile,
  parseShopCalibrationProfileJson,
  resolveMaterialCalibrationOverride,
  serializeShopCalibrationProfile,
  validateShopCalibrationProfile,
  type ShopCalibrationProfileV1,
} from '../src/persistence/shop-calibration-store.js';

describe('Wave 13 Track B — ShopCalibrationProfileV1.materials.compensationOverrides', () => {
  it('validates and round-trips scalar shrinking (>1), scalar expanding (<1), and anisotropic [sx,sy,sz] overrides', () => {
    const base = createDefaultShopCalibrationProfile();
    const profile: ShopCalibrationProfileV1 = {
      ...base,
      materials: {
        compensationOverrides: {
          C83600: {
            scale: 1.0172,
            lCadMm: 50,
            lMeasuredMm: 49.1545,
            behavior: 'shrinkage',
            measuredDate: '2026-12-01',
            sourceTag: 'owner-calibrated',
          },
          'hydrocal-fgr95': {
            scale: 0.9985,
            lCadMm: 50,
            lMeasuredMm: 50.0751,
            behavior: 'expansion',
            measuredDate: '2026-12-01',
            sourceTag: 'owner-calibrated',
          },
          'inj-pa66-gf30': {
            scale: [1.004, 1.01, 1.01],
            behavior: 'shrinkage',
            sourceTag: 'owner-calibrated',
          },
          none: {
            scale: 1.0,
            behavior: 'stable',
            sourceTag: 'reference-default',
          },
        },
      },
    };

    const json = serializeShopCalibrationProfile(profile);
    const parsed = parseShopCalibrationProfileJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.profile.materials?.compensationOverrides['C83600']?.scale).toBe(1.0172);
      expect(parsed.profile.materials?.compensationOverrides['hydrocal-fgr95']?.scale).toBe(0.9985);
      expect(parsed.profile.materials?.compensationOverrides['inj-pa66-gf30']?.scale).toEqual([
        1.004, 1.01, 1.01,
      ]);
    }
  });

  it('rejects out-of-bounds scale factors (<0.50 or >2.00), malformed tuples, and invalid behavior/sourceTag', () => {
    const base = createDefaultShopCalibrationProfile();

    const badLow = validateShopCalibrationProfile({
      ...base,
      materials: {
        compensationOverrides: {
          bad: { scale: 0.49, behavior: 'expansion', sourceTag: 'owner-calibrated' },
        },
      },
    });
    expect(badLow.ok).toBe(false);

    const badHigh = validateShopCalibrationProfile({
      ...base,
      materials: {
        compensationOverrides: {
          bad: { scale: [1.0, 2.01, 1.0], behavior: 'shrinkage', sourceTag: 'owner-calibrated' },
        },
      },
    });
    expect(badHigh.ok).toBe(false);

    const badTupleLen = validateShopCalibrationProfile({
      ...base,
      materials: {
        compensationOverrides: {
          bad: { scale: [1.0, 1.0], behavior: 'stable', sourceTag: 'owner-calibrated' },
        },
      },
    });
    expect(badTupleLen.ok).toBe(false);

    const badBehavior = validateShopCalibrationProfile({
      ...base,
      materials: {
        compensationOverrides: {
          bad: { scale: 1.01, behavior: 'warping', sourceTag: 'owner-calibrated' },
        },
      },
    });
    expect(badBehavior.ok).toBe(false);

    const badSource = validateShopCalibrationProfile({
      ...base,
      materials: {
        compensationOverrides: {
          bad: { scale: 1.01, behavior: 'shrinkage', sourceTag: 'guessed' },
        },
      },
    });
    expect(badSource.ok).toBe(false);

    const badContainer = validateShopCalibrationProfile({
      ...base,
      materials: 'invalid',
    });
    expect(badContainer.ok).toBe(false);
  });

  it('remains 100% backward-compatible with legacy profiles without materials and falls back to casting.alloyScaleFactors', () => {
    const legacy = createDefaultShopCalibrationProfile();
    expect(legacy.materials).toBeUndefined();
    expect(validateShopCalibrationProfile(legacy).ok).toBe(true);

    // Fallback to legacy OR-03 casting.alloyScaleFactors
    const withLegacyCasting: ShopCalibrationProfileV1 = {
      ...legacy,
      casting: {
        alloyScaleFactors: {
          C83600: {
            sTotal: 1.0162,
            lCadMm: 50,
            lMetalMm: 49.2029,
            sourceTag: 'owner-calibrated',
          },
        },
      },
    };
    const fallback = resolveMaterialCalibrationOverride(withLegacyCasting, 'C83600');
    expect(fallback).toEqual({
      scale: [1.0162, 1.0162, 1.0162],
      behavior: 'shrinkage',
      sourceTag: 'owner-calibrated',
      lCadMm: 50,
      lMeasuredMm: 49.2029,
    });

    // materials.compensationOverrides takes precedence over legacy casting.alloyScaleFactors
    const withBoth: ShopCalibrationProfileV1 = {
      ...withLegacyCasting,
      materials: {
        compensationOverrides: {
          C83600: {
            scale: [1.018, 1.018, 1.019],
            behavior: 'shrinkage',
            sourceTag: 'owner-calibrated',
          },
        },
      },
    };
    const preferred = resolveMaterialCalibrationOverride(withBoth, 'C83600');
    expect(preferred?.scale).toEqual([1.018, 1.018, 1.019]);
    expect(resolveMaterialCalibrationOverride(withBoth, 'missing-id')).toBeNull();
    expect(resolveMaterialCalibrationOverride(null, 'C83600')).toBeNull();
  });
});
