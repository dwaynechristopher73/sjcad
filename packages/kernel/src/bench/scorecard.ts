import {
  METRIC_REGISTRY,
  type MetricSpec,
  type MetricTier,
} from './metric-registry.js';
import type { BenchmarkReport, MetricResult } from './report-schema.js';

function escapeMarkdownCell(text: string): string {
  return text.replaceAll('|', '\\|').replaceAll('\n', ' ');
}

function formatTierLabel(tier: MetricTier): string {
  switch (tier) {
    case 'MUST_MATCH':
      return '`MUST-MATCH`';
    case 'BEAT':
      return '`BEAT`';
    case 'DECLARED_GAP':
      return '`DECLARED-GAP`';
  }
}

function formatMeasuredValue(result: MetricResult, spec: MetricSpec | undefined): string {
  const unit = result.unit ?? spec?.unit ?? '';
  const rounded = Number.isInteger(result.value)
    ? String(result.value)
    : Number(result.value.toPrecision(6)).toString();
  const base = unit.length > 0 ? `${rounded} ${unit}` : rounded;

  const annotations: string[] = [];
  if (result.samples !== undefined && result.samples.length > 0) {
    annotations.push(`median of ${result.samples.length}`);
  }
  if (result.testCount !== undefined && result.passedTestCount !== undefined) {
    annotations.push(`${result.passedTestCount}/${result.testCount} tests`);
  }
  if (result.notes !== undefined && result.notes.trim().length > 0) {
    annotations.push(result.notes.trim());
  }

  return annotations.length > 0 ? `${base} (${annotations.join('; ')})` : base;
}

function extractReportDate(generatedAtIso: string): string {
  const isoDateMatch = /^(\d{4}-\d{2}-\d{2})/.exec(generatedAtIso);
  return isoDateMatch?.[1] ?? generatedAtIso;
}

/**
 * Render `docs/benchmarks/SCORECARD.md` strictly from a recorded `BenchmarkReport`.
 * Unmeasured metrics are explicitly marked `not yet measured` and never counted as passed.
 */
