# Wave 14 Phase 14A — Track C (`W14-EXPLODED-VIEWS-CORE`, `feat/wave-14-track-c`) — Pure-TS Headless Parametric Assembly Exploded Views (`G-11` #2, `EQ-ASSY-005`)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; strict headless kernel/domain separation; canonical mm right-handed Z-up)*
- `docs/decisions/026-wave-14-v1-3-architecture.md` *(§1 `+0 B` unwired in Phase 14A; §5 Non-Destructive Display Isolation invariant & `ExplodedViewSpecV1` contract)*
- `docs/research/R17-wave-14-v1-3-scope.md` *(§3.4 exact TypeScript interfaces, `EQ-ASSY-005` linear/radial/auto-step mathematics, `Float32Array` trace segments)*
- `docs/analysis/A10-wave-14-p18-ci-budget-and-v1-3-metrology.md` *(§1.4 `<= 493,750 B` cap; §2.2 `@sjcad/assembly` tight `+0.50 pp` margin requiring **`>= 65%` per-file Stryker kill rate**; §3.3 Hard Non-Destructive Display Isolation invariant; §4 Brief `H10-T1`, `H10-T4`)*
- `docs/prompts/waves/wave-14/WAVE-14-MANIFEST.md` *(Phase 14A Disjoint File Ownership Matrix: `A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisite:** Clean `v1.2.0` `main` (`d2cb024`). Runs in parallel with Tracks A and B (100% independent CI).
- **Branch & Worktree:** `feat/wave-14-track-c` (branched off `main`, `workspace: "share"`).
- **Context Budget:** Target `42–55%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-c.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/assembly/src/exploded-view.ts` *(new — 100% pure-TS, zero DOM/Three.js/OCCT imports)*
  - `packages/assembly/tests/exploded-view.test.ts` *(new — `>= 92%` V8 line coverage AND **`>= 65%` Stryker kill-rate density**!)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-c.md`
- **Strictly Forbidden:** `packages/assembly/src/{index,assembly-schema}.ts`, `packages/assembly/{stryker.config.json,vitest.stryker.config.ts}`, `packages/{kernel,interchange,leather,horology,cam,app}/**`, `docs/manual/**`, `docs/handson/**`, `scripts/**`, `.github/**`, Coordinator-Only files. *(Phase 14B Track D re-exports `exploded-view.ts` in `packages/assembly/src/index.ts` and wires it into `stryker.config.json`, `vitest.stryker.config.ts`, `mutation.yml`, and `EQ-ASSY-005`!)*

---

## Goal
Based on the architecture, `ADR 026` §5, `R17` §3.4, `A10` §3.3/§4, and disjoint allowlist above, build the 100% pure-TS headless **Parametric Assembly Exploded View Engine** (`packages/assembly/src/exploded-view.ts`) and dense boundary/adversarial test suite (`packages/assembly/tests/exploded-view.test.ts`) proving **non-destructive canonical `SE(3)` isolation** (`0.000000 mm` at `t = 0`, exact $SO(3)$ preservation $\det(R) = +1$, `0` mutation to `AssemblyDocument`, `0.000000` delta on `computeAssemblyMassProperties` / `extractAssemblyBom` / `flattenAssemblyInstances` at `t = 1.0`), **`>= 92%` V8 line coverage**, **`>= 65%` Stryker mutation kill-rate density**, **`+0 B` `P-18` JS**, and passing **`H10-T1` & `H10-T4`**.

## Technical Specification

1. **Exact Public Headless Contract (`packages/assembly/src/exploded-view.ts` — `~250–360 LOC`, 100% Pure-TS):**
   - Import strictly read-only helpers/types: `flattenAssemblyInstances` from `./assembly-dag.js`, `type { AssemblyDocument, FlattenedPartInstance, PartDefinitionId }` from `./assembly-schema.js`, and `type { AffineMatrix3x4, BoundingBox, Vec3 }` from `@sjcad/kernel`. Zero DOM, Three.js, `node:*`, or OCCT imports.
   - Export every symbol referenced by `R17` §3.1 (`EQ-ASSY-005`) & §3.4:
     - `EXPLODED_VIEW_SCHEMA_VERSION = '1.0.0' as const`, `MAX_EXPLODE_STEP_DISTANCE_MM = 5000`
     - Types: `ExplodedViewStepMode` (`'linear' | 'radial'`), `AutoExplodeStrategy` (`'auto' | 'axial-z' | 'radial'`), `ExplodedViewStepV1`, `ExplodedViewSpecV1`, `ExplodedInstancePose`, `EvaluatedExplodedView`, `AutoExplodeOptions`
     - Functions:
       1. `validateExplodedViewSpec(spec: ExplodedViewSpecV1): void` — throws structured `RangeError` on invalid `schemaVersion`, non-finite / out-of-range `factor` (`< 0` or `> 1`), empty `id`/`name`, duplicate step IDs, non-finite / `< 0` / `> 5000` `distanceMm`, zero-length / non-finite `axis`, non-finite `radialOriginMm`, or empty `targetPathKeys`.
       2. `generateAutoExplodedView(doc: AssemblyDocument, partBounds?: Readonly<Record<PartDefinitionId, BoundingBox>>, options?: AutoExplodeOptions): ExplodedViewSpecV1` — deterministic step generator over `flattenAssemblyInstances(doc)` (`anchorGrounded = true` keeps grounded leaves at `[0, 0, 0]`; `spreadFactor = 0.35`, validated finite `> 0` and `<= 5`; supports `'axial-z'` [watch movements / layered leather stacks sorted by world Z], `'radial'` [gearboxes / radial hubs outward from assembly centroid], and `'auto'` [chooses `'axial-z'` when Z-spread dominates or `'radial'` otherwise, with deterministic `pathKey` tie-breaking so two identical calls produce byte-identical specs]).
       3. `evaluateExplodedView(doc: AssemblyDocument, spec: ExplodedViewSpecV1, partBounds?: Readonly<Record<PartDefinitionId, BoundingBox>>): EvaluatedExplodedView` — validates `spec`, reads canonical `flattenAssemblyInstances(doc)` read-only (NEVER mutating `doc`), computes exact per-leaf centroid $c_k = R_k c_{\text{local},k} + p_k$, accumulates $\Delta p_k(t) = t \sum_{s \ni k} d_s \hat{u}_{s,k}$:
          - At `t === 0`, returns exact canonical `worldMatrix3x4` (`deltaTranslationMm = [0, 0, 0]`, `traceSegmentsMm.length === 0`, `maxDisplacementMm === 0`).
          - For `'linear'`: $\hat{u}_{s,k} = a_s / \|a_s\|_2$.
          - For `'radial'`: $r_\perp = (c_k - o_s) - ((c_k - o_s) \cdot \hat{a}_s)\hat{a}_s$; if $\|r_\perp\|_2 > 10^{-9}$, $\hat{u}_{s,k} = r_\perp / \|r_\perp\|_2$, else deterministic fallback along $+\hat{a}_s$.
          - Output `explodedMatrix3x4` copies the exact canonical 3×3 rotation rows `[m0..m2, m4..m6, m8..m10]` untouched (`det(R) = +1`, `R^T R = I` exact) and adds strictly `deltaTranslationMm` to `[m3, m7, m11]`.
          - Packs canonical-to-exploded centroid segments `[c_k, c_k + \Delta p_k(t)]` into `Float32Array` `traceSegmentsMm` (length `6 * movedCount` when `spec.showTraceLines === true`, else `0`), computing `maxDisplacementMm = \max_k \|\Delta p_k(t)\|_2`.
       4. `serializeExplodedViewSpec(spec: ExplodedViewSpecV1): string` & `deserializeExplodedViewSpec(json: string): ExplodedViewSpecV1` — canonical `K-08` sorted-key, `-0`-normalized JSON codec validating round-trip via `validateExplodedViewSpec`.

2. **Mutation-Hardened Pure-TS Test Suite (`packages/assembly/tests/exploded-view.test.ts`):**
   - `@sjcad/assembly` sits at `59.50%` vs locked `59%` break floor (`+0.50 pp` margin!). Therefore `exploded-view.test.ts` MUST kill arithmetic, boundary, sign, condition, and branch mutants aggressively across **every** branch of `exploded-view.ts` (targeting **`>= 65%` Stryker kill rate** and **`>= 92%` V8 line coverage**).
   - Required test cases:
     1. Exact `t = 0` identity (`0.000000 mm` exact `===` against `flattenAssemblyInstances(doc)` canonical `worldMatrix3x4`, `traceSegmentsMm.length === 0`, `maxDisplacementMm === 0`).
     2. Linear (`+X`, `-Z`, non-unit axis normalization), radial (off-axis outward vectors AND on-axis `||r_perp|| <= 1e-9` deterministic $+\hat{a}_s$ fallback), multi-step cumulative displacement, fractional `t = 0.25 / 0.5 / 1.0` linearity (`<= 1e-12 mm`), and `showTraceLines: false` vs `true` (`Float32Array` exact segment endpoints `<= 1e-5 mm`).
     3. Exact $SO(3)$ orientation preservation on rotated child instances (`R^T R = I`, `det(R) = +1` to `<= 1e-12`).
     4. `generateAutoExplodedView` across `'axial-z'`, `'radial'`, and `'auto'` with `anchorGrounded: true` vs `false`, custom `partBounds`, single-part / empty-visible-part edge cases, and determinism (two consecutive calls strictly `toEqual`).
     5. **Adversarial Non-Destructive Zero-Leakage Proof (`H10-T4`):** Deep-freeze (`Object.freeze` recursively) an `AssemblyDocument` with rotated/translated parts, evaluate `evaluateExplodedView(frozenDoc, specAtFactor1)` (`t = 1.0`), and assert: (a) zero throws / zero mutation to `frozenDoc`, (b) `serializeAssemblyDocument(frozenDoc)` is byte-identical before vs after, (c) `computeAssemblyMassProperties(frozenDoc, ...)` (`A-06` mass/CoM/Steiner inertia) has **`0.000000` delta**, (d) `extractAssemblyBom(frozenDoc, ...)` (`A-07`) has **`0` delta**, and (e) `flattenAssemblyInstances(frozenDoc)` returns identical canonical poses for interference checks (`A-05`).
     6. Full validation negative controls: `NaN`, `Infinity`, `factor = -0.01`, `factor = 1.01`, `distanceMm = -1`, `distanceMm = 5000.1`, zero-vector `axis = [0, 0, 0]`, duplicate step IDs, empty `targetPathKeys`, wrong `schemaVersion`, malformed JSON in `deserializeExplodedViewSpec`, and canonical `serializeExplodedViewSpec` round-trip (`-0 -> 0`).

## Non-Goals
- Do not edit `packages/assembly/src/index.ts`, `packages/assembly/src/assembly-schema.ts`, `packages/assembly/stryker.config.json`, `packages/assembly/vitest.stryker.config.ts`, or any file outside `packages/assembly/{src,tests}/exploded-view.*` (Track D integrates exports, StrykerJS, Worker RPC, and UI).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-c.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H10` `H10-T1`, `H10-T4` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `packages/assembly/tests/exploded-view.test.ts`, `npm run verify`, and `npm run test:coverage` (`>= 92%` lines on `exploded-view.ts`) pass with `0` warnings; `t = 0` matches canonical `worldMatrix3x4` to `0.000000 mm`, linear/radial offsets & trace segments match closed-form math to `<= 1e-12 mm` (Float32 traces `<= 1e-5 mm`), `node scripts/check-bundle-size.mjs` holds **`<= 493,750 B`** (`+0 B` unwired, `3` `.js` assets, `4,620,162 B` WASM), and **both `@jay` and `@hamilton` (`H10-T1`, `H10-T4`)** certify PASS.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` contains ONLY `packages/assembly/src/exploded-view.ts`, `packages/assembly/tests/exploded-view.test.ts`, and Track C's session report (`A ∩ C = B ∩ C = ∅`), and `boundaries.test.ts` passes `5/5` (`0` DOM/Three.js/OCCT/`node:*` imports).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Adversarial tests prove (a) evaluating a deeply `Object.freeze`-locked `AssemblyDocument` at `factor = 1.0` produces `0` mutation and `0.000000` delta across `computeAssemblyMassProperties`, `extractAssemblyBom`, and `flattenAssemblyInstances`; (b) `factor = NaN / -0.01 / 1.01`, `distanceMm = -1 / 5001`, and `axis = [0, 0, 0]` throw `RangeError`; and (c) radial evaluation on an instance lying directly on the radial axis falls back deterministically along $+\hat{a}_s$ without `NaN`.
