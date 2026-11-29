# Wave 11 Phase 11A — Track A (`W11-GROUP-Q-AND-LINT`, `feat/wave-11-track-a`) — Zero-Baseline `Q-04` ESLint, Real `Q-02` Coverage Floors, 9-Shard `Q-01` StrykerJS Matrix & `Q-05` JSON Summary

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or caps)*
- `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md` *(§1 `P-18 <= 492,000 B`, §2 locked `Q-01/02/04/05` design)*
- `docs/research/R14-wave-11-scorecard-closure-and-v1-ga.md` *(§1.2 `MutationSummaryReportV1` & Phase 2A pure-TS globs; §1.3 post-Wave-10 coverage floors; §1.4 exact `eslint.baseline.mjs` line audit; §1.5 `HandsOnSummaryV1` schema)*
- `docs/analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md` *(§2.2 `m3-construct-drafts.ts` budget; §3.2 9-shard StrykerJS matrix; §3.3 `ci.yml:49` `15 min` timeout & `< 15 s` lint; §5 Pillar 2B anti-gaming; §6.1 Brief `H7-T1..T3`)*
- `docs/prompts/waves/wave-11/WAVE-11-MANIFEST.md` *(Phase 11A Disjoint File Ownership `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-11-track-a` (branched off clean post-plan `main`, `workspace: "share"`).
- **Slice Class:** `quality/ci` *(zero new npm dependencies, zero `run-benchmarks.mjs` edits — Track D owns bench wiring in Phase 11B)*.
- **Context Budget:** Target `45–58%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-a.md`).
- **Owned Allowlist (only edit/create/delete these paths):**
  - `packages/app/src/ui/m3-construct-drafts.ts`
  - `packages/kernel/tests/box-kernel.test.ts` *(line `192` `let` -> `const` only)*
  - `scripts/wave-worktrees.mjs` *(line `65` control-char helper only)*
  - `eslint.baseline.mjs` *(delete)* & `eslint.config.mjs`
  - `package.json` *(`lint` & mutation scripts only; keep `"version": "1.0.0-rc.1"` for Track D!)*
  - `packages/{interchange,leather,horology,assembly,cam}/package.json` *(`"test:mutation": "stryker run"` only; keep `"version": "1.0.0-rc.1"`!)*
  - `scripts/run-lint.mjs` *(new, only if serial 3-group desktop lint exceeds `15 s`)*
  - `scripts/run-coverage.mjs` & `scripts/run-mutation-summary.mjs` *(new)*
  - `packages/kernel/vitest.stryker.config.ts`
  - `packages/{interchange,leather,horology,assembly,cam}/{stryker.config.json,vitest.stryker.config.ts}` *(new, 10 files)*
  - `packages/{interchange,leather,horology,assembly,cam}/tsconfig.test.json`
  - `.github/workflows/ci.yml` *(line `49` `coverage` job `timeout-minutes: 10 -> 15` only)*
  - `.github/workflows/mutation.yml`
  - `packages/app/handson/harness.ts` *(keep `PIXEL_THRESHOLD = 0.15` & `MAX_DIFF_PIXEL_RATIO = 0.005` immutable!)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(new)* & `packages/app/tests/m3-construct-drafts.test.ts` *(optional coverage assert)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-a.md`
- **Forbidden Files:** `packages/kernel/src/**`, `packages/kernel/scripts/**`, `packages/kernel/tests/bench-*.test.ts`, `packages/app/perf/**`, `.github/workflows/cross-os-determinism.yml`, `scripts/check-bundle-size.mjs`, `package-lock.json`, `docs/handson/goldens/**`, `docs/benchmarks/**`, `docs/handoffs/CURRENT-STATE.md`, `docs/{architecture,decisions,roadmap,prompts}/**`, `wasm/**`.

---

## Goal
Based on the architecture, research specs, analysis gates, and disjoint allowlist above, close the tooling foundations for all four Group Q metrics (`Q-04` zero-baseline ESLint, `Q-02` enforced post-Wave-10 coverage floors, `Q-01` 9-shard Phase 1 + Phase 2A StrykerJS matrix, and `Q-05` structured `HandsOnSummaryV1` JSON) while holding **`index <= 178,000 B`**, combined **`P-18 <= 492,000 B`** (`<= +12 B` target across `3` `.js` assets, `>= 8,000 B` reserve), `100%` Tier-A coverage on `m3-construct-drafts.ts`, and `0` impact on PR `npm run verify` speed.

## Technical Specification

1. **`Q-04` ESLint Zero-Baseline Cleanup (`R14` §1.4, `A7` §2.2/§3.3):**
   - Leave `packages/kernel/src/document/document-session.ts` completely untouched (`0` violations remain on `c65e51f`).
   - In `packages/app/src/ui/m3-construct-drafts.ts` (`L707–764` `case 'datumPlane'`, `L766–806` `case 'datumAxis'`), extract pure file-private helpers `datumPlaneFeatureToDraft` and `datumAxisFeatureToDraft` so syntax-only `no-fallthrough` passes with zero unreachable lines (`100%` Tier-A line coverage preserved and `<= +12 B` `P-18` delta).
   - Change `let compoundId` -> `const compoundId` in `packages/kernel/tests/box-kernel.test.ts:192`; replace `\x00-\x1f\x7f` in `scripts/wave-worktrees.mjs:65` with a pure `hasAsciiControlChar(value)` char-code loop (zero `eslint-disable` comments).
   - Delete `eslint.baseline.mjs`, remove its 3 references in `eslint.config.mjs` (`L4, L159, L180`), and remove it from `package.json:14` `lint`. Benchmark desktop `npm run lint` wall-clock; if serial 3-group execution exceeds `15 s`, dispatch the exact same 3 disjoint `--max-warnings=0` ESLint groups in parallel via zero-dep `scripts/run-lint.mjs` (preserving all 12 `typeAwareBlock` rules).

2. **`Q-02` Real V8 Coverage Floors & CI Headroom (`R14` §1.3, `A7` §3.3/§5):**
   - In `scripts/run-coverage.mjs`, enforce locked post-Wave-10 ratchet floors (`COVERAGE_FLOORS`: combined headless `>= 87.0%` lines, `>= 76.0%` branches, `>= 95.0%` funcs; per-package lines `kernel >= 84%`, `interchange >= 90%`, `leather >= 89%`, `horology >= 89%`, `assembly >= 91%`, `cam >= 91%`; `@sjcad/app` Tier-A `>= 93.0%` lines, `>= 86.0%` branches, `>= 88.0%` funcs).
   - Embed `commit` (`git rev-parse --short HEAD`), `generatedAtIso`, and `floors: { passed, violations }` into `coverage/coverage-summary.json`, append `## Q-02 Floor Enforcement` to `coverage/coverage-summary.md`, and fail non-zero (`exit 1`) on any floor breach OR any `lines.total === 0` (`0/0` illusion guard across all `6` headless packages and `8` non-type-only Tier-A modules).
   - Bump `.github/workflows/ci.yml:49` `coverage` job `timeout-minutes: 10 -> 15` (`8m35s` observed in Wave 10).

3. **`Q-01` Phase 2A StrykerJS Configs & Hamilton's 9-Shard Parallel Matrix (`A7` §3.2, `R14` §1.2):**
   - Update `packages/kernel/vitest.stryker.config.ts` `exclude` to add `'tests/w11-group-q-tools.test.ts'`, `'tests/bench-fusion-translator.test.ts'`, and `'tests/bench-w11-ingestion.test.ts'` (keeping all repo-root/worker tests safe inside `.stryker-tmp/sandbox-*`).
   - Create `stryker.config.json` + pure-TS-only `vitest.stryker.config.ts` in `@sjcad/{interchange,leather,horology,assembly,cam}` covering all `61` pure-TS domain modules (`R14` §1.2B / `A7` §3.2) while excluding all `25+` WASM/BRep-coupled modules & OCCT tests; add `"vitest.stryker.config.ts"` to each package's `tsconfig.test.json` (matching `packages/kernel/tsconfig.test.json:6` so `npm run typecheck` checks all 5 configs); add `"test:mutation": "stryker run"` to those 5 `package.json` files (keep `thresholds.break: 0` until live Stage Close measurement; `@sjcad/kernel` keeps `>= 58`).
   - Refactor `.github/workflows/mutation.yml` into **9 parallel `ubuntu-latest` shards** (`kernel-solver-topo`, `kernel-document`, `interchange-2d`, `interchange-3d`, `leather-patterns`, `leather-unroll-nest`, `horology-pure`, `assembly-pure`, `cam-pure`; `timeout-minutes: 90`, `fail-fast: false`, `schedule: cron: '0 6 * * 0'` + `workflow_dispatch` + `v*` tags). Multi-shard matrix jobs pass `--thresholds.break 0` (or shard override) so half-shards emit `mutation.json` without false-failing on package-level break thresholds while still validating valid JSON + `runtimeError === 0`; the `summarize` job (`scripts/run-mutation-summary.mjs`) merges multi-shard JSONs per package (`kernel-solver-topo` + `kernel-document`, `interchange-2d` + `3d`, `leather-patterns` + `unroll-nest`), emits `MutationSummaryReportV1` (`R14` §1.2C), and enforces hard **package-level** `thresholds.break` (`>= 58%` combined `@sjcad/kernel` + locked Phase 2A floors). Never add StrykerJS to PR `npm run verify` or `ci.yml`.

4. **`Q-05` Structured Layer 2 JSON Summary (`R14` §1.5, `A7` §5):**
   - Extend `packages/app/handson/harness.ts` additively (`--json-out=<path>`, `HandsOnSummaryV1` schema `1.0.0` in `latest-results.json` and `latest-prove-failure.json`) reporting `commit`, `hostClass`, `status`, `mode`, `threshold` (`0.15`), `maxDiffPixelRatio` (`0.005`), `scriptsDiscovered`, `scriptsExecuted`, `zeroHookGuardPassed`, `zeroHookViolations`, step/error counts, and `maxObservedDiffRatio`. Preserve exact `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, and honest `BLOCKED` exit `0` on headless `ci`.
   - Add `packages/kernel/tests/w11-group-q-tools.test.ts` testing coverage floor & `0/0` rejection, `run-mutation-summary.mjs` aggregation/runtimeError rejection, `wave-worktrees.mjs` control-char validation, and `HandsOnSummaryV1` schema invariants.

## Non-Goals
- Do not edit `run-benchmarks.mjs`, `metric-registry.ts`, `document-session.ts`, `scripts/check-bundle-size.mjs`, version fields (`1.0.0-rc.1`), or any Layer 2 golden PNGs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-a.md`. PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H7` `H7-T1..T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `eslint.baseline.mjs` is deleted, `npm run verify` & `npm run test:coverage` pass (`0` warnings, `0` skipped, `m3-construct-drafts.ts` `100%` Tier-A coverage), `check-bundle-size.mjs` reports `3` `.js` assets with `index <= 178,000 B` and total **`<= 492,000 B`** (`4,620,162 B` WASM, `dist/sw.js < 5,000 B`), and `mutation.yml` defines all `9` parallel shards + `summarize` job; certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track A's allowlist (`A ∩ B = A ∩ C = ∅`), `document-session.ts` & `check-bundle-size.mjs` have `0` diffs, `harness.ts` keeps `0.15` / `0.005` immutable, and zero `eslint-disable` comments targeting `no-fallthrough`/`no-floating-promises`/`no-misused-promises` exist in `packages/*/src/**`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Unit tests in `w11-group-q-tools.test.ts` prove `run-coverage.mjs` exits non-zero on a `0/0` empty package or floor violation, `run-mutation-summary.mjs` rejects `runtimeError > 0`, and `harness.ts` emits honest `BLOCKED` exit `0` when no desktop display is present.