export function renderScorecardMarkdown(
  report: BenchmarkReport,
  registry: readonly MetricSpec[] = METRIC_REGISTRY,
): string {
  const specById = new Map<string, MetricSpec>(registry.map((spec) => [spec.id, spec]));
  const dateLabel = extractReportDate(report.generatedAtIso);
  const { summary, host } = report;

  const lines: string[] = [];

  lines.push(`# SJ Cad Scorecard — ${report.commit} — ${host.hostClass} — ${dateLabel}`);
  lines.push('');
  lines.push(
    `> **Auto-generated** from recorded benchmark report (\`schemaVersion: ${report.schemaVersion}\`). Zero hand-written numbers; every unmeasured metric is explicitly listed as \`not yet measured\`.`,
  );
  lines.push('');

  // Headline Scores
  lines.push('## Headline Scores');
  lines.push('');
  lines.push('| Score | Passed | Failed | Unmeasured | Total |');
  lines.push('| :--- | :---: | :---: | :---: | :---: |');
  lines.push(
    `| **Parity Score (\`MUST-MATCH\`)** | **${summary.parityPassed}** | ${summary.parityFailed} | ${summary.parityUnmeasured} | **${summary.parityTotal}** |`,
  );
  lines.push(
    `| **Lead Score (\`BEAT\`)** | **${summary.leadPassed}** | ${summary.leadFailed} | ${summary.leadUnmeasured} | **${summary.leadTotal}** |`,
  );
  lines.push(
    `| **Declared Gaps (\`DECLARED-GAP\`)** | — | — | ${summary.declaredGaps.length} | **${summary.declaredGaps.length}** |`,
  );
  lines.push('');
  lines.push(
    `- **Measured Coverage:** ${summary.measuredCount} / ${summary.totalMetrics} metrics measured (${summary.notYetMeasured.length} \`not yet measured\`).`,
  );
  lines.push('');

  // Host Fingerprint
  lines.push('## Host Fingerprint');
  lines.push('');
  lines.push('| Field | Value |');
  lines.push('| :--- | :--- |');
  lines.push(`| Host Class | \`${escapeMarkdownCell(host.hostClass)}\` |`);
  lines.push(`| OS | ${escapeMarkdownCell(host.os)} |`);
  lines.push(`| CPU | ${escapeMarkdownCell(host.cpuModel)} |`);
  lines.push(`| Logical Cores | ${host.logicalCores} |`);
  lines.push(`| Memory (GB) | ${host.memoryGb} |`);
  lines.push(
    `| GPU Renderer | ${host.gpuRenderer === null ? 'N/A (Node headless)' : escapeMarkdownCell(host.gpuRenderer)} |`,
  );
  lines.push(
    `| Browser | ${host.browser === null ? 'N/A (Node headless)' : escapeMarkdownCell(host.browser)} |`,
  );
  lines.push(`| Node Version | \`${escapeMarkdownCell(host.nodeVersion)}\` |`);
  lines.push(`| Commit | \`${escapeMarkdownCell(report.commit)}\` |`);
  lines.push(`| Generated At (UTC) | \`${escapeMarkdownCell(report.generatedAtIso)}\` |`);
  lines.push('');

  // Measured Metrics (real values only)
  lines.push(`## Measured Metrics (${report.results.length})`);
  lines.push('');
  if (report.results.length === 0) {
    lines.push('_No metrics were measured in this run._');
    lines.push('');
  } else {
    lines.push('| ID | Metric | Tier | Gate | Target | Measured | Status | Milestone |');
    lines.push('| :--- | :--- | :---: | :---: | :--- | :--- | :---: | :--- |');
    for (const result of report.results) {
      const spec = specById.get(result.id);
      const title = spec ? escapeMarkdownCell(spec.title) : result.id;
      const tier = spec ? formatTierLabel(spec.tier) : '`UNKNOWN`';
      const gate = spec ? `\`${spec.gate}\`` : '`unknown`';
      const targetSummary = spec ? escapeMarkdownCell(spec.targetSummary) : '—';
      const measured = escapeMarkdownCell(formatMeasuredValue(result, spec));
      const status = result.pass ? '**PASS**' : '**FAIL**';
      const milestone = spec ? escapeMarkdownCell(spec.milestone) : '—';
      lines.push(
        `| \`${result.id}\` | ${title} | ${tier} | ${gate} | ${targetSummary} | ${measured} | ${status} | ${milestone} |`,
      );
    }
    lines.push('');
  }

  // Declared Gaps
  lines.push(`## Declared Gaps (${summary.declaredGaps.length})`);
  lines.push('');
  if (summary.declaredGaps.length === 0) {
    lines.push('_None._');
    lines.push('');
  } else {
    lines.push('| ID | Metric | Gap Reason | Owner Milestone |');
    lines.push('| :--- | :--- | :--- | :--- |');
    for (const id of summary.declaredGaps) {
      const spec = specById.get(id);
      const title = spec ? escapeMarkdownCell(spec.title) : id;
      const reason = spec?.gapReason ? escapeMarkdownCell(spec.gapReason) : 'Declared gap';
      const milestone = spec ? escapeMarkdownCell(spec.milestone) : '—';
      lines.push(`| \`${id}\` | ${title} | ${reason} | ${milestone} |`);
    }
    lines.push('');
  }

  // Not Yet Measured
  lines.push(`## Not Yet Measured (${summary.notYetMeasured.length})`);
  lines.push('');
  if (summary.notYetMeasured.length === 0) {
    lines.push('_All registered metrics have been measured._');
    lines.push('');
  } else {
    lines.push('| ID | Metric | Tier | Gate | Status | Owner Milestone |');
    lines.push('| :--- | :--- | :---: | :---: | :---: | :--- |');
    for (const id of summary.notYetMeasured) {
      const spec = specById.get(id);
      const title = spec ? escapeMarkdownCell(spec.title) : id;
      const tier = spec ? formatTierLabel(spec.tier) : '`UNKNOWN`';
      const gate = spec ? `\`${spec.gate}\`` : '`unknown`';
      const milestone = spec ? escapeMarkdownCell(spec.milestone) : '—';
      lines.push(
        `| \`${id}\` | ${title} | ${tier} | ${gate} | not yet measured | ${milestone} |`,
      );
    }
    lines.push('');
  }

  return `${lines.join('\n')}`;
}
