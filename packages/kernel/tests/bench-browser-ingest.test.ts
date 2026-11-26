import { describe, expect, it } from 'vitest';
import {
  compareCrossOsDeterminismReports,
  REQUIRED_DETERMINISM_PLATFORMS,
  type CrossOsDeterminismArtifact,
  type DeterminismPlatform,
} from '../src/index.js';

const HASH_AP214 = 'a'.repeat(64);
const HASH_AP242 = 'b'.repeat(64);
const HASH_DIFF = 'c'.repeat(64);

function makeArtifact(
  platform: DeterminismPlatform,
  overrides: Partial<CrossOsDeterminismArtifact> = {},
): CrossOsDeterminismArtifact {
  return {
    schemaVersion: '1.0.0',
    platform,
    os: `${platform}-test-os`,
    browser: 'Chromium 135.0.0.0',
    nodeVersion: 'v22.15.0',
    commit: '169f5dc',
    fixtureId: 'default-box-20x30x40-machining-v1',
    stepAp214Sha256: HASH_AP214,
    stepAp242Sha256: HASH_AP242,
    chromiumRunsIdentical: true,
    matchesNodeKernel: true,
    ...overrides,
  };
}

describe('Cross-OS determinism comparator (ADR 011 E-02)', () => {
  it('returns incomplete when 0 or 1 OS (Linux-only) is recorded — never fabricates macOS/Windows pass', () => {
    expect(REQUIRED_DETERMINISM_PLATFORMS).toEqual(['linux', 'darwin', 'win32']);

    const empty = compareCrossOsDeterminismReports([]);
    expect(empty.complete).toBe(false);
    expect(empty.pass).toBe(false);
    expect(empty.verifiedPlatforms).toEqual([]);
    expect(empty.missingPlatforms).toEqual(['linux', 'darwin', 'win32']);

    const linuxOnly = compareCrossOsDeterminismReports([makeArtifact('linux')]);
    expect(linuxOnly.complete).toBe(false);
    expect(linuxOnly.pass).toBe(false);
    expect(linuxOnly.allHashesMatch).toBe(true);
    expect(linuxOnly.verifiedPlatforms).toEqual(['linux']);
    expect(linuxOnly.missingPlatforms).toEqual(['darwin', 'win32']);
    expect(linuxOnly.notes).toContain('1/3 OSes verified');
    expect(linuxOnly.notes).toContain('darwin, win32');
  });

  it('passes 100% only when all 3 OSes (linux, darwin, win32) exist with matching SHA-256 digests and internal parity', () => {
    const result = compareCrossOsDeterminismReports([
      makeArtifact('linux'),
      makeArtifact('darwin', {
        stepAp214Sha256: HASH_AP214.toUpperCase(),
        stepAp242Sha256: HASH_AP242.toUpperCase(),
      }),
      makeArtifact('win32'),
    ]);

    expect(result.complete).toBe(true);
    expect(result.allHashesMatch).toBe(true);
    expect(result.pass).toBe(true);
    expect(result.verifiedPlatforms).toEqual(['linux', 'darwin', 'win32']);
    expect(result.missingPlatforms).toEqual([]);
    expect(result.notes).toContain('3/3 OSes verified');
  });

  it('fails when all 3 OSes are present but any digest mismatches, fixture differs, or internal check fails', () => {
    const hashMismatch = compareCrossOsDeterminismReports([
      makeArtifact('linux'),
      makeArtifact('darwin'),
      makeArtifact('win32', { stepAp242Sha256: HASH_DIFF }),
    ]);
    expect(hashMismatch.complete).toBe(true);
    expect(hashMismatch.allHashesMatch).toBe(false);
    expect(hashMismatch.pass).toBe(false);
    expect(hashMismatch.notes).toContain('win32: SHA-256 mismatch');

    const nodeMismatch = compareCrossOsDeterminismReports([
      makeArtifact('linux'),
      makeArtifact('darwin', { matchesNodeKernel: false }),
      makeArtifact('win32'),
    ]);
    expect(nodeMismatch.complete).toBe(true);
    expect(nodeMismatch.allHashesMatch).toBe(true);
    expect(nodeMismatch.pass).toBe(false);
    expect(nodeMismatch.notes).toContain('darwin: chromium vs Node kernel mismatch');

    const invalidHex = compareCrossOsDeterminismReports([
      makeArtifact('linux', { stepAp214Sha256: 'not-a-sha256' }),
      makeArtifact('darwin'),
      makeArtifact('win32'),
    ]);
    expect(invalidHex.complete).toBe(true);
    expect(invalidHex.allHashesMatch).toBe(false);
    expect(invalidHex.pass).toBe(false);
  });
});
