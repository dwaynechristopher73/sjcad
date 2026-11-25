# SJ Cad — Kernel Mutation Baseline & Surviving Mutant Triage (`Q-01`, ADR 013 §1)

> **Governance (ADR 013 §1 & Owner Q3/Q4):** Mutation testing runs via `npm run test:mutation` (StrykerJS `@stryker-mutator/core@10.1.1`, `@stryker-mutator/vitest-runner@10.1.1`, `@stryker-mutator/typescript-checker@10.1.1`, `vitest@4.1.12`) in `.github/workflows/mutation.yml` (nightly `0 6 * * *` UTC, `workflow_dispatch`, and milestone close-out). Phase 1 mutates all 12 pure-TS non-`occt-wasm` kernel modules; `src/adapter/occt-wasm-kernel.ts` is deferred to Phase 2. `thresholds.break` is locked to the real measured integer floor (**`58%`**) and ratchets upward only.

---

## 1. Recorded Phase 1 Baseline (`2026-11-24`, Commit `de40da0`)

- **Machine-Readable Artifact:** [`2026-11-24-de40da0-kernel-pure.json`](./2026-11-24-de40da0-kernel-pure.json)
- **Locked `thresholds.break` (`packages/kernel/stryker.config.json`):** **`58`** (floored from measured **`58.50%`**)
- **Runtime (`desktop`, `--concurrency 24`, `vitest.stryker.config.ts`):** `19m 59s` (`11,163` total mutants; `3,363` filtered statically by `@stryker-mutator/typescript-checker`)
- **Pre-Hardening vs. Post-Hardening Lift (Zero `packages/kernel/src/` Edits):**
  - **Overall Mutation Score:** `43.78%` (`f93cfe0`) -> **`58.50%`** (`de40da0`, **`+14.72%`**)
  - **Covered Mutation Score:** `53.67%` -> **`64.11%`** (**`+10.44%`**)
  - **Killed + Timeout (Detected):** `3,415` (`3,240` killed + `175` timeout) -> **`4,563`** (`4,389` killed + `174` timeout, **`+1,148`**)
  - **Survived:** `2,948` -> **`2,554`** (`-394`)
  - **NoCoverage:** `1,437` -> **`683`** (`-754`, cut by `52.5%`)

| File | Pre-Hardening (`f93cfe0`) | Post-Hardening (`de40da0`) | Covered Score | Killed | Timeout | Survived | NoCov | CompileErr |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `src/precision/precision-profile.ts` | 68.52% | **98.15%** | 98.15% | 53 | 0 | 1 | 0 | 28 |
| `src/document/document-persistence.ts` | 23.13% | **98.10%** | 98.10% | 877 | 1 | 17 | 0 | 591 |
| `src/document/feature-registry.ts` | 75.19% | **94.74%** | 94.74% | 126 | 0 | 7 | 0 | 49 |
| `src/datum/datum-geometry.ts` | 35.56% | **93.33%** | 93.33% | 126 | 0 | 9 | 0 | 39 |
| `src/topology/topology-naming.ts` | 31.66% | **74.85%** | 75.40% | 598 | 12 | 199 | 6 | 204 |
| `src/sketch/solver/constraints.ts` | 62.91% | **62.91%** | 68.30% | 611 | 3 | 285 | 77 | 280 |
| `src/sketch/profile-extractor.ts` | 52.99% | **52.99%** | 56.08% | 614 | 32 | 506 | 67 | 344 |
| `src/document/document-session.ts` | 51.58% | **50.81%** | 58.99% | 591 | 3 | 413 | 162 | 1188 |
| `src/sketch/solver/linear-algebra.ts` | 48.77% | **48.77%** | 58.20% | 239 | 59 | 214 | 99 | 18 |
| `src/sketch/solver/dogleg-solver.ts` | 37.20% | **37.20%** | 42.31% | 302 | 64 | 499 | 119 | 125 |
| `src/document/feature-schema.ts` | 29.42% | **31.15%** | 38.41% | 252 | 0 | 404 | 153 | 497 |
| **All Phase 1 Files (12 files)** | **43.78%** | **58.50%** | **64.11%** | **4389** | **174** | **2554** | **683** | **3363** |

