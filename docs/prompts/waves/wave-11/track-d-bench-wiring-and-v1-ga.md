# Wave 11 Phase 11B — Track D (`W11-BENCH-WIRING-AND-V1-GA`, `feat/wave-11-track-d`) — Anti-Gaming Benchmark Wiring (`Q-01/02/04/05`, `E-02`, `X-03/05`, `F-02`) & `v1.0.0` GA Packaging

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or fabricated passes)*
- `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md` *(§1 `P-18 <= 492,000 B`, §5 Phase 11B scope & exact `106/112` Scorecard math)*
- `docs/research/R14-wave-11-scorecard-closure-and-v1-ga.md` *(§1.1–1.5 Group Q ingestion contracts; §2.2 `E-02` selection fix; §3.5 `CorpusReplaySummaryV1` ingestion; §4.1 verified `1.0.0-rc.1 -> 1.0.0` GA file inventory)*
- `docs/analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md` *(§5 Pillar 2B mandatory anti-gaming controls for all 8 metrics; §6.2 Brief `H7` GA checklist)*
- `docs/prompts/waves/wave-11/WAVE-11-MANIFEST.md`
- Merged Phase 11A APIs now live on `main`: `scripts/run-coverage.mjs` (`floors` + `commit`), `scripts/run-mutation-summary.mjs` (`MutationSummaryReportV1`), `packages/app/handson/harness.ts` (`HandsOnSummaryV1`), `packages/kernel/src/bench/cross-os-determinism.ts` (schema `1.1.0` + `selectLatestCrossOsCommitArtifacts`), and `packages/kernel/scripts/replay-corpora.mjs` (`--write-summary` `CorpusReplaySummaryV1`).

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-11-track-d` (branched off post-Phase-11A `main` AFTER Tracks A, B, and C merge, `workspace: "share"`).
- **Slice Class:** `integrator/release` *(sole owner of `run-benchmarks.mjs` wiring, `metric-registry.ts` ratchets, uniform `1.0.0` GA version bump, and release docs)*.
- **Context Budget:** Target `48–60%` context; hard stop at `70%` with clean **`11B-a`** (Benchmark Wiring + Anti-Gaming Tests) / **`11B-b`** (`1.0.0` Version Bump + Release Docs) checkpoint valve (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-d.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/scripts/run-benchmarks.mjs`
  - `packages/kernel/src/bench/metric-registry.ts`
  - `packages/kernel/tests/bench-registry.test.ts`
  - `packages/kernel/tests/bench-w11-ingestion.test.ts` *(new)*
  - `package.json`, `packages/{kernel,interchange,leather,horology,assembly,cam,app}/package.json`, `package-lock.json` *(uniform `1.0.0-rc.1 -> 1.0.0` version bump only; `0` dependency changes!)*
  - `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/RELEASE-CHECKLIST.md` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-d.md`
- **Forbidden Files:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/kernel/src/index.ts`, `packages/app/src/**`, `packages/app/pwa-sw-plugin.ts`, `packages/app/public/manifest.json`, `docs/handson/goldens/**`, `docs/benchmarks/{SCORECARD.md,results/**,cross-os/**,mutation/**,coverage/**,corpora/**}`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/decisions/**`, `.github/**`, `wasm/**`. *(Coordinator updates live Scorecard/results/CURRENT-STATE/NEXT-CHAT strictly in `chore/wave-11-close`!)*

---

## Goal
Based on the architecture, merged Phase 11A modules, Pillar 2B anti-gaming controls, and disjoint allowlist above, wire real, commit-fresh, zero-fabrication ingestion of all **`8`** remaining non-gap metrics (`Q-01`, `Q-02`, `Q-04`, `Q-05`, `E-02`, `X-03`, `X-05`, `F-02`) into `packages/kernel/scripts/run-benchmarks.mjs` with comprehensive anti-gaming unit tests, ratchet `metric-registry.ts` targets without altering `80/25/7`, and complete uniform **`1.0.0` GA** version/documentation packaging with **`<= 492,000 B` `P-18`** (`+0 B` delta over post-11A `main`).

## Technical Specification

1. **Real Anti-Gaming Metric Ingestion in `packages/kernel/scripts/run-benchmarks.mjs` (`R14` §1.2–1.5, §2.2, §3.5 & `A7` §5):**
   - **`Q-01` (`maybeIngestMutationMetric`):** Never run Stryker synchronously inside `npm run bench`. Read fresh local `packages/*/reports/mutation/mutation.json` or newest `docs/benchmarks/mutation/*-summary.json`. Reject unless `runtimeError === 0`, Phase 1 `totalMutants >= 11_000`, `git merge-base --is-ancestor <commit> HEAD`, zero `git diff --name-only <commit>..HEAD -- <mutatedGlobs>` edits (unless explicit non-release `--allow-stale-mutation`), and `allThresholdsPassed === true`. Emit `combinedScore` (recording per-package scores in `notes`); stay honestly unmeasured if no valid fresh snapshot exists.
   - **`Q-02` (`maybeIngestCoverageMetric`):** Support `--skip-coverage` (default `false`). Reuse `coverage/coverage-summary.json` ONLY if `commit === HEAD` and `floors` + `total` + `app.tierATotal` are valid; otherwise run `scripts/run-coverage.mjs` fresh. Emit `total.lines.pct` with `pass: Boolean(report.floors?.passed) && value >= spec.target`; fail `overallExitCode` (`gate: 'verify'`) if `pass === false`.
   - **`Q-04` (`maybeIngestLintMetric`):** Execute `npm run lint` live (never cached!), assert `!existsSync('eslint.baseline.mjs')`, assert `0` errors / `0` warnings (`--max-warnings=0`), scan `packages/*/src/**` confirming zero `eslint-disable` comments targeting `no-fallthrough`, `no-floating-promises`, or `no-misused-promises`, and record exact wall-clock `durationMs` in `notes`.
   - **`Q-05` (`maybeIngestHandsOnMetric`):** On `hostClass === 'ci'` (or no `DISPLAY`/`WAYLAND_DISPLAY`), skip honestly (`BLOCKED`) without writing a `MetricResult`. On `desktop`, ingest `packages/app/handson-artifacts/latest-results.json` (or `docs/handson/reports/latest-handson-summary.json`) ONLY if `schemaVersion === '1.0.0'`, `mode === 'normal'`, `threshold === 0.15`, `maxDiffPixelRatio === 0.005`, `zeroHookGuardPassed === true`, `zeroHookViolations === 0`, `scriptsExecuted === scriptsDiscovered && scriptsDiscovered >= 14`, `totalSteps >= 64`, `passCount === totalSteps`, `failCount === 0`, `newCount === 0`, `0` console/page/WebGL errors, `PROVED_FAIL` proof present, and `git diff --name-only <report.commit>..HEAD -- packages/app/src packages/app/handson` is empty.
   - **`E-02` (`maybeIngestCrossOsDeterminism`):** Replace alphabetical file loading (`L1065–1078`) with `selectLatestCrossOsCommitArtifacts` / commit-stamped `docs/benchmarks/cross-os/e02-summary-<commit>.json` and pass `{ requireSameCommit: true, requireSvgDxf: true }` to `compareCrossOsDeterminismReports()`. Stay honestly unmeasured unless all 3 platforms (`linux`, `darwin`, `win32`) match at the same commit.
   - **`X-03`, `X-05`, `F-02` (`maybeIngestCachedCorpora`):** When `.corpus-cache/<id>/` is present locally (unless `--skip-corpora`), run live replay (or same-commit cached summary with `--use-cached-corpora-summary`). When uncached, ingest `docs/benchmarks/corpora/<id>-summary.json` ONLY if `pinnedRef` matches `corpus-manifest.ts`, `manifestChecksumsPinned === true`, `licenseAccepted === true`, `leakedHandles === 0`, and `git diff --name-only <summary.commit>..HEAD -- packages/kernel/src/adapter/ packages/kernel/src/sketch/ packages/kernel/src/bench/` is clean; enforce exact count gates (`X-03` `totalCount === expectedModelCount`, `X-05` `totalCount === 1000 && crashes === 0`, `F-02` `totalCount === 1725 && replayedCount === passedCount`). Otherwise stay honestly unmeasured (`0` network calls).

2. **Registry Ratchets & Anti-Gaming Test Suite (`metric-registry.ts`, `bench-registry.test.ts`, `bench-w11-ingestion.test.ts`):**
   - Ratchet `Q-01.target: 0 -> 58`, `Q-02.target: 0 -> 87`, and update `Q-04.targetSummary` to `'0 errors, 0 warnings, 0 baseline overrides; < 15 s runtime'` while keeping `80 MUST_MATCH | 25 BEAT | 7 DECLARED_GAP` and `74 verify | 26 bench | 12 report_only` invariant in `bench-registry.test.ts`.
   - Export pure ingestion/validation helpers from `run-benchmarks.mjs` (or test via temp fixtures) in `packages/kernel/tests/bench-w11-ingestion.test.ts`, proving every Pillar 2B anti-gaming rejection (`Q-01` stale/runtimeError, `Q-02` stale/0-total, `Q-04` recreated `eslint.baseline.mjs` or `eslint-disable`, `Q-05` CI headless `BLOCKED`/partial script/weakened threshold, `E-02` mixed-commit/alphabetical overwrite, `X-03/05/F-02` unpinned/subset/uncached `0`-network skip).

3. **`v1.0.0` GA Version Bump & Release Documentation (`R14` §4.1):**
   - Uniformly bump `"version": "1.0.0-rc.1" -> "1.0.0"` across root `package.json` and all `7` `packages/*/package.json`, then regenerate `package-lock.json` via `npm install --package-lock-only` (`0` dependency additions or upgrades).
   - Prepend `## [1.0.0]` section to `CHANGELOG.md` (preserving honest license notice `line 50`), update `README.md` (`v1.0.0`, `npm run start`, `106/112` target summary, remove `S-06` from `7` Declared Gaps), update `docs/USER-GUIDE.md` (`v1.0.0` + concise `OR-05` Configurations & 31-size batch-export subsection), and author `docs/RELEASE-CHECKLIST.md` (`R14` §4.1 + `A7` §6.2 Brief `H7` final veto checklist + owner license-choice check before `git tag -a v1.0.0`).

## Non-Goals
- Do not fabricate live `E-02`, `Q-01`, `X-03`, `X-05`, or `F-02` benchmark artifacts in this PR, do not edit `CURRENT-STATE.md` / `SCORECARD.md` / `NEXT-CHAT.md`, and do not tag `v1.0.0` (Coordinator executes live runs & tags in `chore/wave-11-close`).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-d.md`. PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H7` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` & `npm run test:coverage` pass (`0` errors/skipped, `bench-registry.test.ts` `80/25/7` & `74/26/12` green, `bench-w11-ingestion.test.ts` green); root + all `7` workspaces + `package-lock.json` report exact version `1.0.0` (`0` dep changes); `check-bundle-size.mjs` confirms **`<= 492,000 B`** (`>= 8,000 B` reserve, `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js = 2,353 B`); certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track D's allowlist (`0` edits to `check-bundle-size.mjs`, `packages/app/src/**`, `docs/handson/goldens/**`, `SCORECARD.md`, `CURRENT-STATE.md`, or `NEXT-CHAT.md`).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `bench-w11-ingestion.test.ts` proves every stale, partial, unpinned, mixed-commit, `eslint-disable`, or headless-CI fixture is rejected or honestly skipped (`0` fabricated PASS results, `0` network calls).
