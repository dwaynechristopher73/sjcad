/** Supported operating-system platforms required for ADR 011 E-02 cross-OS determinism. */
export type DeterminismPlatform = 'linux' | 'darwin' | 'win32';

/** Canonical list of all 3 OS platforms required before E-02 can report complete parity. */
export const REQUIRED_DETERMINISM_PLATFORMS: readonly DeterminismPlatform[] = [
  'linux',
  'darwin',
  'win32',
];

/** Schema v1.0.0 cross-OS Chromium-vs-Node STEP determinism artifact (ADR 011 E-02). */
export interface CrossOsDeterminismArtifact {
  readonly schemaVersion: '1.0.0';
  readonly platform: DeterminismPlatform;
  readonly os: string;
  readonly browser: string;
  readonly nodeVersion: string;
  readonly commit: string;
  readonly fixtureId: string;
  readonly stepAp214Sha256: string;
  readonly stepAp242Sha256: string;
  readonly chromiumRunsIdentical: boolean;
  readonly matchesNodeKernel: boolean;
}

/** Deterministic cross-OS comparison result returned by compareCrossOsDeterminismReports. */
export interface CrossOsDeterminismComparison {
  readonly complete: boolean;
  readonly verifiedPlatforms: readonly DeterminismPlatform[];
  readonly missingPlatforms: readonly DeterminismPlatform[];
  readonly allHashesMatch: boolean;
  readonly pass: boolean;
  readonly notes: string;
}

const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;

function isValidPlatform(value: unknown): value is DeterminismPlatform {
  return value === 'linux' || value === 'darwin' || value === 'win32';
}

function isValidSha256(value: unknown): value is string {
  return typeof value === 'string' && SHA256_HEX_RE.test(value);
}

/**
 * Compare recorded per-OS Chromium-vs-Node STEP determinism artifacts for ADR 011 `E-02`.
 *
 * Honesty & Zero-Fabrication Contract:
 * - `complete === true` ONLY when valid artifacts exist for all 3 required OSes
 *   (`linux`, `darwin`, `win32`).
 * - `pass === true` ONLY when `complete === true`, all 3 platforms pass internal
 *   `chromiumRunsIdentical && matchesNodeKernel`, share the same `fixtureId`, and
 *   produce byte-identical `stepAp214Sha256` and `stepAp242Sha256` digests.
 */
export function compareCrossOsDeterminismReports(
  artifacts: readonly CrossOsDeterminismArtifact[],
): CrossOsDeterminismComparison {
  const byPlatform = new Map<DeterminismPlatform, CrossOsDeterminismArtifact>();

  for (const artifact of artifacts) {
    if (artifact.schemaVersion !== '1.0.0' || !isValidPlatform(artifact.platform)) {
      continue;
    }
    byPlatform.set(artifact.platform, artifact);
  }

  const verifiedPlatforms: DeterminismPlatform[] = [];
  const missingPlatforms: DeterminismPlatform[] = [];

  for (const platform of REQUIRED_DETERMINISM_PLATFORMS) {
    if (byPlatform.has(platform)) {
      verifiedPlatforms.push(platform);
    } else {
      missingPlatforms.push(platform);
    }
  }

  if (verifiedPlatforms.length === 0) {
    return {
      complete: false,
      verifiedPlatforms: [],
      missingPlatforms: [...REQUIRED_DETERMINISM_PLATFORMS],
      allHashesMatch: false,
      pass: false,
      notes: '0/3 OSes verified; missing: linux, darwin, win32',
    };
  }

  const first = byPlatform.get(verifiedPlatforms[0]!)!;
  const refFixture = first.fixtureId.trim();
  const refAp214 = first.stepAp214Sha256.toLowerCase();
  const refAp242 = first.stepAp242Sha256.toLowerCase();

  let allHashesMatch =
    refFixture.length > 0 && isValidSha256(refAp214) && isValidSha256(refAp242);
  let allInternalChecksPass = true;
  const failureDetails: string[] = [];

  for (const platform of verifiedPlatforms) {
    const entry = byPlatform.get(platform)!;
    const ap214 = isValidSha256(entry.stepAp214Sha256) ? entry.stepAp214Sha256.toLowerCase() : null;
    const ap242 = isValidSha256(entry.stepAp242Sha256) ? entry.stepAp242Sha256.toLowerCase() : null;

    if (ap214 === null || ap242 === null) {
      allHashesMatch = false;
      failureDetails.push(`${platform}: invalid SHA-256 format`);
    } else if (ap214 !== refAp214 || ap242 !== refAp242) {
      allHashesMatch = false;
      failureDetails.push(`${platform}: SHA-256 mismatch`);
    }

    if (entry.fixtureId.trim() !== refFixture) {
      allHashesMatch = false;
      failureDetails.push(`${platform}: fixtureId mismatch (${entry.fixtureId} !== ${refFixture})`);
    }

    if (!entry.chromiumRunsIdentical) {
      allInternalChecksPass = false;
      failureDetails.push(`${platform}: chromium 3-run mismatch`);
    }
    if (!entry.matchesNodeKernel) {
      allInternalChecksPass = false;
      failureDetails.push(`${platform}: chromium vs Node kernel mismatch`);
    }
  }

  const complete = missingPlatforms.length === 0;
  const pass = complete && allHashesMatch && allInternalChecksPass;

  const digestPreview =
    isValidSha256(refAp214) && isValidSha256(refAp242)
      ? `AP214=${refAp214.slice(0, 12)}, AP242=${refAp242.slice(0, 12)}`
      : 'invalid digest';

  let notes: string;
  if (pass) {
    notes = `3/3 OSes verified (${verifiedPlatforms.join(', ')}) identical [${digestPreview}]`;
  } else if (!complete) {
    const suffix = failureDetails.length > 0 ? `; issues: ${failureDetails.join('; ')}` : '';
    notes = `${String(verifiedPlatforms.length)}/3 OSes verified (${verifiedPlatforms.join(', ')}: ${digestPreview}); pending: ${missingPlatforms.join(', ')}${suffix}`;
  } else {
    notes = `3/3 OSes present but verification FAILED (${failureDetails.join('; ')})`;
  }

  return {
    complete,
    verifiedPlatforms,
    missingPlatforms,
    allHashesMatch,
    pass,
    notes,
  };
}
