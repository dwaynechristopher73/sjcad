import {
  METRIC_REGISTRY,
  type HostClass,
  type MetricSpec,
} from './metric-registry.js';

/** Hardware and runtime fingerprint embedded in every recorded benchmark report (ADR 011 §4). */
export interface HostFingerprint {
  readonly hostClass: HostClass;
  readonly os: string;
  readonly cpuModel: string;
  readonly logicalCores: number;
  readonly memoryGb: number;
  readonly gpuRenderer: string | null;
  readonly browser: string | null;
  readonly nodeVersion: string;
}

/** Real recorded measurement for a single registered benchmark metric. */
export interface MetricResult {
  readonly id: MetricSpec['id'];
  readonly value: number;
  readonly pass: boolean;
  readonly unit?: string | undefined;
  readonly samples?: readonly number[] | undefined;
  readonly testCount?: number | undefined;
  readonly passedTestCount?: number | undefined;
  readonly notes?: string | undefined;
}

/** Deterministic summary computed across a registry and a set of recorded metric results. */
export interface BenchmarkSummary {
  readonly parityPassed: number;
  readonly parityFailed: number;
  readonly parityUnmeasured: number;
  readonly parityTotal: number;
  readonly leadPassed: number;
  readonly leadFailed: number;
  readonly leadUnmeasured: number;
  readonly leadTotal: number;
  readonly declaredGaps: readonly MetricSpec['id'][];
  readonly notYetMeasured: readonly MetricSpec['id'][];
  readonly measuredCount: number;
  readonly totalMetrics: number;
}

/** Versioned, machine-generated competitive benchmark report (ADR 011 §4). */
export interface BenchmarkReport {
  readonly schemaVersion: '1.0.0';
  readonly commit: string;
  readonly generatedAtIso: string;
  readonly host: HostFingerprint;
  readonly results: readonly MetricResult[];
  readonly summary: BenchmarkSummary;
}

/** Arguments accepted by createBenchmarkReport. */
export interface CreateBenchmarkReportOptions {
  readonly commit: string;
  readonly generatedAtIso: string;
  readonly host: HostFingerprint;
  readonly results: readonly MetricResult[];
  readonly registry?: readonly MetricSpec[] | undefined;
}

/** Validate and normalize a HostFingerprint record. */
export function buildHostFingerprint(input: HostFingerprint): HostFingerprint {
  if (input.hostClass !== 'any' && input.hostClass !== 'desktop' && input.hostClass !== 'ci') {
    throw new RangeError(`Invalid hostClass: "${String(input.hostClass)}"`);
  }
  if (input.os.trim().length === 0) {
    throw new RangeError('HostFingerprint.os must be a non-empty string');
  }
  if (input.cpuModel.trim().length === 0) {
    throw new RangeError('HostFingerprint.cpuModel must be a non-empty string');
  }
  if (!Number.isInteger(input.logicalCores) || input.logicalCores <= 0) {
    throw new RangeError(
      `HostFingerprint.logicalCores must be a positive integer, received ${String(input.logicalCores)}`,
    );
  }
  if (!Number.isFinite(input.memoryGb) || input.memoryGb <= 0) {
    throw new RangeError(
      `HostFingerprint.memoryGb must be a positive finite number, received ${String(input.memoryGb)}`,
    );
  }
  if (input.nodeVersion.trim().length === 0) {
    throw new RangeError('HostFingerprint.nodeVersion must be a non-empty string');
  }

  return {
    hostClass: input.hostClass,
    os: input.os.trim(),
    cpuModel: input.cpuModel.trim(),
    logicalCores: input.logicalCores,
    memoryGb: Number(input.memoryGb.toFixed(2)),
    gpuRenderer: input.gpuRenderer === null ? null : input.gpuRenderer.trim(),
    browser: input.browser === null ? null : input.browser.trim(),
    nodeVersion: input.nodeVersion.trim(),
  };
}

