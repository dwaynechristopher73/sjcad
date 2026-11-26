# Wave 2 — Track A (`M3.4b`): User Parameters, Equations & Timeline Feature Reorder

## Context
Read these files first before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: canonical `mm`, 3 precision profiles, deterministic undo/redo, strict headless kernel separation)
- `docs/architecture/OWNER-INPUTS.md` §3.2 & §7 (`OR-05` parameter-driven product families for `LG-1` belt sizing US `26–60 in` / EU `70–130 cm`)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `F-07`, `F-08`, `F-09`, `E-04`, `P-03`, `P-04`, `P-05`, `P-13`, `P-16`, Gaps `G-02` & `G-12` part 2)
- `docs/decisions/012-multi-team-wave-architecture.md` & `docs/prompts/waves/wave-2/WAVE-2-MANIFEST.md`
- `docs/decisions/013-test-strength-gates.md` (ESLint `Q-04` zero-warning rule, `P-03 <= 50 ms` preservation)
- Existing document seams:
  - `packages/kernel/src/document/feature-schema.ts` (`CURRENT_DOCUMENT_SCHEMA_VERSION`, `DocumentState`, `DocumentCommand`, `FeatureNode`, `normalize*Params`)
  - `packages/kernel/src/document/document-session.ts` (`getDirectFeatureDependencies`, `#getBodyTopology`, `#getBodyMesh`, `execute`, `#suppressedByDep`, `rollbackFeatureId`)
  - `packages/kernel/src/document/document-persistence.ts` (`serializeDocument`, `deserializeDocument`, `migrateDocumentPayload`, `DocumentMigrationError`)
  - `packages/kernel/tests/document-session.test.ts`, `packages/kernel/tests/bench-group-e-persist.test.ts`, `packages/kernel/tests/bench-group-f.test.ts`

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-2-track-a` (inside Swarm `workspace: "share"` or `../sjcad-wave-2-track-a`).
- **Slice Class:** `kernel-only` (`Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/kernel/src/parameters/**` (create subpath barrel `packages/kernel/src/parameters/index.ts`)
  - `packages/kernel/src/document/**`
  - `packages/kernel/tests/parameters-*.test.ts`
  - `packages/kernel/tests/timeline-reorder.test.ts`
  - `packages/kernel/tests/bench-group-f-m3-4b.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-a.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 2 tracks — do not modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts`, `packages/leather/src/index.ts` *(Coordinator wires root re-exports in `chore/wave-2-close`; track tests import from `../src/parameters/index.js` and `../src/document/...`)*
  - `packages/kernel/src/sketch/sketch-schema.ts`, `packages/kernel/src/sketch/sketch-modify.ts`, `packages/kernel/src/sketch/profile-extractor.ts`, `packages/kernel/src/sketch/solver/**`, `packages/kernel/src/sketch/sketch-project-text.ts`
  - `packages/kernel/src/port/**`, `packages/kernel/src/adapter/**`, `packages/kernel/src/features/**`, `packages/kernel/src/bench/**`, `packages/kernel/tests/boundaries.test.ts`, `packages/kernel/package.json`
  - `packages/leather/**`, `packages/interchange/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`
  - `docs/handson/**`
  - Root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal
Based on the architecture and ownership boundaries above, implement `M3.4b` inside `packages/kernel/src/parameters/` and `packages/kernel/src/document/`: a zero-dependency headless user-parameter & equation evaluator with structural cycle detection (`F-09`, `G-02`, `OR-05` foundation) wired into `DocumentSession` and backward-compatible `.sjcad.json` persistence (`E-04`), plus dependency-safe timeline feature reordering (`G-12` part 2) — while preserving `PERF-1b`'s lazy `#getBodyTopology`/`#getBodyMesh` caching, `F-07`/`F-08` determinism, `P-13` zero leaks, and full `@sjcad/app` typecheck compatibility.

## Technical Specification

1. **Pure-TS Parameter & Equation Engine (`packages/kernel/src/parameters/**` — `F-09`, `G-02`):**
   - Author a clean recursive-descent lexer/parser/AST evaluator with **zero `eval` / `new Function`** and **zero external npm dependencies** (export cleanly via `packages/kernel/src/parameters/index.ts`):
     - **Syntax & Operators:** Numeric literals, identifiers (`[A-Za-z_][A-Za-z0-9_]*`), unary `+`/`-`, binary `+`, `-`, `*`, `/` (reject zero divisor), right-associative `^`, parentheses, and comma-separated function calls (`abs`, `min`, `max`, `sqrt`, `sin`, `cos`, `tan`, `asin`, `acos`, `atan`, `atan2`, `floor`, `ceil`, `round`), plus built-in constants `pi` and `e`.
     - **Unit Normalization:** Support inline numeric unit suffixes (`mm`, `cm`, `m`, `in`, `um`, `deg`, `rad`) normalized deterministically to canonical kernel `mm` (length) and `rad` (angle), tracking dimensional kind (`'length' | 'angle' | 'scalar'`) so incompatible additions (`10 mm + 45 deg`) fail explicitly with `UNIT_MISMATCH`.
     - **Typed Diagnostics (`ParameterError`):** Raise structured errors with typed codes: `'INVALID_NAME'`, `'DUPLICATE_NAME'`, `'INVALID_SYNTAX'`, `'UNKNOWN_PARAMETER'`, `'CYCLIC_REFERENCE'` (carrying `cyclePath: readonly string[]`, e.g. `['a', 'b', 'a']`), `'UNIT_MISMATCH'`, `'DIVIDE_BY_ZERO'`, `'NON_FINITE_RESULT'`.
     - **DAG Resolution (`evaluateParameterTable`):** Extract identifier dependencies statically from ASTs, topologically sort parameters, detect direct/indirect/self cycles structurally before numeric evaluation, and return `{ values: Readonly<Record<string, EvaluatedParameter>>; evaluationOrder: readonly string[] }`.

2. **Document Parameter Integration & `OR-05` Family Sizing (`packages/kernel/src/document/**` — `F-09`, `OR-05`, `E-04`):**
   - Extend `DocumentState` in `feature-schema.ts` with optional backward-compatible fields (keeping `CURRENT_DOCUMENT_SCHEMA_VERSION = 1` and existing `SketchFeatureParams = SketchData` untouched so `packages/app` and existing `bench-group-e-persist.test.ts` fixtures remain 100% type- and runtime-compatible):
     - `readonly parameters?: readonly UserParameterSpec[] | undefined` (stored deterministically sorted or in stable user order, normalized with zero volatile fields).
     - `readonly parameterBindings?: readonly FeatureParameterBinding[] | undefined` mapping `(featureId, targetPath, expression)` onto numeric feature fields (e.g. `width`, `depth`, `height`, `radius`, `extent.distance`, `angleRad`, `thickness`, `spacing1`, `count1`, `sketch.constraint.<constraintId>.value`).
   - Add serializable undo/redo commands to `DocumentCommand`:
     - `'SET_PARAMETER'` (create or update a `UserParameterSpec`; rejects cycles/syntax/unknown refs atomically before mutating state),
     - `'DELETE_PARAMETER'` (rejects if still referenced by another parameter or active `parameterBindings` unless explicitly unbound, returning typed `ParameterError`),
     - `'SET_FEATURE_PARAMETER_BINDING'` & `'CLEAR_FEATURE_PARAMETER_BINDING'`.
   - In `DocumentSession`, resolve parameter expressions into effective normalized feature params prior to computing per-feature parameter signatures:
     - When an upstream parameter changes, only features whose resolved numeric values changed invalidate their B-Rep cache; untouched features keep their warm cache entries.
     - **Preserve `PERF-1b` Lazy Caches:** Keep `#getBodyTopology(cached)` and `#getBodyMesh(cached, options)` strictly lazy and preserve `cloneMeshWithFaces` buffer isolation so `P-03 <= 50 ms`, `P-04 <= 3 s`, `P-05 <= 100 ms`, and `P-16 <= 50 ms` do not regress.
   - **Backward-Compatible Persistence (`document-persistence.ts` — `E-04`):**
     - `v0` and `v1` serialized `.sjcad.json` documents without `parameters` or `parameterBindings` must deserialize cleanly without migration breakage.
     - Round-tripping documents with parameters and bindings produces deterministic canonical JSON (`serializeDocument` byte-identical across repeated calls) and rejects corrupted/cyclic parameter payloads with `DocumentMigrationError('INVALID_SCHEMA', ...)`.
   - **`OR-05` Product-Family Sizing Verification (`LG-1` foundation):** Demonstrate in `bench-group-f-m3-4b.test.ts` that a single parametric strap/belt model driven by `waistSizeIn`, `strapWidthMm`, `thicknessMm`, and `holePitchMm` updates resolved sketch dimensions, feature extents, and B-Rep solid volume accurately across US `26–60 in` / EU `70–130 cm` sizes by updating parameters alone.

3. **Dependency-Safe Timeline Feature Reorder (`packages/kernel/src/document/**` — `G-12` part 2, `F-07`, `F-08`):**
   - Add `{ readonly type: 'REORDER_FEATURE'; readonly featureId: FeatureId; readonly targetIndex: number }` to `DocumentCommand`, plus pure helper `validateFeatureReorder(features, featureId, targetIndex)` exported from `packages/kernel/src/document/document-session.ts` (or a sibling module in `document/`).
   - **Dependency Safety Contract:** Reuse `getDirectFeatureDependencies(feature)` (and compute upstream/downstream closure) to enforce that after moving `featureId` to `targetIndex`:
     1. Every upstream dependency of `featureId` remains strictly at an index `< targetIndex`, and
     2. Every downstream dependent of `featureId` remains strictly at an index `> targetIndex`.
   - Reject out-of-bounds indices, unknown `featureId`, or dependency violations with a typed `TimelineReorderError` (`'UNKNOWN_FEATURE' | 'INVALID_TARGET_INDEX' | 'DEPENDENCY_ORDER_VIOLATION'`, carrying `blockingFeatureIds: readonly FeatureId[]`) **without mutating `DocumentState` or corrupting the undo stack**.
   - Reordering an independent feature (or moving within its valid `(maxUpstreamIdx + 1) .. (minDownstreamIdx - 1)` window) must:
     - Update `features` order deterministically,
     - Preserve `rollbackFeatureId` and `suppressed` / `#suppressedByDep` invariants (recomputing dependency suppression cleanly),
     - Support multi-step `undo()` / `redo()` restoring exact prior order and geometry hashes (`F-07`), and
     - Match a fresh `DocumentSession` rebuilt from scratch (`F-08`).

## Non-Goals
- Do not build parameter-table or drag-reorder UI components in `packages/app/**` (deferred to UI integration after Wave 2).
- Do not modify `packages/kernel/src/index.ts`, `packages/kernel/src/port/**`, `packages/kernel/src/adapter/**`, or `packages/kernel/src/sketch/**`.
- Do not widen `SketchFeatureParams` to `ExtendedSketchData` in this track (would break `packages/app` typecheck while Track C is isolated; handled in `chore/wave-2-close`).
- Do not implement multi-configuration design tables (`G-11` remains `DECLARED-GAP`).

## Verification Protocol
- Author comprehensive Vitest suites inside your Owned Allowlist:
  - `packages/kernel/tests/parameters-evaluator.test.ts` (parser, units, math functions, cycle paths, diagnostics, fuzz/edge expressions).
  - `packages/kernel/tests/timeline-reorder.test.ts` (valid/invalid reorders across primitives, sketches, datums, extrudes, fillets, patterns, rollback + suppress interaction, undo/redo, fresh rebuild equivalence).
  - `packages/kernel/tests/bench-group-f-m3-4b.test.ts` with test names starting with `F-09` (parameters/equations driving sketch & solid features + cyclic reference rejection + `OR-05` belt-family sizing sweep + `E-04` v0/v1 persistence round-trip + `P-13` `getActiveShapeCount() === 0 && getWasmShapeCount() === 0`).
- Run full headless checks and verify zero forbidden edits:
  ```bash
  npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
  git diff --name-only main..HEAD
  ```
- **70% Context Ceiling:** If approaching ~70% context before full completion, stop starting new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-2-track-a`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-a.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop cleanly.

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass with `0` errors, `0` warnings, and `0` skipped tests; `F-09` tests prove user parameters & equations (with `mm`/`in`/`deg`/`rad` units) drive sketch dimensions and solid feature parameters with closed-form B-Rep volume accuracy (`<= 1e-7` rel), `OR-05` belt-family size sweeps succeed from a single document, and valid `REORDER_FEATURE` operations pass `F-07` undo/redo and `F-08` clean-rebuild equivalence with `P-13` `0` JS/WASM shape leaks.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** Existing `document-session.test.ts`, `bench-group-e-persist.test.ts` (`v0`/`v1` fixtures), `bench-group-f.test.ts`, `boundaries.test.ts`, and `packages/app` unit tests pass with `0` regressions, `#getBodyTopology`/`#getBodyMesh` lazy caches remain intact, and `git diff --name-only main..HEAD` touches only Track A's Owned Allowlist (zero Forbidden Shared Files).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Direct/indirect cyclic parameter definitions (`a = b + 1`, `b = a + 1`), unit mismatches (`10 mm + 30 deg`), division by zero, deleting a referenced parameter, and illegal `REORDER_FEATURE` moves (moving a feature before its upstream parent or after a downstream dependent) each throw their typed `ParameterError` / `TimelineReorderError` with explicit cycle/blocking IDs while leaving `DocumentState` and undo history completely uncorrupted.
