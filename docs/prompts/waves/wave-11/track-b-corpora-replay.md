# Wave 11 Phase 11A — Track B (`W11-CORPORA-REPLAY`, `feat/wave-11-track-b`) — Real `F-02` Fusion Gallery Translator, `X-03` `COMPLEX_ENTITY` GVP, `X-05` `.7z`/Streaming Fetch & `50`-Model Subprocess Chunk Worker

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances, `0` corpus CAD files in Git)*
- `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md` *(§1 barrel-export lock & lazy `CORPUS_BY_ID`, §4 corpus replay & subprocess chunk architecture)*
- `docs/research/R14-wave-11-scorecard-closure-and-v1-ga.md` *(§3.1–3.5 exact `X-03` GVP, `X-05` `.7z`, `F-02` `r1.0.1` `sequence`/`entities` translator spec, and `CorpusReplaySummaryV1` contract)*
- `docs/analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md` *(§2.3 `corpus-manifest.ts:222` lazy init & non-barrel rule; §4.1–4.3 disk/`> 2 GiB` zip/`50`-model chunk/`1.5 GB` recycle/`<= 2.5 GB` RSS/`30 s` SIGKILL envelopes; §5 `X-03`/`X-05`/`F-02` anti-gaming; §6.1 Brief `H7-T6..T8`)*
- `docs/prompts/waves/wave-11/WAVE-11-MANIFEST.md` *(Phase 11A Disjoint File Ownership `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-11-track-b` (branched off clean post-plan `main`, `workspace: "share"`).
- **Slice Class:** `headless/bench` *(strictly inside `packages/kernel/{src/bench,scripts,tests}` — **`+0 B`** runtime impact in `packages/app/dist/`!)*.
- **Context Budget:** Target `48–60%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-b.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/bench/fusion-gallery-translator.ts` *(new; **NEVER** re-export from `packages/kernel/src/index.ts`!)*
  - `packages/kernel/src/bench/corpus-manifest.ts`
  - `packages/kernel/scripts/fetch-corpora.mjs`
  - `packages/kernel/scripts/replay-corpora.mjs`
  - `packages/kernel/scripts/replay-corpora-worker.mjs` *(new)*
  - `packages/kernel/tests/bench-corpus-manifest.test.ts`
  - `packages/kernel/tests/bench-fusion-translator.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-b.md`
- **Forbidden Files:** `packages/kernel/src/index.ts`, `packages/kernel/src/bench/{metric-registry,cross-os-determinism}.ts`, `packages/kernel/scripts/{run-benchmarks,verify-e02-summary}.mjs`, `packages/kernel/tests/box-kernel.test.ts`, ALL `packages/{interchange,leather,horology,assembly,cam,app}/**`, `scripts/**`, `package.json`, `.github/**`, `.corpus-cache/**`, `docs/{architecture,decisions,benchmarks,roadmap,prompts,handson}/**`, `docs/handoffs/CURRENT-STATE.md`.

---

## Goal
Based on the architecture, research specs, hardware envelopes, and disjoint allowlist above, eliminate every defect in the out-of-git external corpora pipeline (`F-02` silent self-comparison loophole, `X-03` `COMPLEX_ENTITY` GVP & NIST count mismatch, `X-05`/`F-02` `> 2 GiB` ZIP crash & missing `.7z` extractor, and single-process `wasm32` OOM/abort exposure) using pure-TS `fusion-gallery-translator.ts` and `50`-model subprocess chunk isolation, verified offline with **`+0 B` `P-18`**, **`0` CAD assets in Git**, **`0` network calls in `verify`**, and **`P-13 = 0`**.

## Technical Specification

1. **`F-02` Real Fusion 360 Gallery Translator & Loophole Removal (`fusion-gallery-translator.ts`, `replay-corpora.mjs`, `R14` §3.4, `A7` §5):**
   - Create pure-TS `packages/kernel/src/bench/fusion-gallery-translator.ts` (zero DOM/Node/`occt-wasm` imports; never exported from `packages/kernel/src/index.ts` so Rollup bundles `+0 B` in `packages/app/dist/`).
   - Translate real Autodesk Fusion 360 Gallery `r1.0.1` `{ sequence, entities }` JSON into SJ Cad `SketchPlaneFrame` + `SketchProfileRegion` + `TranslatedFusionExtrudeOp[]`: orthonormal right-handed transforms, explicit `unitScaleToMm` (default `10` for Fusion `cm` API, configurable/verifiable against STEP header), `Line3D` / `Arc3D` (signed sweep + midpoint) / `Circle3D` / discretized `Ellipse3D` & `NurbsCurve3D` (`<= 1e-4 mm`), analytical signed-area CCW outer / CW hole loop orientation, `OffsetStartDefinition`, `OneSide` / `Symmetric` / `TwoSides` / `ThroughAll` extents, taper angle, and `NewBody` / `Join` / `Cut` / `Intersect` booleans. Report unsupported ops honestly in `unsupportedReasons` without silent skipping.
   - **Permanently delete the silent self-comparison fallback (`replay-corpora.mjs:471–506`):** every replayed design MUST produce a distinct **`replayedShapeId !== refShapeId`**, verify `isValidShape(replayedShapeId)`, exact `replayedBodyCount === refBodyCount`, `volRel <= 1e-5`, and `P-13 = 0` (`replayedCount === passedCount`). Passing an unreplayable design MUST record `pass: false` honestly.

2. **`X-03` `COMPLEX_ENTITY` GVP Parser, NIST Alignment & Lazy `CORPUS_BY_ID` (`corpus-manifest.ts`, `replay-corpora.mjs`, `R14` §3.2, `A7` §2.3):**
   - Convert `corpus-manifest.ts:222–224` `CORPUS_BY_ID` to lazy initialization (matching `metric-registry.ts:1821`) eliminating top-level side effects.
   - Extend `parseStepValidationProperties()` to parse STEP `COMPLEX_ENTITY` instances containing `MEASURE_REPRESENTATION_ITEM` / `MEASURE_WITH_UNIT` / `VOLUME_MEASURE` / `AREA_MEASURE` + explicit `#unitRef` scaling and aggregate multi-body GVP volumes (`primaryVolumeMm3` + `totalVolumeMm3`).
   - Align `nist-mbe-pmi` `expectedModelCount` with `Object.keys(downloadUrls).length` (removing the `15` vs `5` mismatch; keep `PENDING_ONLINE_PIN` honest until Stage Close's online desktop fetch pins real 64-hex SHA-256 digests). In `replayNistMbePmi`, gate `X-03` on `valid && volumeRelError <= 1e-6` while recording `surfaceAreaRelError` and `centroidErrorMm` diagnostics (`P-13 = 0`).

3. **`fetch-corpora.mjs` Streaming `> 2 GiB` ZIP, Selective `.7z` Extractor & Preflight (`R14` §3.3, `A7` §4.1):**
   - Fix `extractZipArchive()` (`fetch-corpora.mjs:375`): when `stat.size > 512 MiB` (preventing V8 `ERR_FS_FILE_TOO_LARGE` on `> 2 GiB` `r1.0.1.zip`), stream extraction via system `unzip` (supporting test-split ID filtering for `fusion360-gallery` and Zip-Slip path validation).
   - Add `extract7zArchive()` (`7z` / `7za` / `bsdtar` probe with clear error if absent) selectively extracting strictly the first `1,000` sorted `.step`/`.stp` entries for `abc-step-1000` with Zip-Slip path guards.
   - Add `--print-pins` helper (printing verified 64-hex SHA-256 JSON after fetch) and a `>= 15 GB` free-disk preflight check when fetching `--corpus=all`.

4. **Subprocess Chunk Isolation (`replay-corpora-worker.mjs`, `replay-corpora.mjs`, `A7` §4.2, `R14` §3.3–3.5):**
   - Create `packages/kernel/scripts/replay-corpora-worker.mjs` processing `X-05` (`1,000` models) and `F-02` (`1,725` models) in fresh Node child chunks of **`CHUNK_SIZE = 50` models** (`--concurrency=4`, `<= 9 GB` peak host RAM), emitting NDJSON per-model heartbeats.
   - Enforce in parent/worker: **`30 s` parent `SIGKILL`** per-model timeout (`60 s` for `X-03`/`MG-5`, incrementing `crashes` honestly and resuming at `index + 1` in a new child), **`1.5 GB` RSS early-recycle watermark**, **`<= 2.5 GB` hard RSS cap**, and **`P-13 = 0`** (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`) after every model. Retain in-process execution when `options.kernel` is injected in unit tests.
   - Add `--write-summary` emitting compact zero-CAD-asset `CorpusReplaySummaryV1` (`R14` §3.5) and enforce uncached `status: 'skipped'`, `result: null`, exit `0`, **`0` network calls**.
   - Add offline unit tests in `bench-fusion-translator.test.ts` and `bench-corpus-manifest.test.ts` covering `Line3D`/`Arc3D`/`Circle3D`/extents/booleans, anti-self-comparison rejection, `COMPLEX_ENTITY` GVP parsing, subprocess chunk recycling + timeout handling, and uncached `0`-network skip.

## Non-Goals
- Do not commit any external CAD file, do not fetch from the network during `npm run verify`, do not export `fusion-gallery-translator.ts` from `packages/kernel/src/index.ts`, and do not edit `run-benchmarks.mjs`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-11-track-b.md`. PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H7` `H7-T6..T8` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/skipped, `0` network calls), `bench-fusion-translator.test.ts` proves real `sequence`/`entities` replay (`replayedShapeId !== refShapeId`, `volRel <= 1e-5`, `P-13 = 0`) and `COMPLEX_ENTITY` GVP extraction, and `check-bundle-size.mjs` confirms **`+0 B`** runtime delta (`490,952 B`, `3` `.js` assets); certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = B ∩ C = ∅`), `packages/kernel/src/index.ts` has `0` diffs, `git ls-files` contains `0` corpus CAD assets, and `replay-corpora.mjs` has zero `refVolume`-vs-`refVolume` fallback code.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Offline tests prove (a) a real-schema Fusion JSON with an unsupported op fails honestly (`pass: false`, never self-compared), (b) a hanging/crashing model in `replay-corpora-worker.mjs` is SIGKILLed and recorded as `crashes += 1` without aborting subsequent models, and (c) empty cache returns `status: 'skipped'` with exit `0` and `0` network requests.
