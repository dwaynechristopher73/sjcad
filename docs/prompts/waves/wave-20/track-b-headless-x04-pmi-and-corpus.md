# Wave 20 Phase 20A — Track B (`W20-HEADLESS-X04-PMI-AND-CORPUS`, `feat/wave-20-track-b`) — Headless `X-04` STEP AP242 Semantic PMI Core (`@sjcad/kernel` + `@sjcad/interchange`), Atomic `ADR 011` `X-04` Promotion (`83/25/4`) & Desktop `X-03`/`F-02`/`X-05` Corpus Parity

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; strict headless separation, canonical mm Z-up precision across `horology` `0.1 µm` / `machining` `1 µm` / `leather` `0.05 mm`, `P-13 = 0`)*
- `docs/decisions/032-wave-20-v1-9-architecture.md` *(§4 `ADR 011` `X-04` promotion `82/25/5 -> 83/25/4`, Reconciliation #1/#2/#3/#5 exact file/type/regex boundaries, `0` new top-level `BRepKernel` methods, zero package DAG cycles)*
- `docs/research/R23-wave-20-v1-9-scope.md` *(§3.2 exact `brep-kernel.ts`, `step-ap242-pmi.ts`, & `step-ap242-pmi-brep.ts` TypeScript interfaces; §4.1 `EQ-INT-014` ISO 10303-242 / ISO 1101 table; §5 Golden Verification Strategy)*
- `docs/analysis/A16-wave-20-p18-wasm-and-v1-9-metrology.md` *(§4 `0.1 µm` horology & CNC metrology requirements; §5 Brief `H16-T1`, `H16-T4` 4 mandatory negative-control traps)*
- `docs/handoffs/sessions/<stage-0b-report>.md` *(exact OCCT V8.0.2 Part 21 PMI tokens observed in Stage 0B Spike A!)*
- `docs/prompts/waves/wave-20/WAVE-20-MANIFEST.md` *(Phase 20A Disjoint File Ownership Matrix: `Track A ∩ Track B = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w20-track-b` branched off post-Stage-0B `origin/main` (ONLY after Stage 0A and Stage 0B merge green).
- **Branch & Parallelism:** `feat/wave-20-track-b` (`workspace: "share"`), executing concurrently in parallel with `Track A` (`A ∩ B = ∅`, zero shared files).
- **Context Budget:** Target `52–64%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-track-b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/src/port/brep-kernel.ts` *(additive `XcafGeomToleranceModifier`, `XcafDatumReferenceSpec`, `XcafImportedDatum`, extended `XcafGeomToleranceSpec` / `XcafImportedGeomTolerance` / `XcafImportResult`; `0` new top-level `BRepKernel` methods!)*
  - `packages/kernel/src/index.ts` *(export ONLY those 3 additive type names alongside existing `Xcaf*` exports at `L55-65`)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(wire `addGeomToleranceEx` / `getGeomTolerancesEx` / `getDatums` + strict `RangeError` validation + `canonicalizeStepText` `K-08`/`E-02` invariance; `0` edits to `booleanFuse`/`#runBooleanOp`/`filletShape`!)*
  - `packages/kernel/src/bench/metric-registry.ts` *(promote `X-04` `DECLARED_GAP -> MUST_MATCH`, `gate: 'verify'`, `unit: 'mm'`, `comparator: 'lte'`, `target: 1e-6`, `milestone: 'Wave 20'`, remove `gapReason`; update `L64` docblock `83 MUST_MATCH | 25 BEAT | 4 DECLARED_GAP; 77 verify | 26 bench | 9 report_only`)*
  - `packages/kernel/scripts/run-benchmarks.mjs` *(append `'X-04'` to `HIGHLIGHTED_SUMMARY_METRICS` `L140`)*
  - `packages/kernel/tests/bench-registry.test.ts` *(update `82 -> 83`, `5 -> 4`, `verify: 76 -> 77`, `report_only: 10 -> 9`, remove `'X-04'` from `declaredGaps`, add explicit `getMetricSpec('X-04')` assertion matching `D-02`/`H-07`, update `L237-283` summary assertions)*
  - `packages/kernel/tests/{infra-wasm-1-custom-occt,step-healing}.test.ts` *(extended XCAF PMI + optimal bbox & UV trim guard regression tests)*
  - `packages/interchange/src/3d/step-ap242-pmi.ts` *(`[NEW]` — 100% pure-TS ISO 10303-242 PMI codec, validator reusing `GDT_VALID_DATUM_LETTER_RE`/`validateGdtFeatureControlFrame`, Part 21 entity auditor, round-trip comparator `EQ-INT-014`)*
  - `packages/interchange/src/3d/step-ap242-pmi-brep.ts` *(`[NEW]` — thin B-Rep orchestrator `exportStepAp242WithSemanticPmi` + `verifyStepAp242SemanticPmiRoundTrip` w/ `X-02` CAx-IF GVP v4.6 coexistence & `P-13 = 0`)*
  - `packages/interchange/tests/3d/step-ap242-pmi.test.ts` *(`[NEW]` — 100% pure-TS, `>= 92%` V8 lines, `>= 70%` local Stryker, `0` OCCT imports)*
  - `packages/interchange/tests/3d/step-ap242-pmi-brep.test.ts` *(`[NEW]` — OCCT B-Rep `X-04` `verify` benchmark suite `[value=...]` + 4 Brief `H16-T4` traps, `P-13 = 0`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-track-b.md` *(`[NEW]`)*
- **Strictly Forbidden:** `packages/interchange/src/3d/index.ts`, `packages/interchange/src/index.ts`, `packages/interchange/{stryker.config.json,vitest.stryker.config.ts,package.json}`, `packages/interchange/src/2d/**`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `packages/kernel/{stryker.config.json,vitest.stryker*.config.ts}`, `.github/**`, `scripts/**`, `packages/{leather,horology,assembly,cam,app}/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 032` §4, `R23` §3.2/§4.1/§5, `A16` §4/§5, and Track B's exact allowlist above, deliver the complete headless **`X-04` STEP AP242 Semantic PMI** vertical slice across `@sjcad/kernel` and `@sjcad/interchange`, atomically promote **`X-04` from `DECLARED-GAP` -> `MUST-MATCH` (`82/25/5 -> 83/25/4`, `verify: 76 -> 77`, `report_only: 10 -> 9`)**, verify all **4 Brief `H16-T4` negative-control metrology traps** (including `0.1 µm` horology `<= 1e-9 mm` internal round-trip, `X-02` CAx-IF GVP coexistence `<= 1e-6 rel`, `K-08` `3×` SHA-256 determinism, and fresh cached desktop corpus parity **`X-03 = 5/5`**, **`F-02 >= 98.09%`**, **`X-05 >= 98.20%` committed / `>= 98.40%` stretch**), and hold **`P-18 <= 484,500 B`** (Target `<= 482,000 B`, WASM unchanged vs Stage 0B), passing **`H16-T1` + `H16-T4`**.

## Technical Specification

1. **Additive `@sjcad/kernel` Port & Adapter Extensions (`0` New Top-Level `BRepKernel` Methods):**
   - In `packages/kernel/src/port/brep-kernel.ts` (`L201-303`), add `XcafGeomToleranceModifier` (`'RFS' | 'MMC' | 'LMC'`), `XcafDatumReferenceSpec`, `XcafImportedDatum`, and optional fields `diameterZone`, `modifier`, `datumRefs` on `XcafGeomToleranceSpec` / `XcafImportedGeomTolerance` and `datums` on `XcafImportResult` (`100%` backward-compatible with `datumNames`!). Re-export those 3 additive type names from `packages/kernel/src/index.ts` (`L55-65`).
   - In `packages/kernel/src/adapter/occt-wasm-kernel.ts` (`#attachXcafPartMetadata`, `importXcafStep`, `#validateXcafNodes`):
     - Wire `xcafDoc.addGeomToleranceEx(...)`, `xcafDoc.getGeomTolerancesEx()`, and `xcafDoc.getDatums()`, supporting both `datumRefs` (with per-datum `RFS`/`MMC`/`LMC`) and legacy `datumNames` (defaulting to `RFS`).
     - Validate finite `valueMm > 0` (`RangeError` on `<= 0` or `NaN`), valid `modifier` (`RFS`/`MMC`/`LMC`), valid `datumRefs`, and non-empty `datum.name`; keep `canonicalizeStepText` `K-08`/`E-02` byte-identical (canonicalizing any volatile OCCT V8.0.2 PMI string if Spike A surfaced one).
     - Make **zero edits** to `booleanFuse`, `#runBooleanOp`, or `filletShape`; maintain `P-13 = 0` across every valid and error path.
   - Extend `packages/kernel/tests/infra-wasm-1-custom-occt.test.ts` (extended XCAF PMI round-trip) and `packages/kernel/tests/step-healing.test.ts` (`BRepBndLib::AddOptimal` + UV clamp regression tests).

2. **Pure-TS STEP AP242 Semantic PMI Codec (`packages/interchange/src/3d/step-ap242-pmi.ts` — `[NEW]`, `Q-01`, `EQ-INT-014`):**
   - Zero DOM, Three.js, or `occt-wasm` imports; zero workspace DAG cycles (`@sjcad/interchange -> @sjcad/kernel`).
   - Directly import `GdtCharacteristicId`, `GdtMaterialModifier`, `GdtDatumFeatureSpec`, `GdtDatumRef`, `GdtFeatureControlFrameSpec`, `GDT_VALID_DATUM_LETTER_RE`, `validateGdtDatumLetter`, and `validateGdtFeatureControlFrame` from `../2d/technical-drawing-gdt.js` (zero duplicated regexes or validators!).
   - Export exact `R23` §3.2.B API: `GDT_TO_XCAF_TOLERANCE_KIND`, `XCAF_TO_GDT_CHARACTERISTIC`, `convertDrawingGdtToStepPmi`, `normalizeStepAp242PmiPayload` (deterministic lexicographic sort of datums by `label` and frames by `id` for `K-08` input-order invariance!), `auditStepAp242SemanticPmiText` (verifying AP242 schema, exact Stage 0B Spike A Part 21 PMI entity keywords, modifiers, diameter zones, `X-02` CAx-IF GVP coexistence, and zero wall-clock timestamps), and `compareStepAp242PmiRoundTrip` (default `maxTolValueErrorMm = 1e-6`, verifying exact datum sets, ordered precedence `[A][B][C]`, modifiers, `diameterZone`, and value error).
   - Author pure-TS `packages/interchange/tests/3d/step-ap242-pmi.test.ts` (**zero OCCT imports**, **`>= 92%` V8 lines**, **`>= 70%` local Stryker kill rate**) covering all 7 characteristics, deterministic order invariance, every `RangeError` grammar trap (`flatness` w/ datum/`Ø`/`MMC`, `runout` w/ `MMC`/`LMC`, `I`/`O`/`Q`, duplicate/unknown datum, `<= 0`/`NaN` tol, invalid `faceIndex`), Part 21 syntax audit negative controls (missing entity, wall-clock timestamp), and comparator failure traps (`2e-6 mm > 1e-6 mm`, reordered `[B,A]` vs `[A,B]`, wrong modifier, wrong `Ø`).

3. **Thin B-Rep Orchestrator & `X-04` `verify` Benchmark Suite (`step-ap242-pmi-brep.ts` & `step-ap242-pmi-brep.test.ts` — `[NEW]`):**
   - `exportStepAp242WithSemanticPmi(kernel, shapeId, options)`: resolves deterministic planar datums `[A]` (`-Z`), `[B]` (`-Y`), `[C]` (`-X`) and bore `faceIndex` via `kernel.getFaceDescriptors(shapeId)` when explicit `pmi` is omitted; exports via `kernel.exportXcafStep(..., { schema: 'AP242' })`; injects & verifies `X-02` CAx-IF GVP v4.6 (`<= 1e-6 rel` preserving 100% of PMI entity IDs!); runs `auditStepAp242SemanticPmiText`.
   - `verifyStepAp242SemanticPmiRoundTrip(kernel, stepText, payload)` inside `try/finally` releasing all imported shapes (`P-13 = 0`).
   - Author `packages/interchange/tests/3d/step-ap242-pmi-brep.test.ts` containing the **`X-04` `verify` benchmark test** (title starting with `X-04:` and emitting `[value=...]`) plus all **4 Brief `H16-T4` traps**:
     1. **Trap #1:** All 7 characteristics + `Ø` + `RFS`/`MMC`/`LMC` + `[A][B][C]` + multi-FCF `[A][B]` vs `[B][A]` across `horology` (`0.0001 mm` = `0.1 µm` mainplate!), `machining` (`MG-3` `120 × 80 × 15 mm` plate), and `leather` (`0.05 mm`) with round-trip value error **`<= 1e-9 mm`** (`<< 1e-6 mm` gate!).
     2. **Trap #2:** Combined `X-04` PMI + `X-02` CAx-IF GVP v4.6 (`<= 1e-6 rel`, `0` duplicate `#entity` IDs) + `A-07` assembly placement (`<= 1e-6 mm`) + negative controls proving mutated tolerance (`+0.001 mm`) or stripped `DATUM` fails `X-04` verification explicitly!
     3. **Trap #3:** `K-08` `3×` SHA-256 byte-identical STEP AP242 + `X-09` export -> import -> export idempotence (`<= 1e-6 mm`) + `P-13 = 0` on valid & error paths.

4. **Atomic `ADR 011` `X-04` Promotion (`82/25/5 -> 83/25/4`) & Desktop Corpus Parity (`H16-T4` Trap #4):**
   - Update `packages/kernel/src/bench/metric-registry.ts` (`L64` & `L1010-1025`), `packages/kernel/tests/bench-registry.test.ts` (`83/25/4`, `{ verify: 77, bench: 26, report_only: 9 }`, explicit `X-04` contract, `L237-283`), and `packages/kernel/scripts/run-benchmarks.mjs` (`L140` `'X-04'`).
   - Run fresh cached desktop `replay-corpora.mjs` on `5.18.6-sjcad.3` proving **`X-03 = 5/5 <= 1e-6`**, **`F-02 >= 98.09%`** (`>= 1,692/1,725`, `1e-5` locked, `0` regressions), **`X-05 >= 98.20%`** (`>= 982/1,000` committed w/ `00000436` PASS; stretch `>= 98.40%` w/ `00000533`/`00000997`), `00000754` negative control intact, `0` WASM crashes, `0` leaks, and `git ls-files .corpus-cache/ === 0`.

## Non-Goals
- Do not edit `packages/interchange/src/3d/index.ts`, `packages/interchange/src/index.ts`, `stryker.config.json`, `vitest.stryker.config.ts`, `w11-group-q-tools.test.ts`, `.github/**`, `scripts/**`, `packages/app/**`, `docs/manual/**`, or `wasm/**`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/kernel/tests/bench-registry.test.ts packages/kernel/tests/infra-wasm-1-custom-occt.test.ts packages/kernel/tests/step-healing.test.ts packages/interchange/tests/3d/step-ap242-pmi.test.ts packages/interchange/tests/3d/step-ap242-pmi-brep.test.ts
# Run local Stryker on packages/interchange/src/3d/step-ap242-pmi.ts confirming >= 70% kill rate & 0 RuntimeErrors
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
# Run desktop cached corpora replay (X-03, F-02, X-05) without committing .corpus-cache/
git ls-files .corpus-cache/
git diff --name-only origin/main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-track-b.md` recording V8 coverage & local Stryker kill rate on `step-ap242-pmi.ts`, all 4 `H16-T4` trap results, fresh desktop `X-03`/`F-02`/`X-05` counts (`00000436`, `00000533`, `00000997`, `00000754`), and `P-18` bytes. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H16` `H16-T1` + `H16-T4` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify`, `npm run test:coverage` (`>= 92%` V8 lines on `step-ap242-pmi.ts`), local Stryker (`>= 70%` kill rate, `0` `RuntimeError`s), `bench-registry.test.ts` (`83 MUST-MATCH / 25 BEAT / 4 DECLARED-GAP`, `{ verify: 77, bench: 26, report_only: 9 }`), `step-ap242-pmi-brep.test.ts` (`X-04` `[value=...]` `<= 1e-9 mm`, `X-02 <= 1e-6 rel`, `K-08 3×`, `P-13 = 0`), desktop corpora (`X-03 5/5`, `F-02 >= 98.09%`, `X-05 >= 98.20%`, `00000754` refused, `0` leaks), and `node scripts/check-bundle-size.mjs` (`<= 484,500 B` App JS, `3` `.js` assets, WASM unchanged vs 0B) all pass; certified by **both `@jay` and `@hamilton` (`H16-T1`, `H16-T4`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = ∅`), `boundaries.test.ts` passes `5/5`, `git ls-files .corpus-cache/` returns `0`, `0` edits to `booleanFuse`/`#runBooleanOp`/`filletShape`, `packages/interchange/src/3d/index.ts` & `stryker.config.json` & `w11-group-q-tools.test.ts` have zero diffs, and all immutable locks are untouched.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Negative controls prove (a) illegal GD&T frames (`flatness` w/ datum/`Ø`/`MMC`, `runout` w/ `MMC`, forbidden datum `I`/`O`/`Q`, `toleranceMm <= 0`) throw `RangeError`; (b) mutating an exported STEP tolerance by `+0.001 mm` or stripping a `DATUM` causes `compareStepAp242PmiRoundTrip` / `auditStepAp242SemanticPmiText` to fail explicitly; and (c) `horology` `0.0001 mm` (`0.1 µm`) tolerance round-trips with error `<= 1e-9 mm` and `P-13 = 0`.
