import { describe, expect, it } from 'vitest';
import {
  createFeatureExtensionRegistry,
  FeatureExtensionRegistry,
  FeatureExtensionRegistryError,
  isValidFeatureExtensionKind,
  isValidFeatureExtensionNamespace,
  parseFeatureExtensionKind,
  type FeatureExtensionDescriptor,
} from '../src/index.js';

interface StitchLineParams {
  readonly pitchMm: number;
  readonly edgeMarginMm: number;
}

describe('FeatureExtensionRegistry', () => {
  it('validates and parses namespaced extension feature kinds', () => {
    expect(isValidFeatureExtensionNamespace('leather')).toBe(true);
    expect(isValidFeatureExtensionNamespace('horology')).toBe(true);
    expect(isValidFeatureExtensionNamespace('cam-2d')).toBe(true);
    expect(isValidFeatureExtensionNamespace('Leather')).toBe(false);
    expect(isValidFeatureExtensionNamespace('bad--ns')).toBe(false);
    expect(isValidFeatureExtensionNamespace('bad-')).toBe(false);
    expect(isValidFeatureExtensionNamespace('')).toBe(false);

    expect(parseFeatureExtensionKind('leather.stitchLine')).toEqual({
      kind: 'leather.stitchLine',
      namespace: 'leather',
      name: 'stitchLine',
    });
    expect(parseFeatureExtensionKind('horology.gear')).toEqual({
      kind: 'horology.gear',
      namespace: 'horology',
      name: 'gear',
    });
    expect(parseFeatureExtensionKind('assembly.instance')).toEqual({
      kind: 'assembly.instance',
      namespace: 'assembly',
      name: 'instance',
    });
    expect(isValidFeatureExtensionKind('cam.pocket-2d')).toBe(true);
    expect(isValidFeatureExtensionKind('interchange.setup_sheet')).toBe(true);

    const invalidKinds = [
      '',
      'extrude',
      '.stitchLine',
      'leather.',
      'leather.stitch.line',
      'Leather.stitchLine',
      'leather.StitchLine',
      '123.gear',
      'leather.stitch line',
      '../evil.gear',
    ];
    for (const invalid of invalidKinds) {
      expect(isValidFeatureExtensionKind(invalid)).toBe(false);
      expect(() => parseFeatureExtensionKind(invalid)).toThrow(FeatureExtensionRegistryError);
    }
  });

  it('registers, looks up, lists deterministically, and unregisters descriptors', () => {
    const registry = new FeatureExtensionRegistry();

    const stitchDescriptor: FeatureExtensionDescriptor<StitchLineParams, number> = {
      kind: 'leather.stitchLine',
      displayName: 'Stitch Line',
      version: 1,
      defaultPrecisionProfile: 'leather',
      normalizeParams: (raw) => {
        const obj = raw as { pitchMm?: number; edgeMarginMm?: number };
        return {
          pitchMm: obj.pitchMm ?? 3.38,
          edgeMarginMm: obj.edgeMarginMm ?? 3.0,
        };
      },
      validateParams: (params) => ({
        valid: params.pitchMm > 0 && params.edgeMarginMm >= 0,
        issues:
          params.pitchMm > 0
            ? []
            : [{ path: 'pitchMm', message: 'Pitch must be positive', severity: 'error' }],
      }),
      evaluate: (params) => params.pitchMm * 10,
    };

    registry
      .register({
        kind: 'horology.gear',
        namespace: 'horology',
        displayName: 'Watch Gear',
        version: 1,
        defaultPrecisionProfile: 'horology',
      })
      .register(stitchDescriptor)
      .register({
        kind: 'assembly.instance',
        displayName: 'Assembly Instance',
        version: 2,
      });

    expect(registry.size).toBe(3);
    expect(registry.has('leather.stitchLine')).toBe(true);
    expect(registry.has('cam.pocket')).toBe(false);

    const lookedUp = registry.lookup<StitchLineParams, number>('leather.stitchLine');
    expect(lookedUp).toBeDefined();
    expect(lookedUp?.namespace).toBe('leather');
    expect(Object.isFrozen(lookedUp)).toBe(true);

    const normalized = lookedUp?.normalizeParams?.({ pitchMm: 4.0 });
    expect(normalized).toEqual({ pitchMm: 4.0, edgeMarginMm: 3.0 });
    expect(lookedUp?.validateParams?.({ pitchMm: 4.0, edgeMarginMm: 3.0 })).toEqual({
      valid: true,
      issues: [],
    });
    expect(lookedUp?.validateParams?.({ pitchMm: -1, edgeMarginMm: 3.0 }).valid).toBe(false);
    expect(
      lookedUp?.evaluate?.({ pitchMm: 3.5, edgeMarginMm: 3.0 }, { precisionProfileId: 'leather' }),
    ).toBe(35);

    const all = registry.list();
    expect(Object.isFrozen(all)).toBe(true);
    expect(all.map((d) => d.kind)).toEqual([
      'assembly.instance',
      'horology.gear',
      'leather.stitchLine',
    ]);

    expect(registry.list('leather').map((d) => d.kind)).toEqual(['leather.stitchLine']);
    expect(registry.list('cam')).toEqual([]);

    expect(registry.unregister('horology.gear')).toBe(true);
    expect(registry.unregister('horology.gear')).toBe(false);
    expect(registry.has('horology.gear')).toBe(false);
    expect(registry.size).toBe(2);

    // Re-registering after unregister succeeds
    registry.register({
      kind: 'horology.gear',
      displayName: 'Watch Gear v2',
      version: 2,
    });
    expect(registry.lookup('horology.gear')?.version).toBe(2);
  });

  it('guards against duplicate kinds, namespace mismatches, and invalid descriptors', () => {
    const registry = createFeatureExtensionRegistry();
    registry.register({
      kind: 'horology.gear',
      displayName: 'Watch Gear',
      version: 1,
    });

    try {
      registry.register({
        kind: 'horology.gear',
        displayName: 'Duplicate Gear',
        version: 1,
      });
      expect.unreachable('Expected duplicate registration to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(FeatureExtensionRegistryError);
      expect((error as FeatureExtensionRegistryError).code).toBe('DUPLICATE_KIND');
      expect((error as FeatureExtensionRegistryError).kind).toBe('horology.gear');
    }

    try {
      registry.register({
        kind: 'leather.stitchLine',
        namespace: 'horology',
        displayName: 'Mismatched',
        version: 1,
      });
      expect.unreachable('Expected namespace mismatch to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(FeatureExtensionRegistryError);
      expect((error as FeatureExtensionRegistryError).code).toBe('NAMESPACE_MISMATCH');
    }

    expect(() =>
      registry.register({
        kind: 'leather.skive',
        displayName: '   ',
        version: 1,
      }),
    ).toThrow(FeatureExtensionRegistryError);

    expect(() =>
      registry.register({
        kind: 'leather.skive',
        displayName: 'Skive',
        version: 0,
      }),
    ).toThrow(FeatureExtensionRegistryError);

    expect(() => registry.list('INVALID')).toThrow(FeatureExtensionRegistryError);
  });

  it('supports immutable copy-on-write transitions via withRegistered and withUnregistered', () => {
    const base = createFeatureExtensionRegistry();
    const withLeather = base.withRegistered({
      kind: 'leather.stitchLine',
      displayName: 'Stitch Line',
      version: 1,
    });
    const withHorology = withLeather.withRegistered({
      kind: 'horology.escapement',
      displayName: 'Swiss Lever Escapement',
      version: 1,
    });
    const withoutLeather = withHorology.withUnregistered('leather.stitchLine');

    expect(base.size).toBe(0);
    expect(withLeather.list().map((d) => d.kind)).toEqual(['leather.stitchLine']);
    expect(withHorology.list().map((d) => d.kind)).toEqual([
      'horology.escapement',
      'leather.stitchLine',
    ]);
    expect(withoutLeather.list().map((d) => d.kind)).toEqual(['horology.escapement']);
  });
});