*Note: `src/sketch/solver/sketch-solver.ts` is a type/re-export module with 0 executable mutants.*

---

## 2. Real Product Defect Discovered During `HARDEN-1` (ADR 013 Defect-Discovery Rule)

Per the ADR `013` Defect-Discovery Rule, `HARDEN-1` made **zero runtime edits** to `packages/kernel/src/**` and did **not** weaken assertions. This defect is logged here and in `docs/handoffs/sessions/2026-11-24-harden-1.md` for `@planner` to schedule a dedicated fix slice.

### Defect #1: Sparse-Array `.map()` Drops Fallback Face Tags in `topology-naming.ts`
- **Status:** **RESOLVED in `HARDEN-FIX-1`** (`feat/harden-fix-1-defects-1-to-4`): replaced `new Array<string | undefined>(len)` with `.fill(undefined)` at all 4 builder allocation sites and added 1-untagged & 2+-untagged regression tests for all 4 builders in `packages/kernel/tests/topology-naming.test.ts`.
- **Severity:** High (violates `readonly string[]` contract on `TopologyTagTable.faceTags`; accounts for all `6` remaining `NoCoverage` mutants in `topology-naming.ts`)
- **Locations (`packages/kernel/src/topology/topology-naming.ts`):**
  1. `buildSweepTopologyTags`: L350 (`new Array<string | undefined>(faces.length)`) + L378 (`rawFaceTags.map((tag, idx) => tag ?? ...)`)
  2. `buildLoftTopologyTags`: L448 + L489
  3. `buildPathSweepTopologyTags`: L508 + L556
  4. `propagateTopologyTags`: L597 + L736
- **Root Cause:** `new Array<string | undefined>(len)` allocates a sparse array with empty holes (without `.fill(undefined)`). `Array.prototype.map` skips empty slots without invoking the callback, so any face not explicitly assigned an earlier tag never receives its fallback tag:
  - **1 untagged face:** `faceTags[idx]` remains `undefined` (violating `readonly string[]`; e.g., `buildSweepTopologyTags` returned `[undefined]` instead of `['ext1:sweepFace:0']`).
  - **2+ untagged faces:** `finalizeUniqueFaceTags` groups all empty holes under key `undefined` and emits `'undefined#split0'`, `'undefined#split1'`, ... (e.g., `propagateTopologyTags` returned `['undefined#split0', 'undefined#split1']` instead of `['op1:shell:face:0', 'op1:shell:face:1']`).
- **Fix Direction (Dedicated Fix Slice):** Replace `new Array<string | undefined>(len)` with `new Array<string | undefined>(len).fill(undefined)` at all 4 allocation sites and add regression tests for 1-untagged and 2+-untagged faces in all 4 builders.
- **Standalone Repro:**
  ```ts
  const faces = [
    { faceIndex: 0, surfaceKind: 'plane', normal: [0, 0, 1] as const, centroid: [0, 0, 0] as const, area: 10 },
    { faceIndex: 1, surfaceKind: 'plane', normal: [0, 0, -1] as const, centroid: [1, 0, 0] as const, area: 10 },
  ];
  const emptyEvo = {
    resultFaceCount: 2, resultEdgeCount: 0,
    modifiedIndexed: [], generatedIndexed: [], deletedIndexed: [],
    edgeModifiedIndexed: [], edgeGeneratedIndexed: [], edgeDeletedIndexed: [],
    firstShapeIndexed: [], lastShapeIndexed: [], spineGeneratedIndexed: [],
  };
  // Actual: [undefined] — Expected: ['ext1:sweepFace:0']
  buildSweepTopologyTags('ext1', 'sk1', [], emptyEvo, faces.slice(0, 1), []).faceTags;
  // Actual: ['undefined#split0', 'undefined#split1'] — Expected: ['op1:shell:face:0', 'op1:shell:face:1']
  propagateTopologyTags('op1', 'shell', [], emptyEvo, faces, []).faceTags;
  ```

