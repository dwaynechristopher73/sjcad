# Wave 1 — Track C (`INFRA-BENCH-2`): External Corpus Fetchers, Profile-Scaled PDQ Checker & Torture Suites

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: precision profiles, zero-leak WASM discipline, no weakened tolerances)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (§2, §5, §6, §8: metrics `S-07`, `F-02`, `F-03`, `F-04`, `F-05`, `X-03`, `X-05`, `X-13`, `P-13`; strict license hygiene and zero-fabrication rules)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`
- `docs/architecture/OWNER-INPUTS.md` (§6: third-party specimens & license constraints — never commit third-party corpora to Git)
- `packages/kernel/src/bench/metric-registry.ts`, `packages/kernel/src/bench/report-schema.ts`, `packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/tests/bench-group-f.test.ts`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-1-track-c` (inside isolated worktree `../sjcad-wave-1-track-c` or Swarm `workspace: "share"`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/bench/pdq-checker.ts`
  - `packages/kernel/src/bench/corpus-manifest.ts`
  - `packages/kernel/scripts/fetch-corpora.mjs`
  - `packages/kernel/tests/bench-group-f-x-torture.test.ts`
  - `packages/kernel/tests/bench-pdq.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-c.md`
- **Forbidden Shared Files (do not modify — Coordinator-only or owned by other Wave 1 tracks):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts`, `packages/kernel/src/bench/metric-registry.ts`, `packages/kernel/src/port/**`, `packages/kernel/src/adapter/**`, `packages/kernel/src/document/**`, `packages/kernel/src/sketch/**`
  - `packages/interchange/**`, `packages/leather/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`, root `package.json`, `package-lock.json`, `scripts/**`

---

## Goal
Based on the architecture and ownership boundaries above, build SJ Cad's `INFRA-BENCH-2` robustness and conformance infrastructure: an out-of-git pinned-ID external corpus downloader with strict license hygiene, a headless profile-scaled Product Data Quality (`PDQ`) checker (`X-13`), and deterministic offline-capable + corpus-backed torture suites covering `S-07`, `F-02`, `F-03`, `F-04`, `F-05`, `X-03`, `X-05`, and `P-13`.

## Technical Specification

1. **Out-of-Git Pinned-ID Corpus Manifest & Fetcher (`corpus-manifest.ts`, `fetch-corpora.mjs`):**
   - Define typed pinned manifests in `packages/kernel/src/bench/corpus-manifest.ts` for:
     - **Fusion 360 Gallery** test-split sample (`F-02`, license check required, never committed to Git)
     - **NIST MBE PMI CTC / FTC / STC** conformance STEP models (`X-03`, US-gov public domain verification recorded in manifest)
     - **ABC Dataset** pinned STEP sample (`X-05`, MIT/dataset-terms check recorded in manifest)
   - Implement `packages/kernel/scripts/fetch-corpora.mjs` (zero-dependency Node ESM):
     - Downloads strictly into an untracked cache directory (e.g., `.cache/sjcad-corpora/`, outside Git), verifies expected SHA-256 checksums and declared license gate before extracting, supports `--dry-run`, `--corpus <id>`, and `--verify-only`, and exits non-zero if a license gate fails or checksum mismatches.
     - Never commits any third-party STEP/OBJ/JSON dataset file into the repository.

2. **Profile-Scaled Product Data Quality Checker (`pdq-checker.ts` — `X-13`):**
   - Implement 100% pure headless `auditShapePdq(kernel, shapeId, profileId)` using only `BRepKernel` public methods (`isValidShape`, `getShapeMaxTolerances`, `getEdges`, `getFaces`, `getBoundingBox`, `getVolume`) — zero direct `occt-wasm` imports.
   - Apply profile-scaled thresholds per ADR `011` (`X-13` & VDA 4955):
     - `machining` & `leather`: tiny-edge / gap threshold = **`0.020 mm`** (VDA 4955 default);
     - `horology`: threshold = `PRECISION_PROFILES.horology.minFeatureSizeMm` (`0.001 mm` / `1 µm`), plus emit an advisory `subVdaThresholdCount` for features `< 0.020 mm` (supporting `H-06`).
   - Detect and report typed violations: `INVALID_SOLID`, `TINY_EDGE`, `TOLERANCE_EXCEEDED`, `SLIVER_FACE`, `DEGENERATE_BOUNDS`, returning deterministic `PdqAuditReport` with `passed: boolean` and zero leaked handles.

3. **Deterministic Offline-Capable & Corpus-Backed Torture Suites (`bench-group-f-x-torture.test.ts`, `bench-pdq.test.ts`):**
   - **Offline-Always Deterministic `verify` Gates (must run and pass inside `npm run test:unit` with zero network access):**
     - `S-07` — Perturbed-start convergence corpus (`>= 200` deterministic parametric sketch instances with seeded perturbations): assert `>= 99.5%` convergence and `0` drag branch flips.
     - `F-03` — 40-case fillet/chamfer torture corpus (variable radii, multi-edge corners, near-limit blends, intentionally over-radius failure cases): assert `>= 90%` valid solids, `100%` failing cases throw structured `TopologyOperationError` (`FAULTY_EDGES` / `INVALID_SOLID_OPERATION`), `0` crashes, `0` invalid solids.
     - `F-04` — 500-pair boolean robustness torture corpus (coplanar faces, tangent cylinders, near-coincident offsets, thin slivers, seeded deterministically): assert `>= 99%` valid solids, `0` silent invalid solids.
     - `F-05` — 30-case shell/offset torture corpus approaching minimum concave radius: assert `>= 95%` succeed and every failure throws a structured error (never silent noop or invalid solid).
     - `X-13` — PDQ audit across clean canonical parts (`0` violations) and intentionally faulted parts (tiny-edge / tolerance violations caught accurately).
   - **External Corpus Runners (`F-02`, `X-03`, `X-05`):**
     - Implement deterministic runner functions in `bench-group-f-x-torture.test.ts` / `corpus-manifest.ts` that execute against `.cache/sjcad-corpora/` when present (`SJCAD_CORPUS_DIR`) and explicitly report honest `not_downloaded` / unmeasured status (without fabricating pass results or using `test.skip`!) when running offline in CI; pair `X-03` with deterministic synthetic CAx-IF/NIST-style conformance geometry checks in offline `verify`.
   - **Leak Invariant (`P-13`):** Every test block ends by asserting `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`.

## Non-Goals
- Do not modify `packages/kernel/src/bench/metric-registry.ts`, `packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`, or `packages/kernel/src/index.ts`.
- Do not weaken any numeric tolerance or use `.skip` / `.todo` in Vitest (`01-sjcad-invariants.md`).
- Do not commit any external dataset files or binary models into Git.
- Do not edit `packages/app/**` or root `package.json`.

## Verification Protocol
- Name every ADR `011` `verify` test starting with its exact metric ID (`S-07`, `F-03`, `F-04`, `F-05`, `X-13`, `P-13`).
- Verify `node packages/kernel/scripts/fetch-corpora.mjs --dry-run` exits `0` cleanly without requiring network access.
- Run:
  ```bash
  npm run typecheck
  npm run test:unit
  npm run build
  npm run check:bundle
  ```
- Confirm `git diff --name-only main..HEAD` touches **only** your Owned Allowlist.
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-1-track-c`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-c.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run test:unit && npm run check:bundle` pass offline with `0` failures and `0` skipped tests, meeting exact ADR `011` thresholds on `S-07` (`>= 99.5%` convergence, `0` branch flips across 200 sketches), `F-03` (`>= 90%` of 40 fillet/chamfer cases, `100%` structured errors), `F-04` (`>= 99%` of 500 boolean pairs), `F-05` (`>= 95%` of 30 shell cases), and `X-13` (profile-scaled PDQ `0` violations on clean fixtures).
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `packages/kernel/tests/boundaries.test.ts` passes (zero `occt-wasm` imports in `packages/kernel/src/bench/`), `P-13` asserts `getActiveShapeCount() === 0 && getWasmShapeCount() === 0` across all 500+ torture operations, and `git diff --name-only main..HEAD` touches zero Forbidden Shared Files and commits zero third-party corpus files.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `fetch-corpora.mjs` rejects an unverified/unapproved license entry or checksum mismatch with a non-zero exit code, `auditShapePdq` catches an intentionally injected `< 0.020 mm` edge on `machining` while permitting a `0.015 mm` feature on `horology` (with advisory sub-VDA count), and offline runs never fabricate pass counts for undownloaded external corpora (`F-02`/`X-03`/`X-05`).
