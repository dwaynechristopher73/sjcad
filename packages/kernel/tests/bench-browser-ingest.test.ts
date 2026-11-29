import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  compareCrossOsDeterminismReports,
  REQUIRED_DETERMINISM_PLATFORMS,
  type CrossOsDeterminismArtifact,
  type DeterminismPlatform,
} from '../src/index.js';
import {
  renderCrossOsDeterminismMarkdown,
  selectLatestCrossOsCommitArtifacts,
  type CrossOsDeterminismSummaryV1,
} from '../src/bench/cross-os-determinism.js';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const KERNEL_DIR = path.resolve(THIS_DIR, '..');

const HASH_AP214 = 'a'.repeat(64);
const HASH_AP242 = 'b'.repeat(64);
const HASH_SVG = 'd'.repeat(64);
const HASH_DXF = 'e'.repeat(64);
const HASH_DIFF = 'c'.repeat(64);

const CANONICAL_OS_LABELS: Readonly<Record<DeterminismPlatform, string>> = {
  linux: 'Linux 6.8.0-1018-azure (linux x64)',
  darwin: 'Darwin 24.5.0 (darwin arm64)',
  win32: 'Windows_NT 10.0.20348 (win32 x64)',
};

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

function makeArtifactV11(
  platform: DeterminismPlatform,
  overrides: Partial<CrossOsDeterminismArtifact> = {},
): CrossOsDeterminismArtifact {
  return {
    schemaVersion: '1.1.0',
    platform,
    os: CANONICAL_OS_LABELS[platform],
    browser: 'Chromium 135.0.0.0',
    nodeVersion: 'v22.18.0',
    commit: '36110ef',
    generatedAtIso: '2026-11-29T05:00:00.000Z',
    fixtureId: 'default-box-20x30x40-machining-v1',
    stepAp214Sha256: HASH_AP214,
    stepAp242Sha256: HASH_AP242,
    stepAp214Bytes: 4218,
    stepAp242Bytes: 4512,
    svgSha256: HASH_SVG,
    svgBytes: 18420,
    dxfSha256: HASH_DXF,
    dxfBytes: 24910,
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

  it('passes 100% only when all 3 OSes (linux, darwin, win32) exist with matching SHA-256 digests and internal parity (schema 1.0.0 backward compat)', () => {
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

  it('passes schema 1.1.0 strict verification when all 3 OSes match on commit, kernel labels, AP214/AP242/SVG/DXF digests, and positive byte lengths', () => {
    const artifacts = [
      makeArtifactV11('linux'),
      makeArtifactV11('darwin', {
        svgSha256: HASH_SVG.toUpperCase(),
        dxfSha256: HASH_DXF.toUpperCase(),
      }),
      makeArtifactV11('win32'),
    ];

    const result = compareCrossOsDeterminismReports(artifacts, {
      requireSameCommit: true,
      requireSvgDxf: true,
      expectedCommit: '36110ef',
    });

    expect(result.complete).toBe(true);
    expect(result.allHashesMatch).toBe(true);
    expect(result.pass).toBe(true);
    expect(result.notes).toContain('3/3 OSes verified');
    expect(result.notes).toContain('36110ef');
    expect(result.notes).toContain(`SVG=${HASH_SVG.slice(0, 12)}`);
    expect(result.notes).toContain(`DXF=${HASH_DXF.slice(0, 12)}`);

    const summary: CrossOsDeterminismSummaryV1 = {
      schemaVersion: '1.0.0',
      commit: '36110ef',
      generatedAtIso: '2026-11-29T05:05:00.000Z',
      fixtureId: 'default-box-20x30x40-machining-v1',
      artifacts,
      comparison: result,
    };
    const md = renderCrossOsDeterminismMarkdown(summary);
    expect(md).toContain('PASS (100%)');
    expect(md).toContain('Linux 6.8.0-1018-azure');
    expect(md).toContain('Darwin 24.5.0');
    expect(md).toContain('Windows_NT 10.0.20348');
  });

  it('rejects mixed-commit artifacts across linux, darwin, and win32 when requireSameCommit is enabled', () => {
    const mixedCommit = compareCrossOsDeterminismReports(
      [
        makeArtifactV11('linux', { commit: '36110ef' }),
        makeArtifactV11('darwin', { commit: 'e3f1e0b' }),
        makeArtifactV11('win32', { commit: '36110ef' }),
      ],
      { requireSameCommit: true, requireSvgDxf: true },
    );

    expect(mixedCommit.complete).toBe(true);
    expect(mixedCommit.pass).toBe(false);
    expect(mixedCommit.notes).toContain('darwin: commit mismatch (e3f1e0b !== 36110ef)');

    const wrongExpected = compareCrossOsDeterminismReports(
      [
        makeArtifactV11('linux', { commit: '36110ef' }),
        makeArtifactV11('darwin', { commit: '36110ef' }),
        makeArtifactV11('win32', { commit: '36110ef' }),
      ],
      { requireSameCommit: true, expectedCommit: 'dba0e34' },
    );
    expect(wrongExpected.complete).toBe(true);
    expect(wrongExpected.pass).toBe(false);
    expect(wrongExpected.notes).toContain('commit mismatch (36110ef !== dba0e34)');
  });

  it('rejects SVG/DXF digest divergence, byte-length mismatch, non-positive byte counts, and missing 1.1.0 fields under requireSvgDxf', () => {
    const svgMismatch = compareCrossOsDeterminismReports(
      [
        makeArtifactV11('linux'),
        makeArtifactV11('darwin'),
        makeArtifactV11('win32', { svgSha256: HASH_DIFF }),
      ],
      { requireSameCommit: true, requireSvgDxf: true },
    );
    expect(svgMismatch.allHashesMatch).toBe(false);
    expect(svgMismatch.pass).toBe(false);
    expect(svgMismatch.notes).toContain('win32: SVG/DXF SHA-256 mismatch');

    const dxfBytesMismatch = compareCrossOsDeterminismReports(
      [
        makeArtifactV11('linux'),
        makeArtifactV11('darwin', { dxfBytes: 24911 }),
        makeArtifactV11('win32'),
      ],
      { requireSameCommit: true, requireSvgDxf: true },
    );
    expect(dxfBytesMismatch.allHashesMatch).toBe(false);
    expect(dxfBytesMismatch.pass).toBe(false);
    expect(dxfBytesMismatch.notes).toContain('darwin: byte-length mismatch');

    const zeroBytes = compareCrossOsDeterminismReports(
      [
        makeArtifactV11('linux', { stepAp214Bytes: 0 }),
        makeArtifactV11('darwin'),
        makeArtifactV11('win32'),
      ],
      { requireSameCommit: true, requireSvgDxf: true },
    );
    expect(zeroBytes.allHashesMatch).toBe(false);
    expect(zeroBytes.pass).toBe(false);
    expect(zeroBytes.notes).toContain('linux: missing or invalid byte-length metadata');

    const legacyUnderStrictSvgDxf = compareCrossOsDeterminismReports(
      [
        makeArtifact('linux', { os: CANONICAL_OS_LABELS.linux }),
        makeArtifact('darwin', { os: CANONICAL_OS_LABELS.darwin }),
        makeArtifact('win32', { os: CANONICAL_OS_LABELS.win32 }),
      ],
      { requireSameCommit: true, requireSvgDxf: true },
    );
    expect(legacyUnderStrictSvgDxf.allHashesMatch).toBe(false);
    expect(legacyUnderStrictSvgDxf.pass).toBe(false);
    expect(legacyUnderStrictSvgDxf.notes).toContain('missing or invalid SVG/DXF SHA-256');
  });

  it('rejects duplicate or mocked OS kernel labels (e.g. Linux label copied to darwin/win32)', () => {
    const mockedDarwinWithLinuxOs = compareCrossOsDeterminismReports(
      [
        makeArtifactV11('linux'),
        makeArtifactV11('darwin', { os: CANONICAL_OS_LABELS.linux }),
        makeArtifactV11('win32'),
      ],
      { requireSameCommit: true, requireSvgDxf: true },
    );
    expect(mockedDarwinWithLinuxOs.complete).toBe(true);
    expect(mockedDarwinWithLinuxOs.pass).toBe(false);
    expect(mockedDarwinWithLinuxOs.notes).toContain('darwin: duplicate OS kernel label with linux');
    expect(mockedDarwinWithLinuxOs.notes).toContain('darwin: invalid OS kernel label');

    const nonCanonicalKernelLabel = compareCrossOsDeterminismReports(
      [
        makeArtifactV11('linux'),
        makeArtifactV11('darwin', { os: 'mocked-mac-os 15.0' }),
        makeArtifactV11('win32'),
      ],
      { requireSameCommit: true, requireSvgDxf: true },
    );
    expect(nonCanonicalKernelLabel.pass).toBe(false);
    expect(nonCanonicalKernelLabel.notes).toContain('darwin: invalid OS kernel label');
  });

  it('prevents alphabetical-SHA overwrite via selectLatestCrossOsCommitArtifacts (older e3f1e0b never shadows newer 36110ef)', () => {
    // Alphabetical order places `36110ef` BEFORE `e3f1e0b` (which previously caused `e3f1e0b` to overwrite `36110ef`).
    const newerComplete = [
      makeArtifactV11('linux', { commit: '36110ef', generatedAtIso: '2026-11-29T05:00:00.000Z' }),
      makeArtifactV11('darwin', { commit: '36110ef', generatedAtIso: '2026-11-29T05:00:05.000Z' }),
      makeArtifactV11('win32', { commit: '36110ef', generatedAtIso: '2026-11-29T05:00:10.000Z' }),
    ];
    const olderComplete = [
      makeArtifactV11('linux', {
        commit: 'e3f1e0b',
        generatedAtIso: '2026-11-25T10:00:00.000Z',
        stepAp214Sha256: HASH_DIFF,
      }),
      makeArtifactV11('darwin', {
        commit: 'e3f1e0b',
        generatedAtIso: '2026-11-25T10:00:05.000Z',
        stepAp214Sha256: HASH_DIFF,
      }),
      makeArtifactV11('win32', {
        commit: 'e3f1e0b',
        generatedAtIso: '2026-11-25T10:00:10.000Z',
        stepAp214Sha256: HASH_DIFF,
      }),
    ];
    const newerIncomplete = [
      makeArtifactV11('linux', { commit: 'ffffff0', generatedAtIso: '2026-11-30T01:00:00.000Z' }),
    ];

    // Feed in alphabetical commit order (`36110ef`, then `e3f1e0b`, then incomplete `ffffff0`).
    const selected = selectLatestCrossOsCommitArtifacts([
      ...newerComplete,
      ...olderComplete,
      ...newerIncomplete,
    ]);
    expect(selected).toHaveLength(3);
    expect(selected.map((a) => a.commit)).toEqual(['36110ef', '36110ef', '36110ef']);
    expect(selected.map((a) => a.platform)).toEqual(['linux', 'darwin', 'win32']);
    expect(selected[0]?.stepAp214Sha256).toBe(HASH_AP214);

    // Incomplete fallback: older `e3f1e0b` still never shadows newer `36110ef` (Linux-only).
    const selectedIncomplete = selectLatestCrossOsCommitArtifacts([
      newerComplete[0]!,
      olderComplete[0]!,
    ]);
    expect(selectedIncomplete).toHaveLength(1);
    expect(selectedIncomplete[0]?.commit).toBe('36110ef');

    // Never mixes platforms across different commits even when no commit is complete.
    const mixedIncomplete = selectLatestCrossOsCommitArtifacts([
      makeArtifactV11('linux', { commit: '36110ef', generatedAtIso: '2026-11-29T05:00:00.000Z' }),
      makeArtifactV11('darwin', { commit: 'e3f1e0b', generatedAtIso: '2026-11-25T10:00:00.000Z' }),
      makeArtifactV11('win32', { commit: '36110ef', generatedAtIso: '2026-11-29T05:00:10.000Z' }),
    ]);
    expect(mixedIncomplete.map((a) => a.platform)).toEqual(['linux', 'win32']);
    expect(mixedIncomplete.every((a) => a.commit === '36110ef')).toBe(true);
  });

  it('verifies nested 3-OS artifact directories offline via verify-e02-summary.mjs', async () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), 'sjcad-e02-verify-test-'));
    try {
      const inDir = path.join(tmpDir, 'e02-artifacts');
      for (const platform of REQUIRED_DETERMINISM_PLATFORMS) {
        const subDir = path.join(inDir, `e02-${platform}`);
        mkdirSync(subDir, { recursive: true });
        writeFileSync(
          path.join(subDir, `e02-determinism-${platform}.json`),
          `${JSON.stringify(makeArtifactV11(platform), null, 2)}\n`,
          'utf8',
        );
      }

      const outJson = path.join(tmpDir, 'summary.json');
      const outMd = path.join(tmpDir, 'summary.md');
      const verifyModUrl = pathToFileURL(
        path.join(KERNEL_DIR, 'scripts', 'verify-e02-summary.mjs'),
      ).href;
      const mod = (await import(verifyModUrl)) as {
        verifyCrossOsSummaryDirectory: (opts: {
          inDir: string;
          outPath: string;
          markdownOutPath: string;
          expectedCommit: string;
        }) => Promise<{ summary: CrossOsDeterminismSummaryV1; markdown: string }>;
      };

      const passRun = await mod.verifyCrossOsSummaryDirectory({
        inDir,
        outPath: outJson,
        markdownOutPath: outMd,
        expectedCommit: '36110ef',
      });
      expect(passRun.summary.schemaVersion).toBe('1.0.0');
      expect(passRun.summary.comparison.pass).toBe(true);
      expect(passRun.summary.artifacts).toHaveLength(3);
      expect(JSON.parse(readFileSync(outJson, 'utf8')).comparison.pass).toBe(true);
      expect(readFileSync(outMd, 'utf8')).toContain('PASS (100%)');

      // Mutate Windows DXF digest -> verifier MUST fail honestly.
      writeFileSync(
        path.join(inDir, 'e02-win32', 'e02-determinism-win32.json'),
        `${JSON.stringify(makeArtifactV11('win32', { dxfSha256: HASH_DIFF }), null, 2)}\n`,
        'utf8',
      );
      const failRun = await mod.verifyCrossOsSummaryDirectory({
        inDir,
        outPath: outJson,
        markdownOutPath: outMd,
        expectedCommit: '36110ef',
      });
      expect(failRun.summary.comparison.pass).toBe(false);
      expect(failRun.summary.comparison.notes).toContain('win32: SVG/DXF SHA-256 mismatch');
    } finally {
      rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
