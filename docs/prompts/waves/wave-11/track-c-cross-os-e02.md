# Wave 11 Phase 11A — Track C (`W11-CROSS-OS-E02`, `feat/wave-11-track-c`) — `E-02` Schema `1.1.0` 3-Gap Fix, Standalone 3-OS Chromium/Node Emitter & Isolated GitHub Actions Matrix (`24 -> 25/25` Lead)

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical IEEE-754 `mm`, deterministic `K-08` shop outputs)*
- `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md` *(§1 `+0 B` `P-18` lock, §3 locked `E-02` schema `1.1.0` & 3-OS CI design)*
- `docs/research/R14-wave-11-scorecard-closure-and-v1-ga.md` *(§2.1–2.4 exact `CrossOsDeterminismArtifact` `1.1.0`, `CrossOsDeterminismSummaryV1`, `emit-e02-determinism.ts`, and `verify-e02-summary.mjs` specs)*
- `docs/analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md` *(§3.1 3-OS runner billing, Playwright Chromium `actions/cache@v4`, isolated triggers; §5 `E-02` anti-gaming controls; §6.1 Brief `H7-T4..T5`)*
- `docs/prompts/waves/wave-11/WAVE-11-MANIFEST.md` *(Phase 11A Disjoint File Ownership `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-11-track-c` (branched off clean post-plan `main`, `workspace: "share"`).
- **Slice Class:** `cross-os/ci` *(strictly bench/perf/CI — **`+0 B`** runtime impact in `packages/app/dist/`, zero PR `ci.yml` edits!)*.
- **Context Budget:** Target `40–52%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-c.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/bench/cross-os-determinism.ts`
  - `packages/kernel/scripts/verify-e02-summary.mjs` *(new)*
  - `packages/kernel/tests/bench-browser-ingest.test.ts`
  - `packages/app/perf/emit-e02-determinism.ts` *(new)*
  - `packages/app/perf/run-browser-perf.ts`
  - `.github/workflows/cross-os-determinism.yml` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-c.md`
- **Forbidden Files:** `packages/kernel/src/index.ts`, `packages/kernel/src/bench/{metric-registry,corpus-manifest}.ts`, `packages/kernel/scripts/{run-benchmarks,fetch-corpora,replay-corpora}.mjs`, `packages/app/src/**`, `packages/app/handson/**`, `.github/workflows/{ci,mutation,build-occt-wasm}.yml`, `scripts/**`, `package.json`, `docs/{architecture,decisions,benchmarks,roadmap,prompts,handson}/**`, `docs/handoffs/CURRENT-STATE.md`.

---

## Goal
Based on the architecture, research specs, runner-cost analysis, and disjoint allowlist above, close all three comparator/scope gaps in `E-02` (`cross-os-determinism.ts` schema `1.1.0`), ship the fast standalone Chromium Worker + headless Node `emit-e02-determinism.ts` emitter & `verify-e02-summary.mjs` verifier, and add the isolated 3-OS GitHub Actions workflow `.github/workflows/cross-os-determinism.yml` so Stage Close can certify **`E-02 = 100% PASS` (`25/25` Lead Score)** with **`+0 B` `P-18`** and **`0` extra PR CI minutes**.

## Technical Specification

1. **Backward-Compatible `E-02` Schema `1.1.0` & 3-Gap Comparator Fix (`packages/kernel/src/bench/cross-os-determinism.ts`, `R14` §2.2, `A7` §5):**
   - Extend `CrossOsDeterminismArtifact` backward-compatibly (`schemaVersion: '1.0.0' | '1.1.0'`) adding optional `generatedAtIso`, `stepAp214Bytes`, `stepAp242Bytes`, `svgSha256`, `svgBytes`, `dxfSha256`, `dxfBytes`, and export `CrossOsDeterminismSummaryV1` (note: `cross-os-determinism.ts` is already re-exported in `packages/kernel/src/index.ts:415–421` and never imported by `packages/app/src/**` — keep zero top-level side effects and do not touch `packages/kernel/src/index.ts`).
   - Harden `compareCrossOsDeterminismReports(artifacts, options?)` (`{ requireSameCommit?: boolean; requireSvgDxf?: boolean }`, defaulting to backward-compatible `1.0.0` behavior so existing tests stay green, while CI verifier & `run-benchmarks.mjs` pass `{ requireSameCommit: true, requireSvgDxf: true }`):
     1. Enforce identical `commit` across `linux`, `darwin`, and `win32` when `requireSameCommit: true` (preventing mixed-commit passes).
     2. Enforce distinct OS kernel labels (`Linux` / `Darwin` / `Windows_NT`), valid 64-hex SHA-256 digests, `chromiumRunsIdentical === true`, and `matchesNodeKernel === true`.
     3. When `requireSvgDxf: true` or any artifact carries `svgSha256`/`dxfSha256`/`*Bytes`, require all 3 platforms to provide matching 64-hex digests and identical positive integer byte lengths for `STEP AP214`, `STEP AP242`, `SVG`, and `DXF`.
   - Add a pure helper `selectLatestCrossOsCommitArtifacts(artifacts)` grouping strictly by `commit` and choosing the newest complete 3-OS commit by `generatedAtIso` (falling back to current/newest commit if incomplete) — permanently fixing the alphabetical-SHA overwrite bug (`R14` §2.1).

2. **Fast Standalone 3-OS Chromium + Node Emitter & Verifier (`emit-e02-determinism.ts`, `run-browser-perf.ts`, `verify-e02-summary.mjs`, `R14` §2.3):**
   - Create `packages/app/perf/emit-e02-determinism.ts` spawning `vite preview` via `process.execPath` (cross-platform Linux/macOS/Windows safe without shell quoting), running headless Playwright Chromium (SwiftShader WebGL — zero GPU needed) for **`3` independent runs** per format (`STEP AP214`, `STEP AP242`, `SVG` 1:1 `mm`, `DXF` `AC1015`), reading raw download bytes as `Buffer` (no UTF-8 newline rewriting!) to compute `sha256` + `byteLength`.
   - Cross-check all 4 buffers byte-for-byte against headless Node `@sjcad/kernel` + `@sjcad/interchange` (`matchesNodeKernel`, `P-13 = 0`), emit schema `1.1.0` JSON to `--out=<path>`, and exit non-zero if `chromiumRunsIdentical` or `matchesNodeKernel` is false.
   - Update `packages/app/perf/run-browser-perf.ts` to emit schema `1.1.0` fields (or delegate `--only-e02` cleanly to the shared emitter logic) without changing `P-01..P-17` behavior.
   - Create `packages/kernel/scripts/verify-e02-summary.mjs` (`--in-dir=<dir> --out=<path>`) calling `compareCrossOsDeterminismReports(artifacts, { requireSameCommit: true, requireSvgDxf: true })`, exiting `1` on any mismatch or missing OS, and writing `CrossOsDeterminismSummaryV1` + a clean Markdown SHA-256 comparison table.

3. **Isolated 3-OS GitHub Actions Workflow (`.github/workflows/cross-os-determinism.yml`, `R14` §2.4, `A7` §3.1):**
   - **Triggers (zero PR `ci.yml` impact):** `workflow_dispatch`, `push` to `main` (path-filtered to `packages/kernel/src/**`, `packages/interchange/src/**`, `packages/app/src/**`, `packages/app/perf/emit-e02-determinism.ts`, `package-lock.json`, `.github/workflows/cross-os-determinism.yml`), `push` tags `v*`, and optional PR label `run-e02`.
   - **Job `emit`:** `matrix.os: [ubuntu-latest, macos-latest, windows-latest]`, `fail-fast: false`, `timeout-minutes: 15`, `git config --global core.autocrlf false` before checkout on Windows, `actions/setup-node@v4` (`22`, `cache: npm`), `actions/cache@v4` for per-OS Playwright Chromium (`~/.cache/ms-playwright`, `~/Library/Caches/ms-playwright`, `%LOCALAPPDATA%\ms-playwright` keyed on `${{ runner.os }}-playwright-chromium-${{ hashFiles('package-lock.json') }}`), `npm ci`, `npm run build`, `emit-e02-determinism.ts`, and artifact upload.
   - **Job `verify-3os-parity` (`needs: emit`, `ubuntu-latest`, `timeout-minutes: 5`):** downloads all 3 artifacts, runs `verify-e02-summary.mjs`, posts comparison table to `$GITHUB_STEP_SUMMARY`, and uploads `e02-summary-<shortSha>.json`.
   - Expand `packages/kernel/tests/bench-browser-ingest.test.ts` with offline unit tests for schema `1.0.0` backward compat, schema `1.1.0` `AP214/AP242/SVG/DXF` + byte-length parity, mixed-commit rejection, alphabetical-SHA overwrite prevention, and duplicate/mocked OS kernel rejection.

## Non-Goals
- Do not touch `.github/workflows/ci.yml`, `packages/app/src/**`, `packages/kernel/scripts/run-benchmarks.mjs`, or commit fabricated `darwin`/`win32` JSON into `docs/benchmarks/cross-os/`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
node packages/app/perf/emit-e02-determinism.ts --out=/tmp/e02-linux-check.json
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-c.md`. PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H7` `H7-T4..T5` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/skipped), local Linux `emit-e02-determinism.ts` exits `0` emitting valid schema `1.1.0` JSON (`chromiumRunsIdentical === true`, `matchesNodeKernel === true`, all 4 formats `AP214/AP242/SVG/DXF` hashed with exact byte counts, `P-13 = 0`), and `check-bundle-size.mjs` confirms **`+0 B`** delta (`490,952 B`, `3` `.js` assets); certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track C's allowlist (`A ∩ C = B ∩ C = ∅`), `.github/workflows/ci.yml` has `0` diffs, `cross-os-determinism.yml` caches Playwright Chromium per OS and never runs on unlabeled PRs, and zero fake `darwin`/`win32` artifacts are committed.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Unit tests in `bench-browser-ingest.test.ts` prove `compareCrossOsDeterminismReports` rejects (a) `linux` + `darwin` + `win32` artifacts with mismatched `commit` SHAs, (b) `SVG`/`DXF` digest or byte-length divergence across OSes, and (c) alphabetical-SHA overwrite where older `e3f1e0b` would otherwise shadow newer `36110ef`.
