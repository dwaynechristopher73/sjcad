# Wave 14 Phase 14A — Track A (`W14-MANUAL-AND-CI-HARDENING`, `feat/wave-14-track-a`) — `OR-18` Manual `v1.2.0` Sync (`41 -> 54` `EQ-*`), `Q-04` `4 -> 5` ESLint Split & `Q-01` `19 -> 26` StrykerJS Rebalance

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical mm precision profiles `horology`/`machining`/`leather`)*
- `docs/decisions/026-wave-14-v1-3-architecture.md` *(§2 two-step `OR-18` sync; §3 canonical `5`-group `LINT_GROUPS` & canonical `26`-shard `Q-01` StrykerJS matrix + `6/6` `testTimeout: 15000` alignment)*
- `docs/research/R17-wave-14-v1-3-scope.md` *(§3.1 exact `13` existing `v1.0.0 -> v1.2.0` `EQ-*` records, 9-chapter updates, & `9` new Chapter 8 root-cause diagnostic rows; §4.1 governing derivations)*
- `docs/analysis/A10-wave-14-p18-ci-budget-and-v1-3-metrology.md` *(§1.4 `+0 B` strict `P-18 <= 492,729 B`; §2.1–2.2 `5`-group ESLint & `26`-shard StrykerJS exact file splits + `6/6` `testTimeout: 15000`; §3.1 shop-physics audit requirements; §4 Brief `H10-T1`, `H10-T2`)*
- `docs/prompts/waves/wave-14/WAVE-14-MANIFEST.md` *(Phase 14A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisite:** Clean `v1.2.0` `main` (`d2cb024`). Runs in parallel with Tracks B and C (100% independent CI).
- **Branch & Worktree:** `feat/wave-14-track-a` (branched off `main`, `workspace: "share"`).
- **Context Budget:** Target `50–62%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `docs/manual/{README,01-platform-architecture-and-precision,02-workbench-and-3d-modeling,03-leathercraft-and-surface-unrolling,04-assemblies-machinery-and-sheet-metal,05-horology-gears-fits-and-kinematics,06-interchange-and-physical-manufacturing,07-cam-toolpaths-simulation-and-posts,08-calibration-accuracy-audit-and-diagnostics}.md`
  - `docs/manual/formula-registry.json` *(`platformVersion: "1.2.0"`, `41 -> 54` `EQ-*` entries covering all `13` existing `v1.0.0 -> v1.2.0` equations — defer `EQ-ASSY-005` & `"1.3.0"` to Phase 14B Track D!)*
  - `packages/app/tests/manual-science-audit.test.ts`
  - `scripts/run-lint.mjs` *(`4 -> 5` canonical groups)*
  - `.github/workflows/mutation.yml` *(`19 -> 26` canonical shards covering all `94` existing `v1.2.0` pure-TS modules)*
  - `scripts/run-mutation-summary.mjs` *(`MUTATION_PACKAGES` updated to canonical `26` shards)*
  - `packages/{kernel,leather,horology,assembly,cam}/vitest.stryker.config.ts` *(`testTimeout: 15000` alignment ONLY — zero `include`/`exclude` changes!)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-a.md`
- **Strictly Forbidden:** `eslint.config.mjs`, `packages/app/tsconfig.json`, `packages/app/knowledge-pack-vite-plugin.ts`, `packages/kernel/{src/**,scripts/**,stryker.config.json}`, `packages/kernel/tests/{bench-*,step-healing.test.ts}`, `packages/assembly/{src/**,tests/**,stryker.config.json}`, `packages/interchange/**`, `packages/leather/{src/**,tests/**,stryker.config.json}`, `packages/horology/{src/**,tests/**,stryker.config.json}`, `packages/cam/{src/**,tests/**,stryker.config.json}`, `packages/app/{src/**,public/**,e2e/**,handson/**}`, `docs/handson/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 026` §2–§3, `R17` §3.1/§4.1, `A10` §2–§4, and disjoint allowlist above, synchronize the Platform & Science Manual (`OR-18`) with all `13` existing `v1.0.0 -> v1.2.0` formula families (`41 -> 54`, `platformVersion: "1.2.0"`), split `Q-04` ESLint from `4 -> 5` canonical parallel groups (`< 12 s` desktop target, exact `489`-file cover), rebalance `Q-01` StrykerJS from `19 -> 26` canonical file-disjoint shards (`94` existing modules), and align all `6/6` `vitest.stryker.config.ts` files to `testTimeout: 15000` — with **`+0 B` strict `P-18` JS delta (`<= 492,729 B`)**, **`+0 B` WASM**, **`dist/sw.js <= 2,717 B`**, and passing **`H10-T1` & `H10-T2`**.

## Technical Specification

1. **`OR-18` Platform & Science Manual Synchronization (`v1.0.0 -> v1.2.0`, `41 -> 54` `EQ-*` Families, `+0 B` `P-18`):**
   - Update `docs/manual/formula-registry.json` (`platformVersion: "1.2.0"`) appending all **`13` verified existing `EQ-*` records** from `R17` §3.1 (`EQ-CORE-006`, `EQ-CORE-007`, `EQ-LEATH-007`, `EQ-LEATH-008`, `EQ-LEATH-009`, `EQ-LEATH-010`, `EQ-LEATH-011`, `EQ-INT-006`, `EQ-INT-007`, `EQ-INT-008`, `EQ-INT-009`, `EQ-CAM-007`, `EQ-CAL-002`). Note `manual-science-audit.test.ts:193-200`: every `benchmarkIds` entry must reference an implemented (non-`DECLARED-GAP`) `ADR 011` metric ID in `getMetricSpec()` (or `[]` when purely `OR-*`). Do **NOT** add `EQ-ASSY-005` in Track A (Track D appends `EQ-ASSY-005` after Track C merges).
   - Synchronize all `9` Markdown chapters (`docs/manual/README.md`, `01`–`08`):
     - `README.md`: update version `v1.0.0 -> v1.2.0`, formula count `41 -> 54`, Worker RPC count `45 -> 51`, and index entries for `OR-14..17`.
     - `01-platform-architecture-and-precision.md`: update Worker RPC table `45 -> 51`, document all `5` `/knowledge/*-v1.json` SW-precached packs, and document `DocumentConfigurationTable` (`EQ-CORE-006`).
     - `02-workbench-and-3d-modeling.md`: document `OR-14` Universal Hover-Help (`607` entries + `29` prefixes = `636`, `F1`/`Shift+?`/`Escape`, `:focus-visible` modality guard, native `title` stashing, `EQ-CORE-007`) and `mold_compensation` (`SOLID -> Mold Comp`).
     - `03-leathercraft-and-surface-unrolling.md`: document `OR-17` `EQ-LEATH-007..011` (dissimilar-modulus $k_{\text{eff}}$, curved $\Delta L$, `1.8%` buckle threshold, raised *bombé* $\Delta W$, `D1`–`D4` belt datums, mating-seam parity $N_A \equiv N_B$, Turk's Head $\gcd(L, B)=1$, spiral lace disc, `DFM-L01..L12` incl. `DFM-L04` PVC/Kydex zero-byte CO₂ ban + chrome-tan HEPA, and distinct `DFM-L01` `2.0 mm` vs `DFM-ST-04` `3.0 mm`).
     - `04-assemblies-machinery-and-sheet-metal.md` & `05-horology-gears-fits-and-kinematics.md`: refresh `v1.2.0` cross-references cleanly (leaving room for Track D's `EQ-ASSY-005` section in Ch. 04).
     - `06-interchange-and-physical-manufacturing.md`: document `OR-16` bidirectional reciprocal $S = 1/(1+\delta)$ / compound chain / Double-Compensation Guard / `ANISOTROPIC_BREP_UNSUPPORTED` (`EQ-INT-006`), 8-layer leather CAM / clicker `0.000 mm` kerf & `20T`/`40T` tonnage bridge / Tajima `.DST` (`EQ-INT-007`), and `OR-15` 2D/3DP/Die/Plotter/DRO/DST verifiers (`EQ-INT-008`), certificates, Saturn 4 Ultra `0.019 mm`, honest `virtual-reference-default` provenance, & `4` calibration coupons (`EQ-INT-009`).
     - `07-cam-toolpaths-simulation-and-posts.md`: document `OR-15` `VM-CNC-01..06` (7 dialects incl. native `G02`/`G03` + Heidenhain arcs, `1e-4`/`1e-3 mm` tip, `0.01°` axis, 4/5-axis tilted holder collision, mandatory Stage B `+50.00 mm` air-cut banner, `EQ-CAM-007`).
     - `08-calibration-accuracy-audit-and-diagnostics.md`: document `EQ-CAL-002` (`materials.compensationOverrides`), update audited count `41 -> 54`, and append all **`9` new shop root-cause rows** from `R17` §3.1.
   - Expand `packages/app/tests/manual-science-audit.test.ts` asserting `registry.formulas.length === 54` (or `>= 54`), `100%` structural integrity + byte-deterministic zero-CDN `dist/manual.html`, AND live quantitative verification of all `13` new `EQ-*` families meeting every `A10` §3.1 & `H10-T2` bound (`S = 1/(1+\delta)` `<= 1e-12` rel, shrink `S>1` / expand `S<1` / stable `S=1`, $S^2$ Double-Compensation Guard blocked, `ANISOTROPIC_BREP_UNSUPPORTED`, `DFM-L04` PVC/Kydex `0`-byte refusal + chrome-tan HEPA, clicker `2000/25.4` tonnage parity `<= 1e-9 tons`, `D1`–`D4` / $N_A \equiv N_B$ / `.DST <= 0.10 mm` / `DFM-L01` `2.0 mm` vs `DFM-ST-04` `3.0 mm`, `VM-CNC` + Stage B `+50 mm` air-cut, Saturn 4 Ultra `0.019 mm` + honest `virtual-reference-default` provenance, and NIST SHA-256 `e3b0c442...`).

2. **`Q-04` ESLint `4 -> 5` Parallel Group Split (`scripts/run-lint.mjs`):**
   - Replace `app` with canonical `app-src` (`['packages/app/src', 'packages/app/pwa-sw-plugin.ts', 'packages/app/occt-wasm-vite-plugin.ts', 'packages/app/three-browser-vite-plugin.ts', '--max-warnings=0']`) and `app-suites` (`['packages/app/tests', 'packages/app/e2e', 'packages/app/handson', 'packages/app/perf', 'packages/app/vite.perf.config.ts', '--max-warnings=0']`), keeping `kernel-and-scripts`, `domain-interchange-leather`, and `domain-horology-asm-cam` identical (`ADR 026` §3.1). Do **NOT** edit `eslint.config.mjs` or `packages/app/tsconfig.json`.
   - Measure 3-run median uncontended wall-clock of `npm run lint` and record it in your session report (target `< 12.0 s`, hard `Q-04` gate `< 15.0 s`).

3. **`Q-01` StrykerJS `19 -> 26` Canonical Shard Rebalance & `6/6` `testTimeout: 15000` Alignment:**
   - Add `testTimeout: 15000` inside `test: { ... }` of `packages/{kernel,leather,horology,assembly,cam}/vitest.stryker.config.ts` (matching `packages/interchange/vitest.stryker.config.ts`, changing ZERO `include`/`exclude` globs).
   - Update `.github/workflows/mutation.yml` (title, `inputs.shard` description, `summarize` job name, and `matrix.include`) and `scripts/run-mutation-summary.mjs` (`MUTATION_PACKAGES`) to the exact canonical **`26` shards** locked in `ADR 026` §3.2 (`94` existing `v1.2.0` files; `assembly-schema-se3` starts with `multi_shard: true` and `src/se3.ts,src/assembly-schema.ts,src/mate-schema.ts`, while `assembly-mate-solver` sets `multi_shard: true` and `src/mate-residuals.ts,src/mate-solver.ts`; only `horology-pure` keeps `multi_shard: false, mutate: ''`).
   - Update `packages/kernel/tests/w11-group-q-tools.test.ts`:
     - Update `LINT_GROUPS` check to `toHaveLength(5)` AND add a programmatic parity test proving the union of `LINT_GROUPS` args visits the exact same file set as `eslint.config.mjs` (`0` omitted files, `0` duplicated files).
     - Update `expectedShards` and `totalConfiguredShards` to **`26`**, update lines `427` & `494` from `'kernel-solver-topo'` to `'kernel-solver-core'`, keep `expect(totalPureModules).toBe(79)` (Phase 2A modules before Track D adds `exploded-view.ts`), add a programmatic check verifying every package's `mutation.yml` shard `mutate` union matches `packages/<pkg>/stryker.config.json::mutate` with **`0` missing files and `0` duplicate files**, AND verify all **`6/6` `vitest.stryker.config.ts`** files declare `testTimeout >= 15000`.

## Non-Goals
- Do not add `EQ-ASSY-005` or bump `formula-registry.json` to `"1.3.0"` (Phase 14B Track D owns both).
- Do not modify `eslint.config.mjs`, `packages/app/tsconfig.json`, `packages/*/stryker.config.json` `thresholds.break`, any `packages/*/src/**` runtime code, or Coordinator-Only docs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run manual:audit
npm run manual:build
time npm run lint
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-a.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H10` `H10-T1`, `H10-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run manual:audit` passes all `54` `EQ-*` families (`platformVersion: "1.2.0"`) with live quantitative assertions meeting every `A10` §3.1 / `H10-T2` bound, `npm run manual:build` produces byte-deterministic zero-CDN `dist/manual.html`, `npm run lint` passes with `0` warnings across `5` groups (`< 15 s`, target `< 12 s`), `npm run verify` & `npm run test:coverage` pass, `node scripts/check-bundle-size.mjs` reports strictly **`+0 B` (`<= 492,729 B`)**, `3` `.js` assets, `4,620,162 B` WASM, and `dist/sw.js <= 2,717 B`, and **both `@jay` and `@hamilton` (`H10-T1`, `H10-T2`)** certify PASS.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track A's allowlist (`A ∩ B = A ∩ C = ∅`), `eslint.config.mjs` and `packages/*/src/**` have zero diffs, and `w11-group-q-tools.test.ts` programmatically proves `0` omitted/duplicated lint files, `0` missing/duplicated Stryker files across all `26` shards, and `6/6` `vitest.stryker.config.ts` `testTimeout >= 15000`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `manual-science-audit.test.ts` exercises live negative-control/boundary traps proving (a) expanding material (`\delta > 0`) scales strictly `< 1.0`, (b) Double-Compensation Guard blocks $S^2$ scaling to `[1, 1, 1]`, (c) `DFM-L04` PVC/Kydex CO₂ laser export emits `0` bytes, and (d) `filterOwnerCalibratedOverlay` / Saturn 4 Ultra preserves honest `virtual-reference-default` provenance and exact `0.019 mm` resolution.
