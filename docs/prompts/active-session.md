# Active Builder Prompt — `INFRA-BENCH-2` (Verified Base `main` `083ed2c`)

## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad** (running in **continuous Swarm mode**: Coordinator + parallel disjoint-file `builder-*` workers in `workspace: "share"` worktrees + `verifier`).
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADRs & Specs: `docs/decisions/009-live-browser-and-ci-verification.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/benchmarks/R6-AUDIT.md`, `docs/benchmarks/SCORECARD.md`
4. Relevant Handoffs: `docs/handoffs/sessions/2026-11-23-infra-bench-1a.md`, `docs/handoffs/sessions/2026-11-23-infra-bench-1b.md`, `docs/handoffs/sessions/2026-11-24-m3-1c-2.md`
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`, `04-next-chat-prompt.md`

- **Active Slice ID:** `INFRA-BENCH-2` (External Corpus Downloaders, Profile-Scaled PDQ Checker `X-13`, and Kernel Robustness Torture Suites)
- **Target Git Branch:** `feat/infra-bench-2-corpora-pdq-and-robustness` (create from green `main` `083ed2c`)
- **Slice Classification:** `kernel-only` (zero user-facing UI/Viewport/Worker behavior changes; ADR `009` Layer 1 `npm run verify` + `npm run bench` mandatory, Layer 2 explicitly `N/A (kernel-only slice)`, Layer 3 GitHub Actions CI merge mandatory)
- **Active Precision Profile(s) Tested:** `horology`, `machining`, `leather`
- **ADR `011` Metric Exit Gates:**
  - Deterministic `verify` gates (always run offline in `npm run verify` with zero external network dependency): **`S-07`**, **`F-03`**, **`F-04`**, **`F-05`**, **`X-13`**, plus **`P-13`** (`0` leaked JS & WASM handles) & **`P-18`** (`<= 0.500 MB` JS Brotli `q=11`).
  - Out-of-git external corpus replay harnesses (offline-safe in CI; run against pinned local `.corpus-cache/` when populated, and report honest `notYetMeasured` / cache-missing status when uncached — zero fabrication): **`F-02`** (Fusion 360 Gallery test split), **`X-03`** (NIST MBE PMI CTC/FTC/STC), **`X-05`** (ABC 1,000-model STEP sample).

## Goal
Build SJ Cad's headless Product Data Quality (**PDQ**) checker (`X-13`), deterministic offline kernel robustness torture suites (`S-07` 200-sketch perturbed solver convergence & 0 drag branch flips, `F-03` 40-case fillet/chamfer torture, `F-04` 500-case coplanar/tangent/near-coincident/sliver boolean robustness, `F-05` 30-case concave-radius shell/offset corpus), and license-hygienic out-of-git pinned corpus downloaders + replay harnesses (`F-02`, `X-03`, `X-05`) wired cleanly into `packages/kernel/scripts/run-benchmarks.mjs`, then regenerate `docs/benchmarks/SCORECARD.md` with honest real-run numbers.

## Exact Scope & File Plan (Disjoint Ownership Ready for Parallel Swarm)

### 1. Headless PDQ Checker & Kernel Support (`packages/kernel/src/quality/` + `packages/kernel/src/index.ts`)
- `packages/kernel/src/quality/pdq-checker.ts` (NEW — 100% headless, zero DOM/storage/Three.js/`occt-wasm` direct imports; operates strictly through `BRepKernel` port):
  - Implement `checkShapePdq(kernel, shapeId, profileId)` evaluating VDA 4955 / ISO 10303-59 profile-scaled geometry quality checks on any B-Rep shape:
    - **Tiny edges (`TINY_EDGE`):** edge length `< thresholdMm`, where `thresholdMm = profileId === 'horology' ? PRECISION_PROFILES.horology.minFeatureSizeMm : 0.020` (`0.020 mm` VDA 4955 default for `machining`/`leather`).
    - **Vertex/edge/face tolerance gaps (`TOLERANCE_VIOLATION`):** using `kernel.getShapeMaxTolerances(shapeId)` against profile `brepToleranceMm` (and VDA 4955 gap limit).
    - **Sliver / degenerate faces (`SLIVER_FACE`):** via `kernel.getFaceDescriptors(shapeId)` checking zero/near-zero face area (`< thresholdMm * thresholdMm`) or invalid degenerate face bounds.
    - **Shape validity / self-intersection (`INVALID_SHAPE`):** via `kernel.isValidShape(shapeId)`.
  - Return a typed `PdqReport` (`ok`, `profileId`, `thresholdMm`, `violationCount`, `violations: readonly PdqViolation[]`, `maxVertexTol`, `maxEdgeTol`, `maxFaceTol`) and leak `0` JS/WASM handles.
  - Export from `packages/kernel/src/index.ts`.
  - If any read-only `BRepKernel` helper is missing (e.g. edge length already exists on `EdgeDescriptor.length` and face area on `FaceDescriptor.area` — verify first!), keep port changes strictly minimal and read-only inside `checkpoint()`/`releaseSince(mark)`.

### 2. Deterministic Offline Robustness Torture Suites (`packages/kernel/tests/`)
Every Vitest metric test MUST begin with its exact ADR `011` metric ID so `run-benchmarks.mjs` ingests it automatically, end with `expect(kernel.getActiveShapeCount()).toBe(0)` AND `expect(kernel.getWasmShapeCount()).toBe(0)` (`P-13`), and run strictly offline with zero network calls:
- `packages/kernel/tests/bench-group-s-robustness.test.ts` (NEW):
  - **`S-07`:** Deterministic 200-sketch procedural corpus (seeded PRNG covering rectangles, L-brackets, tangent arcs/circles, concentric rings, midpoint/perpendicular/equal chains, right triangles, horology/machining/leather scales) with perturbed starting coordinates (`>= 99.5%` convergence within profile tolerance) + continuous multi-step vertex drag paths proving **`0` branch flips** (signed triangle orientation / arc convexity invariant preserved across drag steps).
- `packages/kernel/tests/bench-group-f-robustness.test.ts` (NEW):
  - **`F-03`:** 40-case fillet & chamfer torture corpus (varying radii, variable-radius edges, chamfer symmetric/two-distance/distance-angle, multi-edge corners, chained fillets, plus intentionally impossible oversized-radius cases verifying `>= 90%` valid cases succeed AND `100%` of failures return structured `TopologyOperationError` with `FAULTY_EDGES` or `INVALID_SOLID_OPERATION`, `0` uncaught crashes, `0` invalid solids, `0` leaked handles).
  - **`F-04`:** 500-case deterministic boolean robustness corpus covering coplanar faces, tangent cylinders/boxes, near-coincident offsets (`1e-3`–`1e-1 mm`), thin slivers, multi-body fuse/cut/intersect across profiles (`>= 99%` valid, `0` silent invalid solids, `0` leaked handles). Keep runtime fast (target `< 25 s` total in Vitest on desktop / `< 60 s` on CI!).
  - **`F-05`:** 30-case shell/offset torture corpus approaching minimum concave fillet radius (inward/outward, multi-face removal, closed-hollow cavities, and intentionally collapsing thicknesses verifying `>= 95%` feasible cases succeed and infeasible cases throw structured `TopologyOperationError`, `0` silent no-ops, `0` leaked handles).
- `packages/kernel/tests/bench-group-x-pdq.test.ts` (NEW):
  - **`X-13`:** Profile-scaled PDQ checker verification across `horology`, `machining`, and `leather` on clean exported solids (`0` violations across Box, Cylinder, Cone, Torus, Filleted/Chamfered/Shelled/Lofted/Swept solids) AND seeded defective/sub-threshold geometry proving `TINY_EDGE` / `SLIVER_FACE` / `TOLERANCE_VIOLATION` detection works deterministically with `0` leaked handles.

### 3. Out-of-Git Pinned Corpus Downloader, License Hygiene & Replay Harnesses (`packages/kernel/scripts/` & `.gitignore`)
- `.gitignore`: Add `.corpus-cache/` so external third-party datasets are **never** committed to Git (ADR `011` §6).
- `packages/kernel/src/bench/corpus-manifest.ts` (NEW — 100% headless pure TS):
  - Define pinned, license-annotated manifest descriptors (`CorpusDescriptor`: `id`, `name`, `license`, `licenseUrl`, `redistributionAllowed`, `pinnedRef`, `cacheSubdir`, `sha256Checksums`, `metricIds`) for:
    - `fusion360-gallery` (`F-02`, test split `1,725` designs, MIT/CC-BY-NC notice, never committed to git)
    - `nist-mbe-pmi` (`X-03`, CTC/FTC/STC STEP AP242 test cases with embedded CAx-IF validation properties, US Govt public domain)
    - `abc-step-1000` (`X-05`, pinned 1,000-model STEP subset, MIT/Onshape ToS notice)
  - Export pure helpers to validate local cache integrity (SHA-256 verification + license-ack metadata) and parse NIST CAx-IF validation property values (`volume`, `surfaceArea`, `centroid`) from STEP text without DOM/browser deps.
- `packages/kernel/scripts/fetch-corpora.mjs` (NEW — CLI `npm run bench:fetch-corpora`):
  - Out-of-git downloader reading `corpus-manifest.ts` / pinned JSON manifest, requiring explicit `--accept-licenses` (or printing license terms & dry-run plan by default), downloading into `.corpus-cache/<corpusId>/` with SHA-256 verification, atomic writes, and clear progress output.
  - Supports `--corpus=nist-mbe-pmi|fusion360-gallery|abc-step-1000|all` and `--dry-run`.
- `packages/kernel/scripts/replay-corpora.mjs` (NEW — invoked optionally by `run-benchmarks.mjs`):
  - Implements real replay evaluators for **`X-03`** (imports cached NIST STEP models via `OcctWasmBRepKernel.importStep`, checks `isValidShape`, compares volume against embedded CAx-IF validation properties within `<= 1e-6` rel, asserts `P-13` `0` leaked handles), **`F-02`** (replays cached Fusion 360 Gallery designs comparing body count & volume rel `<= 1e-5`), and **`X-05`** (imports cached ABC STEP models verifying `>= 99%` valid + tessellation + `0` crashes + `0` leaked handles).
  - **Zero-Fabrication Rule:** When a corpus is not cached locally, records it honestly as unmeasured (`skipped: 'corpus not cached — run npm run bench:fetch-corpora'`) so `SCORECARD.md` keeps it strictly in `Not Yet Measured` rather than fabricating a pass!
  - Add unit tests (`packages/kernel/tests/bench-corpus-manifest.test.ts`) verifying manifest schema, license metadata, SHA-256 helper, CAx-IF STEP validation property parser (on synthetic inline STEP text), and missing-cache honest skip behavior (`0` network calls in Vitest!).
- `packages/kernel/scripts/run-benchmarks.mjs` & root `package.json`:
  - Wire `bench:fetch-corpora` script in root `package.json`.
  - Wire new `verify` suites (`S-07`, `F-03`, `F-04`, `F-05`, `X-13`) and optional local-cache corpus replay (`F-02`, `X-03`, `X-05`) into `run-benchmarks.mjs`.
  - Run `npm run bench` (and optionally fetch the lightweight public-domain `nist-mbe-pmi` corpus into `.corpus-cache/` if reachable and license-clean, or leave `.corpus-cache/` clean and unmeasured if unavailable) and regenerate `docs/benchmarks/SCORECARD.md` + `docs/benchmarks/results/<YYYY-MM-DD>-<commit>-desktop.json`.

## Non-Goals (Anti-Scope-Drift)
- Do **NOT** commit any external CAD corpus files (Fusion 360 Gallery, ABC, NIST STEP downloads) to Git.
- Do **NOT** make `npm run verify` or GitHub Actions CI depend on live external internet downloads.
- Do **NOT** touch `packages/app/src/` UI/viewport code (keep slice strictly `kernel-only`) or add new runtime npm dependencies.
- Do **NOT** modify `docs/architecture/NORTH-STAR.md`, weaken numeric tolerances, or skip any test.

## Zero-Compaction Context Budget Rule
- Target completing `INFRA-BENCH-2` within **40–65% context** using parallel disjoint-file Swarm workers in `workspace: "share"` worktrees (e.g., `builder-pdq-checker`, `builder-robust-sf`, `builder-corpora-cli`, plus `verifier`).
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction.

## Execution & Verification Protocol
1. Create and switch to `feat/infra-bench-2-corpora-pdq-and-robustness` from green `main` (`083ed2c`).
2. Implement PDQ checker (`X-13`), deterministic torture suites (`S-07`, `F-03`, `F-04`, `F-05`, `X-13`), and out-of-git corpus downloader/replay harnesses (`F-02`, `X-03`, `X-05`).
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck` 5/5 tsconfigs, `test:unit` including all new torture suites, `build`, `check:bundle` `P-18` Brotli `q=11`, `test:e2e` across all 7 Playwright specs) AND `npm run bench` — confirm 100% pass, `0` skipped tests, `0` leaked JS & WASM handles (`P-13`), and updated `docs/benchmarks/SCORECARD.md`.
4. **Layer 2 (Live Browser Playtest):** Explicitly record `N/A (kernel-only slice)` per ADR `009` (zero `packages/app` UI/viewport/worker changes).
5. Spawn `verifier` onto the Swarm board to independently audit `git diff main..HEAD` against ADR `009`, ADR `011`, `01-sjcad-invariants.md`, and `NORTH-STAR.md`.
6. **Layer 3 (GitHub Actions CI & Merge):** Push PR, watch `.github/workflows/ci.yml` pass, merge to `main`, update `docs/handoffs/CURRENT-STATE.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-infra-bench-2.md`, `docs/roadmap/MASTER-ROADMAP.md`, promote `INFRA-BENCH-3` to `docs/prompts/active-session.md`, and end with a copy-ready `## Next Chat Prompt (Copy & Paste)` per `.agents/rules/04-next-chat-prompt.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 & Metric Gates):** `npm run verify` and `npm run bench` pass 100% headless with `S-07`, `F-03`, `F-04`, `F-05`, `X-13`, `P-13` (`0` JS/WASM leaks), and `P-18` (`<= 0.5 MB` JS + `<= 5 MB` WASM) all recorded from real automated runs in `docs/benchmarks/SCORECARD.md` (no fabricated numbers; uncached external corpora honestly listed as `not yet measured`).
- **Check 2 (Isolation & License Hygiene):** `boundaries.test.ts` passes (`0` DOM/storage/Three.js imports in `packages/kernel/src`), `0` external corpus files committed to Git (`.corpus-cache/` gitignored), `0` new runtime npm dependencies, `0` skipped tests, and `0` weakened tolerances.
- **Check 3 (Audit, CI & Handoff):** Independent Swarm `verifier` certifies `PASS`; Layer 3 GitHub Actions CI passes and PR merges cleanly to `main`; `NORTH-STAR.md` remains byte-identical; session completes below 70% context with full handoff report and copy-ready next-chat prompt.