---

## 3. Disposition of Remaining Survivors in Hardened Modules (`> 93%`)

### `src/precision/precision-profile.ts` (`98.15%` — 1 survivor, 0 noCov)
| File:Line | Mutator | Replacement | Disposition & Rationale |
| :--- | :--- | :--- | :--- |
| `src/precision/precision-profile.ts:203` | `UnaryOperator` | `Object.is(rounded, +0) ? 0 : rounded` | **Equivalent mutant:** `(-0).toFixed(d)` already produces `"0"`/`"0.00"` in IEEE-754/ECMA-262 when `rounded === -0`, and `0 === +0`; both branches return an identical string after `.toFixed(resolvedDecimals)`. |

### `src/datum/datum-geometry.ts` (`93.33%` — 9 survivors, 0 noCov)
| File:Line | Mutator | Replacement | Disposition & Rationale |
| :--- | :--- | :--- | :--- |
| `src/datum/datum-geometry.ts:129, 136, 139, 203, 204, 205, 227, 286` (8 mutants) | `StringLiteral` | `""` label arg to internal `normalizeUnit(...)` | **Unreachable defensive invariant guard:** Every caller validates non-zero vector length or orthogonality immediately prior to calling internal `normalizeUnit(label, v)`; its error path is unreachable at these 8 call sites, so the error label string is never observed. |
| `src/datum/datum-geometry.ts:279` | `EqualityOperator` | `Math.abs(dot) > 1 - 1e-9` (from `>=`) | **Boundary equivalent within float tolerance:** Exact floating-point equality `|dot| === 1 - 1e-9` is measure-zero on IEEE-754 unit-vector dot products; parallel and near-parallel inputs (`|dot| > 1 - 1e-9` and `|dot| < 1 - 1e-9`) are both covered. |

### `src/document/feature-registry.ts` (`94.74%` — 7 survivors, 0 noCov)
| File:Line | Mutator | Replacement | Disposition & Rationale |
| :--- | :--- | :--- | :--- |
| `src/document/feature-registry.ts:111` (2 mutants) | `ConditionalExpression` / `EqualityOperator` | `true` / `namespace.length >= 0` | **Redundant guard:** Preceding regex check already enforces `^[a-z][a-z0-9-]*$` (non-empty lowercase identifier), making `namespace.length > 0` statically implied. |
| `src/document/feature-registry.ts:291` (5 mutants) | `ConditionalExpression` / `EqualityOperator` | Variations of `a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0` | **Unique-key comparator:** `FeatureExtensionRegistry` enforces unique `kind` keys on registration (`a.kind === b.kind` is impossible for distinct entries), so `<` vs `<=` and the `: 0` tie branch are never observed for distinct registered entries. |

### `src/document/document-persistence.ts` (`98.10%` — 17 survivors, 0 noCov)
| File:Line | Mutator | Replacement | Disposition & Rationale |
| :--- | :--- | :--- | :--- |
| `src/document/document-persistence.ts:228, 264, 352, 376, 431, 486` (6 mutants) | `ConditionalExpression` | `false` on `typeof x['kind'] !== 'string'` | **Redundant pre-check:** The immediately following `switch (x['kind'])` throws in `default:` for any non-string `kind`, producing the same rejection error contract. |
| `src/document/document-persistence.ts:323, 401, 599` (3 mutants) | `ConditionalExpression` | `true` on `!== undefined` guard | **Deferred to follow-up test:** Optional `joinType` / `operation` / `suppressed` fields omitted (`undefined`) can be explicitly exercised with default-value round-trip assertions. |
| `src/document/document-persistence.ts:840` (2 mutants) | `ConditionalExpression` / `LogicalOperator` | `!isNonNegativeInt(schemaVersion)` branch | **Redundant pre-check:** `expectedVersion` is always a positive integer (`>= 1`), so `schemaVersion !== expectedVersion` already rejects non-integers and negative numbers. |
| `src/document/document-persistence.ts:940, 943` (2 mutants) | `ConditionalExpression` / `StringLiteral` | `v0 -> v1` legacy `suppressed` default / fallback | **Open follow-up:** Add explicit `v0` feature with pre-existing `suppressed: true` vs omitted `suppressed` assertion. |
| `src/document/document-persistence.ts:1114, 1115, 1125` (4 mutants) | `ConditionalExpression` / `BlockStatement` / `UnaryOperator` | `-0` normalization & `entry !== undefined` in canonical JSON | **Equivalent / defensive:** `JSON.stringify(-0)` already emits `"0"` in JS; `Object.is(value, -0)` protects internal canonicalization invariants. |

