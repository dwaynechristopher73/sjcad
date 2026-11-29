/** Supported operating-system platforms required for ADR 011 E-02 cross-OS determinism. */
export type DeterminismPlatform = 'linux' | 'darwin' | 'win32';

/** Canonical list of all 3 OS platforms required before E-02 can report complete parity. */
export const REQUIRED_DETERMINISM_PLATFORMS: readonly DeterminismPlatform[] = [
  'linux',
  'darwin',
  'win32',
];

/**
 * Cross-OS Chromium-vs-Node determinism artifact (ADR 011 E-02, ADR 021 §3).
 *
 * Schema `1.0.0` carries STEP AP214/AP242 SHA-256 digests.
 * Schema `1.1.0` adds `generatedAtIso`, positive integer byte lengths, and `K-08`
 * shop-file `SVG` (1:1 mm) and `DXF` (AC1015) SHA-256 digests + byte lengths.
 */
export interface CrossOsDeterminismArtifact {
  readonly schemaVersion: '1.0.0' | '1.1.0';
  readonly platform: DeterminismPlatform;
  readonly os: string;
  readonly browser: string;
  readonly nodeVersion: string;
  readonly commit: string;
  readonly generatedAtIso?: string | undefined;
  readonly fixtureId: string;
  readonly stepAp214Sha256: string;
  readonly stepAp242Sha256: string;
  readonly stepAp214Bytes?: number | undefined;
  readonly stepAp242Bytes?: number | undefined;
  readonly svgSha256?: string | undefined;
  readonly svgBytes?: number | undefined;
  readonly dxfSha256?: string | undefined;
  readonly dxfBytes?: number | undefined;
  readonly chromiumRunsIdentical: boolean;
  readonly matchesNodeKernel: boolean;
}

/** Optional strictness controls for `compareCrossOsDeterminismReports`. */
export interface CompareCrossOsDeterminismOptions {
  /**
   * When `true`, all verified platforms must share the exact same non-empty `commit`
   * SHA (preventing mixed-commit passes) and carry canonical OS kernel labels
   * (`Linux`, `Darwin`, `Windows_NT`). Defaults to `false` for `1.0.0` backward compat.
   */
  readonly requireSameCommit?: boolean | undefined;
  /**
   * When `true`, all verified platforms must provide valid matching 64-hex SHA-256
   * digests and identical positive integer byte lengths for `STEP AP214`, `STEP AP242`,
   * `SVG`, and `DXF`. Defaults to `false` (auto-enabled whenever any artifact carries
   * schema `1.1.0` or SVG/DXF/byte-length fields).
   */
  readonly requireSvgDxf?: boolean | undefined;
  /**
   * Optional expected commit SHA (e.g. current `HEAD` short SHA) that all platforms
   * must match. Implies same-commit validation when supplied.
   */
  readonly expectedCommit?: string | undefined;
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

/** Commit-stamped 3-OS cross-platform determinism summary (ADR 021 §3 / R14 §2.2). */
export interface CrossOsDeterminismSummaryV1 {
  readonly schemaVersion: '1.0.0';
  readonly commit: string;
  readonly generatedAtIso: string;
  readonly fixtureId: string;
  readonly artifacts: readonly CrossOsDeterminismArtifact[];
  readonly comparison: CrossOsDeterminismComparison;
}

/** Options for `selectLatestCrossOsCommitArtifacts`. */
export interface SelectLatestCrossOsArtifactsOptions {
  /**
   * Optional preferred commit SHA (e.g. current `HEAD`) used as fallback when no
   * complete 3-OS commit exists, or as a tiebreaker when timestamps are equal.
   */
  readonly preferredCommit?: string | undefined;
}

const SHA256_HEX_RE = /^[0-9a-f]{64}$/i;
const EXPECTED_OS_KERNEL_RE: Readonly<Record<DeterminismPlatform, RegExp>> = {
  linux: /^Linux\b/,
  darwin: /^Darwin\b/,
  win32: /^Windows_NT\b/,
};
const ANY_CANONICAL_KERNEL_RE = /^(Linux|Darwin|Windows_NT)\b/;

function isValidSchemaVersion(value: unknown): value is '1.0.0' | '1.1.0' {
  return value === '1.0.0' || value === '1.1.0';
}

function isValidPlatform(value: unknown): value is DeterminismPlatform {
  return value === 'linux' || value === 'darwin' || value === 'win32';
}

function isValidSha256(value: unknown): value is string {
  return typeof value === 'string' && SHA256_HEX_RE.test(value);
}

function isPositiveSafeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Number.isSafeInteger(value) && value > 0;
}