/**
 * Compute Parity Score, Lead Score, Declared Gaps, and Not Yet Measured accounting.
 *
 * Invariant (ADR 011 §1 & §5): Any registered metric without a MetricResult is placed
 * in `notYetMeasured` and is NEVER counted as passed.
 */
export function computeBenchmarkSummary(
  registry: readonly MetricSpec[],
  results: readonly MetricResult[],
): BenchmarkSummary {
  const registeredIds = new Set<string>(registry.map((spec) => spec.id));
  const resultById = new Map<MetricSpec['id'], MetricResult>();

  for (const result of results) {
    if (!registeredIds.has(result.id)) {
      throw new RangeError(`MetricResult references unregistered metric id: "${result.id}"`);
    }
    if (resultById.has(result.id)) {
      throw new RangeError(`Duplicate MetricResult for metric id: "${result.id}"`);
    }
    if (!Number.isFinite(result.value)) {
      throw new RangeError(
        `MetricResult.value for "${result.id}" must be finite, received ${String(result.value)}`,
      );
    }
    resultById.set(result.id, result);
  }

  let parityPassed = 0;
  let parityFailed = 0;
  let parityUnmeasured = 0;
  let parityTotal = 0;
  let leadPassed = 0;
  let leadFailed = 0;
  let leadUnmeasured = 0;
  let leadTotal = 0;
  const declaredGaps: MetricSpec['id'][] = [];
  const notYetMeasured: MetricSpec['id'][] = [];

  for (const spec of registry) {
    const result = resultById.get(spec.id);
    if (result === undefined) {
      notYetMeasured.push(spec.id);
    }

    switch (spec.tier) {
      case 'MUST_MATCH':
        parityTotal += 1;
        if (result === undefined) {
          parityUnmeasured += 1;
        } else if (result.pass) {
          parityPassed += 1;
        } else {
          parityFailed += 1;
        }
        break;
      case 'BEAT':
        leadTotal += 1;
        if (result === undefined) {
          leadUnmeasured += 1;
        } else if (result.pass) {
          leadPassed += 1;
        } else {
          leadFailed += 1;
        }
        break;
      case 'DECLARED_GAP':
        declaredGaps.push(spec.id);
        break;
    }
  }

  return {
    parityPassed,
    parityFailed,
    parityUnmeasured,
    parityTotal,
    leadPassed,
    leadFailed,
    leadUnmeasured,
    leadTotal,
    declaredGaps,
    notYetMeasured,
    measuredCount: resultById.size,
    totalMetrics: registry.length,
  };
}

/** Construct a validated, deterministically ordered BenchmarkReport v1.0.0. */
export function createBenchmarkReport(options: CreateBenchmarkReportOptions): BenchmarkReport {
  const registry = options.registry ?? METRIC_REGISTRY;
  const commit = options.commit.trim();
  if (commit.length === 0) {
    throw new RangeError('BenchmarkReport.commit must be a non-empty string');
  }
  const generatedAtIso = options.generatedAtIso.trim();
  if (generatedAtIso.length === 0) {
    throw new RangeError('BenchmarkReport.generatedAtIso must be a non-empty string');
  }

  const host = buildHostFingerprint(options.host);
  const summary = computeBenchmarkSummary(registry, options.results);

  const resultById = new Map<MetricSpec['id'], MetricResult>(
    options.results.map((result) => [result.id, result]),
  );
  const orderedResults: MetricResult[] = [];
  for (const spec of registry) {
    const result = resultById.get(spec.id);
    if (result !== undefined) {
      orderedResults.push(result);
    }
  }

  return {
    schemaVersion: '1.0.0',
    commit,
    generatedAtIso,
    host,
    results: orderedResults,
    summary,
  };
}

/** Serialize a BenchmarkReport as deterministic pretty-printed JSON with trailing newline. */
export function serializeBenchmarkReport(report: BenchmarkReport): string {
  return `${JSON.stringify(report, null, 2)}\n`;
}