---

## 4. Open Surviving-Mutant Backlog (Prioritized for Follow-Up & Milestone Close-Out)

The remaining Phase 1 modules account for the majority of the `2,554` surviving / `683` uncovered mutants and are tracked for progressive ratcheting during upcoming slices (`PERF-1a` for solver, `PERF-1b` for session, and milestone close-out hardening):

1. **`src/document/feature-schema.ts` (`31.15%`, `404` survived, `153` noCov):**
   - Top clusters: L1630 (`11` — 2D linear pattern `direction2`/`spacing2` bounds), L1301 (`9` — revolve `angleRad` bounds), L1712 (`9` — circular pattern `count` `2..200` bounds), L1647 (`8` — `spacing2 <= 0`), L1089 (`8` — variable-radius fillet bounds), L1622 (`6` — `totalInstances` `2..200`). Pure-TS validation tests can lift this module from `31%` -> `> 90%` in milliseconds.
2. **`src/sketch/solver/dogleg-solver.ts` (`37.20%`, `499` survived, `119` noCov) & `linear-algebra.ts` (`48.77%`, `214` survived, `99` noCov) & `constraints.ts` (`62.91%`, `285` survived, `77` noCov):**
   - Top clusters: `dogleg-solver.ts` L361 (`10` — dogleg quadratic `tau`), L390 (`10` — trust-region gain ratio `rho`), L371 (`10` — convergence step/grad tolerance), L1034/L1045 (`13` — conflict/left-nullspace diagnostics); `linear-algebra.ts` L524 (`8` — Cholesky/rank-deficient fallback), L454 (`6` — back-substitution), L45/L121–125 (`20` — nullspace/orthonormal basis completion).
   - **Note:** `PERF-1a` will introduce the sparse/WASM linear solver (`S-05`) and `HARDEN-3` will add fresh-seed `fast-check` property tests targeting `sketch/solver/**`; re-run Stryker after both to ratchet `thresholds.break` upward.
3. **`src/document/document-session.ts` (`50.81%`, `413` survived, `162` noCov):**
   - Top clusters: L2329 (`7` — incremental body cache invalidation), L1871/L1876/L1881 (`15` — active/inactive dependency filtering under suppress & rollback), L926 (`5` — cut/intersect entry padding), L158 (`5` — degenerate vector guard).
4. **`src/sketch/profile-extractor.ts` (`52.99%`, `506` survived, `67` noCov):**
   - Top clusters: L222 (`18` — segment-segment intersection parameter tolerance bounds), L597 (`14` — point-in-polygon ray-casting edge cases), L583 (`11` — arc sweep interior test), L299 (`11` — circle-circle tangent/intersect tolerance), L196 (`10` — arc split parameter bounds).
5. **`src/topology/topology-naming.ts` (`74.85%`, `199` survived, `6` noCov):**
   - All `6` `noCov` mutants map directly to **Defect #1** above; top remaining surviving clusters are L637/L479 (`13` — `TOP_ABS_FACE` target guards), L804 (`6` — tag/face length mismatch loop bound), L723 (`5` — geometric fallback `dist`/`relArea` thresholds), L769/L775 (`10` — tag stripping helpers).