function parseIsoTimestampMs(iso: string | undefined): number {
  if (typeof iso !== 'string' || iso.trim().length === 0) {
    return Number.NEGATIVE_INFINITY;
  }
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
}

function schemaRank(version: '1.0.0' | '1.1.0'): number {
  return version === '1.1.0' ? 2 : 1;
}

function hasExtendedFormatFields(artifact: CrossOsDeterminismArtifact): boolean {
  return (
    artifact.schemaVersion === '1.1.0' ||
    artifact.stepAp214Bytes !== undefined ||
    artifact.stepAp242Bytes !== undefined ||
    artifact.svgSha256 !== undefined ||
    artifact.svgBytes !== undefined ||
    artifact.dxfSha256 !== undefined ||
    artifact.dxfBytes !== undefined
  );
}

function shouldReplaceArtifact(
  existing: CrossOsDeterminismArtifact,
  candidate: CrossOsDeterminismArtifact,
): boolean {
  const existingTs = parseIsoTimestampMs(existing.generatedAtIso);
  const candidateTs = parseIsoTimestampMs(candidate.generatedAtIso);

  if (existingTs !== Number.NEGATIVE_INFINITY || candidateTs !== Number.NEGATIVE_INFINITY) {
    if (candidateTs !== existingTs) {
      return candidateTs > existingTs;
    }
  }

  const existingRank = schemaRank(existing.schemaVersion);
  const candidateRank = schemaRank(candidate.schemaVersion);
  if (candidateRank !== existingRank) {
    return candidateRank > existingRank;
  }

  return true;
}

/**
 * Group cross-OS determinism artifacts strictly by `commit` and select the newest
 * complete 3-OS (`linux`, `darwin`, `win32`) commit by `generatedAtIso` — permanently
 * preventing older commits from overwriting newer commits via alphabetical SHA sorting.
 *
 * When no commit has all 3 platforms, falls back to `options.preferredCommit` (if present
 * in the input) or otherwise the newest incomplete commit by `generatedAtIso`.
 */
export function selectLatestCrossOsCommitArtifacts(
  artifacts: readonly CrossOsDeterminismArtifact[],
  options?: SelectLatestCrossOsArtifactsOptions,
): readonly CrossOsDeterminismArtifact[] {
  interface CommitBucket {
    readonly commitKey: string;
    readonly byPlatform: Map<DeterminismPlatform, CrossOsDeterminismArtifact>;
    latestTimestampMs: number;
    maxSchemaRank: number;
    lastInputIndex: number;
  }

  const buckets = new Map<string, CommitBucket>();

  for (let i = 0; i < artifacts.length; i += 1) {
    const artifact = artifacts[i];
    if (
      artifact === undefined ||
      !isValidSchemaVersion(artifact.schemaVersion) ||
      !isValidPlatform(artifact.platform)
    ) {
      continue;
    }
    const commitKey = typeof artifact.commit === 'string' ? artifact.commit.trim().toLowerCase() : '';
    if (commitKey.length === 0) {
      continue;
    }

    let bucket = buckets.get(commitKey);
    if (bucket === undefined) {
      bucket = {
        commitKey,
        byPlatform: new Map<DeterminismPlatform, CrossOsDeterminismArtifact>(),
        latestTimestampMs: Number.NEGATIVE_INFINITY,
        maxSchemaRank: 0,
        lastInputIndex: i,
      };
      buckets.set(commitKey, bucket);
    }

    const existing = bucket.byPlatform.get(artifact.platform);
    if (existing === undefined || shouldReplaceArtifact(existing, artifact)) {
      bucket.byPlatform.set(artifact.platform, artifact);
    }

    const ts = parseIsoTimestampMs(artifact.generatedAtIso);
    if (ts > bucket.latestTimestampMs) {
      bucket.latestTimestampMs = ts;
    }
    const rank = schemaRank(artifact.schemaVersion);
    if (rank > bucket.maxSchemaRank) {
      bucket.maxSchemaRank = rank;
    }
    bucket.lastInputIndex = i;
  }

  if (buckets.size === 0) {
    return [];
  }

  const preferredKey = options?.preferredCommit?.trim().toLowerCase() ?? '';
  const allBuckets = Array.from(buckets.values());
  const completeBuckets = allBuckets.filter((b) =>
    REQUIRED_DETERMINISM_PLATFORMS.every((platform) => b.byPlatform.has(platform)),
  );

  const compareBuckets = (a: CommitBucket, b: CommitBucket, preferCount: boolean): number => {
    // 1. Newest generatedAtIso strictly wins (prevents alphabetical SHA overwrite).
    if (a.latestTimestampMs !== b.latestTimestampMs) {
      return b.latestTimestampMs - a.latestTimestampMs;
    }
    // 2. When timestamps are absent or tied, prefer preferredCommit.
    if (preferredKey.length > 0) {
      const aPref = a.commitKey === preferredKey ? 1 : 0;
      const bPref = b.commitKey === preferredKey ? 1 : 0;
      if (aPref !== bPref) {
        return bPref - aPref;
      }
    }
    // 3. For incomplete fallback, more verified platforms win over fewer.
    if (preferCount && a.byPlatform.size !== b.byPlatform.size) {
      return b.byPlatform.size - a.byPlatform.size;
    }
    // 4. Schema 1.1.0 over 1.0.0.
    if (a.maxSchemaRank !== b.maxSchemaRank) {
      return b.maxSchemaRank - a.maxSchemaRank;
    }
    // 5. Deterministic fallback: later input position.
    return b.lastInputIndex - a.lastInputIndex;
  };

  let chosen: CommitBucket;
  if (completeBuckets.length > 0) {
    completeBuckets.sort((a, b) => compareBuckets(a, b, false));
    chosen = completeBuckets[0]!;
  } else if (preferredKey.length > 0 && buckets.has(preferredKey)) {
    chosen = buckets.get(preferredKey)!;
  } else {
    allBuckets.sort((a, b) => compareBuckets(a, b, true));
    chosen = allBuckets[0]!;
  }

  const ordered: CrossOsDeterminismArtifact[] = [];
  for (const platform of REQUIRED_DETERMINISM_PLATFORMS) {
    const entry = chosen.byPlatform.get(platform);
    if (entry !== undefined) {
      ordered.push(entry);
    }
  }
  return ordered;
}

/**
 * Compare recorded per-OS Chromium-vs-Node determinism artifacts for ADR 011 `E-02`.
 *
 * Honesty & Zero-Fabrication Contract (ADR 011 / ADR 021 §3):
 * - `complete === true` ONLY when valid artifacts exist for all 3 required OSes
 *   (`linux`, `darwin`, `win32`).
 * - `pass === true` ONLY when `complete === true`, all 3 platforms pass internal
 *   `chromiumRunsIdentical && matchesNodeKernel`, share the same `fixtureId` (and
 *   identical `commit` when `requireSameCommit: true` or `expectedCommit` is set),
 *   carry distinct valid OS kernel labels (`Linux` / `Darwin` / `Windows_NT` in strict
 *   or schema `1.1.0` mode), and produce byte-identical `STEP AP214`, `STEP AP242`
 *   (and `SVG` + `DXF` digests and positive integer byte lengths when `requireSvgDxf`
 *   is enabled or any artifact carries schema `1.1.0` / extended fields).
 */
export function compareCrossOsDeterminismReports(
  artifacts: readonly CrossOsDeterminismArtifact[],
  options?: CompareCrossOsDeterminismOptions,
): CrossOsDeterminismComparison {
  const byPlatform = new Map<DeterminismPlatform, CrossOsDeterminismArtifact>();

  for (const artifact of artifacts) {
    if (!isValidSchemaVersion(artifact.schemaVersion) || !isValidPlatform(artifact.platform)) {
      continue;
    }
    const existing = byPlatform.get(artifact.platform);
    if (existing === undefined || shouldReplaceArtifact(existing, artifact)) {
      byPlatform.set(artifact.platform, artifact);
    }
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

  const verifiedEntries = verifiedPlatforms.map((platform) => byPlatform.get(platform)!);
  const first = verifiedEntries[0]!;
  const refFixture = first.fixtureId.trim();
  const refAp214 = first.stepAp214Sha256.toLowerCase();
  const refAp242 = first.stepAp242Sha256.toLowerCase();

  const requireSameCommit =
    options?.requireSameCommit === true ||
    (options?.expectedCommit !== undefined && options.expectedCommit.trim().length > 0);
  const expectedCommitRaw = options?.expectedCommit?.trim();
  const refCommit =
    expectedCommitRaw !== undefined && expectedCommitRaw.length > 0
      ? expectedCommitRaw
      : first.commit.trim();
  const refCommitNormalized = refCommit.toLowerCase();

  const checkExtendedFormats =
    options?.requireSvgDxf === true || verifiedEntries.some((entry) => hasExtendedFormatFields(entry));
  const strictKernelLabels =
    requireSameCommit ||
    options?.requireSvgDxf === true ||
    verifiedEntries.some((entry) => entry.schemaVersion === '1.1.0');

  const refAp214Bytes = first.stepAp214Bytes;
  const refAp242Bytes = first.stepAp242Bytes;
  const refSvg = typeof first.svgSha256 === 'string' ? first.svgSha256.toLowerCase() : null;
  const refSvgBytes = first.svgBytes;
  const refDxf = typeof first.dxfSha256 === 'string' ? first.dxfSha256.toLowerCase() : null;
  const refDxfBytes = first.dxfBytes;

  let allHashesMatch =
    refFixture.length > 0 && isValidSha256(refAp214) && isValidSha256(refAp242);
  if (checkExtendedFormats) {
    allHashesMatch =
      allHashesMatch &&
      isPositiveSafeInteger(refAp214Bytes) &&
      isPositiveSafeInteger(refAp242Bytes) &&
      isValidSha256(refSvg) &&
      isPositiveSafeInteger(refSvgBytes) &&
      isValidSha256(refDxf) &&
      isPositiveSafeInteger(refDxfBytes);
  }

  let allInternalChecksPass = true;
  const failureDetails: string[] = [];
  const seenOsLabels = new Map<string, DeterminismPlatform>();

  if (requireSameCommit && (refCommitNormalized.length === 0 || refCommitNormalized === 'unknown')) {
    allInternalChecksPass = false;
    failureDetails.push(`invalid reference commit (${refCommit || 'empty'})`);
  }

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

    if (checkExtendedFormats) {
      const svg = isValidSha256(entry.svgSha256) ? entry.svgSha256.toLowerCase() : null;
      const dxf = isValidSha256(entry.dxfSha256) ? entry.dxfSha256.toLowerCase() : null;
      const bytesValid =
        isPositiveSafeInteger(entry.stepAp214Bytes) &&
        isPositiveSafeInteger(entry.stepAp242Bytes) &&
        isPositiveSafeInteger(entry.svgBytes) &&
        isPositiveSafeInteger(entry.dxfBytes);

      if (svg === null || dxf === null) {
        allHashesMatch = false;
        failureDetails.push(`${platform}: missing or invalid SVG/DXF SHA-256`);
      } else if (refSvg !== null && refDxf !== null && (svg !== refSvg || dxf !== refDxf)) {
        allHashesMatch = false;
        failureDetails.push(`${platform}: SVG/DXF SHA-256 mismatch`);
      }

      if (!bytesValid) {
        allHashesMatch = false;
        failureDetails.push(`${platform}: missing or invalid byte-length metadata`);
      } else if (
        isPositiveSafeInteger(refAp214Bytes) &&
        isPositiveSafeInteger(refAp242Bytes) &&
        isPositiveSafeInteger(refSvgBytes) &&
        isPositiveSafeInteger(refDxfBytes) &&
        (entry.stepAp214Bytes !== refAp214Bytes ||
          entry.stepAp242Bytes !== refAp242Bytes ||
          entry.svgBytes !== refSvgBytes ||
          entry.dxfBytes !== refDxfBytes)
      ) {
        allHashesMatch = false;
        failureDetails.push(`${platform}: byte-length mismatch`);
      }
    }

    if (entry.fixtureId.trim() !== refFixture) {
      allHashesMatch = false;
      failureDetails.push(`${platform}: fixtureId mismatch (${entry.fixtureId} !== ${refFixture})`);
    }

    if (requireSameCommit) {
      const entryCommit = typeof entry.commit === 'string' ? entry.commit.trim() : '';
      const entryCommitNormalized = entryCommit.toLowerCase();
      if (entryCommitNormalized.length === 0 || entryCommitNormalized === 'unknown') {
        allInternalChecksPass = false;
        failureDetails.push(`${platform}: missing commit SHA`);
      } else if (entryCommitNormalized !== refCommitNormalized) {
        allInternalChecksPass = false;
        failureDetails.push(`${platform}: commit mismatch (${entryCommit} !== ${refCommit})`);
      }
    }

    const osLabel = typeof entry.os === 'string' ? entry.os.trim() : '';
    const osLabelNormalized = osLabel.toLowerCase();
    if (osLabel.length === 0) {
      allInternalChecksPass = false;
      failureDetails.push(`${platform}: empty OS label`);
    } else {
      const priorPlatform = seenOsLabels.get(osLabelNormalized);
      if (priorPlatform !== undefined) {
        allInternalChecksPass = false;
        failureDetails.push(`${platform}: duplicate OS kernel label with ${priorPlatform} (${osLabel})`);
      } else {
        seenOsLabels.set(osLabelNormalized, platform);
      }

      const expectedKernelRe = EXPECTED_OS_KERNEL_RE[platform];
      if (strictKernelLabels) {
        if (!expectedKernelRe.test(osLabel)) {
          allInternalChecksPass = false;
          failureDetails.push(`${platform}: invalid OS kernel label (${osLabel})`);
        }
      } else if (ANY_CANONICAL_KERNEL_RE.test(osLabel) && !expectedKernelRe.test(osLabel)) {
        allInternalChecksPass = false;
        failureDetails.push(`${platform}: mismatched OS kernel label (${osLabel})`);
      }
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

  let digestPreview: string;
  if (
    checkExtendedFormats &&
    isValidSha256(refAp214) &&
    isValidSha256(refAp242) &&
    isValidSha256(refSvg) &&
    isValidSha256(refDxf)
  ) {
    digestPreview = `AP214=${refAp214.slice(0, 12)}, AP242=${refAp242.slice(0, 12)}, SVG=${refSvg.slice(0, 12)}, DXF=${refDxf.slice(0, 12)}`;
  } else if (isValidSha256(refAp214) && isValidSha256(refAp242)) {
    digestPreview = `AP214=${refAp214.slice(0, 12)}, AP242=${refAp242.slice(0, 12)}`;
  } else {
    digestPreview = 'invalid digest';
  }

  let notes: string;
  if (pass) {
    const commitSuffix = requireSameCommit ? ` @ ${refCommit}` : '';
    notes = `3/3 OSes verified (${verifiedPlatforms.join(', ')}${commitSuffix}) identical [${digestPreview}]`;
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

/**
 * Render a concise GitHub-Flavored Markdown comparison table for a 3-OS `E-02` summary
 * (used by `packages/kernel/scripts/verify-e02-summary.mjs` and `$GITHUB_STEP_SUMMARY`).
 */
export function renderCrossOsDeterminismMarkdown(summary: CrossOsDeterminismSummaryV1): string {
  const verdict = summary.comparison.pass ? 'PASS (100%)' : 'FAIL';
  const lines: string[] = [
    `## SJ Cad E-02 Cross-OS Determinism Summary — ${verdict}`,
    '',
    `- **Commit:** \`${summary.commit}\``,
    `- **Fixture:** \`${summary.fixtureId}\``,
    `- **Generated:** \`${summary.generatedAtIso}\``,
    `- **Verified OSes:** ${summary.comparison.verifiedPlatforms.join(', ') || 'none'}`,
    `- **Status:** ${summary.comparison.notes}`,
    '',
    '| Platform | OS Kernel | Browser | STEP AP214 (`sha256` / bytes) | STEP AP242 (`sha256` / bytes) | SVG (`sha256` / bytes) | DXF (`sha256` / bytes) | 3× Runs | = Node |',
    '| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: | :---: |',
  ];

  const fmtCell = (hash: string | undefined, bytes: number | undefined): string => {
    const h = typeof hash === 'string' && hash.length >= 12 ? hash.slice(0, 12) : 'missing';
    const b = typeof bytes === 'number' ? `${String(bytes)} B` : '—';
    return `\`${h}\` (${b})`;
  };

  for (const artifact of summary.artifacts) {
    lines.push(
      `| \`${artifact.platform}\` | ${artifact.os} | ${artifact.browser} | ${fmtCell(artifact.stepAp214Sha256, artifact.stepAp214Bytes)} | ${fmtCell(artifact.stepAp242Sha256, artifact.stepAp242Bytes)} | ${fmtCell(artifact.svgSha256, artifact.svgBytes)} | ${fmtCell(artifact.dxfSha256, artifact.dxfBytes)} | ${artifact.chromiumRunsIdentical ? 'PASS' : 'FAIL'} | ${artifact.matchesNodeKernel ? 'PASS' : 'FAIL'} |`,
    );
  }

  return `${lines.join('\n')}\n`;
}
