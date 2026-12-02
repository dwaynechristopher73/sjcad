# ADR 026: Wave 14 (`v1.3.0`) Architecture — Platform & Science Manual Synchronization (`OR-18`), CI Tooling Hardening (`Q-04`/`Q-01`), Next-Tier Corpus Remediation (`F-02`/`X-05`), and Non-Destructive Parametric Assembly Exploded Views (`G-11` #2)

- **Status:** Accepted (Unified Wave 14 Architecture Baseline)
- **Date:** 2026-12-02
- **Milestone:** Wave 14 (`v1.3.0`: Direct Phase 14A `W14-MANUAL-AND-CI-HARDENING` || `W14-CORPUS-REMEDIATION` || `W14-EXPLODED-VIEWS-CORE` -> Phase 14B `W14-APP-INTEGRATION` -> Stage Close `chore/wave-14-close` -> tag `v1.3.0`)
- **Depends On:** [ADR 009](./009-live-browser-and-ci-verification.md), [ADR 011](./011-competitive-benchmarks-and-parity-gates.md), [ADR 012](./012-multi-team-wave-architecture.md), [ADR 013](./013-test-strength-gates.md), [ADR 020](./020-wave-10-golden-projects-configurations-and-s06.md), [ADR 021](./021-wave-11-scorecard-closure-and-v1-ga.md), [ADR 022](./022-wave-12-v1-1-architecture.md), [ADR 023](./023-subagent-execution-and-task-compliance-monitor.md), [ADR 024](./024-platform-science-manual-and-calculation-audit.md), [ADR 025](./025-wave-13-v1-2-architecture.md)
- **Grounded In:**
  - [R17-wave-14-v1-3-scope.md](../research/R17-wave-14-v1-3-scope.md) (`@franklin`: `OR-18` `41 -> 55` `EQ-*` registry & 9-chapter synchronization, `Q-04` `4 -> 5` ESLint split, `Q-01` `19 -> 26` StrykerJS rebalance, empirical `F-02` solitary slit-bridge + Tarjan bridge-line multi-hole root causes & `X-05` face-count-bounded healing + Stage 4 `sew()` + tiered `tessellateRelative`, and `G-11` #2 `ExplodedViewSpecV1` headless/app design)
  - [A10-wave-14-p18-ci-budget-and-v1-3-metrology.md](../analysis/A10-wave-14-p18-ci-budget-and-v1-3-metrology.md) (`@hamilton`: forensic `P-18` audit locking `NO MANDATORY STAGE 0 RECLAMATION REQUIRED` with in-track `W14-S1`/`W14-S2` offset in Phase 14B holding `<= 495,000 B`, `Q-04` 5-group RAM/CI budget, `6/6` `vitest.stryker.config.ts` `testTimeout: 15000` alignment, `26`-shard CI economics, Non-Destructive Display Isolation invariant for `G-11` #2, and mandatory Brief `H10` `H10-T1..H10-T6` per-PR veto gate)
- **Immutable Locks:** `docs/architecture/NORTH-STAR.md` remains **100% immutable**. `scripts/check-bundle-size.mjs` (`DEFAULT_JS_LIMIT_BYTES = 500_000`, `DEFAULT_WASM_LIMIT_BYTES = 5_000_000`, static Brotli `q=11` summing all `*.js` under `packages/app/dist/assets/`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, `wasm/**` (`occt-wasm@5.18.6-sjcad.1`, `4,620,162 B` `+0 B`), and commit `179e171`'s `{ trackRenderInfo?: boolean }` contract in `packages/app/three-browser-vite-plugin.ts` remain **100% immutable and untouched**. Strictly **`3` `.js` assets** (`index`, `cad.worker`, `occt-wasm`), **`dist/sw.js <= 2,900 B < 5,000 B`**, the **Single-Side Worker Guard** (`0` main-thread runtime imports of `@sjcad/{interchange,leather,horology,assembly,cam}`), **`0` corpus CAD files in Git**, **`0` PR CI network calls**, and **zero weakened numeric tolerances** (`F-02 <= 1e-5`, `X-03 <= 1e-6`, `P-07 <= 500 ms`, `P-13 = 0`, `P-17 = 0`) hold throughout Wave 14 and `v1.3.0`.

---

## Context

`v1.2.0` (`origin/main` `d2cb024`, integrated code commit `016d724` / `8f231f9`, annotated tag `v1.2.0`) closed 100% green across all three QA layers: `998/998` Vitest across `176` files, `37/37` Playwright E2E, `75/75` Layer 2 Hands-On (`01`–`16`, `6/6 PROVED_FAIL`, `0` hooks, `maxDiff = 0.0321%`), `Q-02` V8 coverage (`89.60%` headless / `93.97%` Tier-A app), `Q-01` `19`-shard StrykerJS (`76,322` mutants, `0` runtime errors, combined `45.20%`, all `6` floors PASS), `E-02` 3-OS CI byte parity (`46890019618`), `106/112` Scorecard (`78/80` Parity PASS + `25/25` Lead `100%` + `25/25` desktop regression PASS vs `v1.1.0` `179e171`), **`P-18 = 492,729 B / 500,000 B`** (`7,271 B` reserve across `3` `.js` assets, `4,620,162 B` WASM, `dist/sw.js = 2,717 B`), and an empty `INBOX.md`.

Four concrete engineering pressures define Wave 14 (`v1.3.0`):
1. **Manual Drift Since `v1.0.0` (`OR-18`, `ADR 024`):** `docs/manual/formula-registry.json` is still stamped `platformVersion: "1.0.0"` with `41` `EQ-*` entries, omitting Waves 10–13 (`DocumentConfigurationTable`, `OR-14` Hover-Help, `OR-15` Offline Virtual Machine Verifier, `OR-16` Bidirectional Material Compensation, `OR-17` Leathercraft Multi-Layer Physics/Belt Sizing/DFM/Stitching/Tajima `.DST`, and `ShopCalibrationProfileV1.materials.compensationOverrides`).
2. **CI Wall-Clock & Timeout Margin Erosion (`Q-04` & `Q-01`):**
   - `Q-04` ESLint hit **`15.91 s`** on the 16C/32T desktop (breaching `< 15.0 s`) because Group 4 (`packages/app`) loads `6` `typeAwareBlock` TypeScript programs sequentially inside 1 Node process.
   - `Q-01` StrykerJS carries `7` heavy multi-file shards (`4,947–9,432` mutants) risking `timeout-minutes: 90` on 2-vCPU CI, and `5/6` `vitest.stryker.config.ts` files still omit `testTimeout: 15000` (causing dry-run timeouts on 2-vCPU runners).
3. **Actionable Zero-WASM-Churn Corpus Headroom (`F-02` `93.33%` & `X-05` `97.1%`):** Direct read-only inspection of the pinned external corpora identified exact high-yield translator bugs (`30` solitary one-way `Line3D` slit-bridge designs + `16` multi-hole slit-chained loops in `fusion-gallery-translator.ts`) and `X-05` deep-healing/deflection traps on `> 2,000`-face assemblies plus missing Stage 4 `sew()` on compact invalid shapes — all fixable with `+0 B` WASM and zero tolerance weakening.
4. **High-Value `G-11` #2 Daily-Shop Feature Inside Existing `P-18` Reserve:** Shop Calibration JSON Export/Import already shipped in Wave 9 (`calibration-panel.ts:244-245`), while `G-11` #3 (3D Sketch) and `G-11` #4 (Direct Face Edit) exceed `7,271 B` headroom. **Parametric Assembly Exploded Views (`G-11` #2)** delivers high value across leather, machinery, and horology assemblies while fitting comfortably under `495,000 B` via zero-risk in-track `W14-S1`/`W14-S2` offset.

---

## Decisions

### 1. Stage 0 Verdict & Binding `P-18` Hard Cap Ladder (`A10` §1)

**Locked Verdict:** **`NO MANDATORY STAGE 0 RECLAMATION REQUIRED`** — execute **Direct Phase 14A (`Track A || Track B || Track C`) -> Phase 14B (`Track D`, sole integrator with mandatory in-track `W14-S1`/`W14-S2` offset) -> Stage Close (`chore/wave-14-close` -> tag `v1.3.0`)**.

- **Scope Escalation Guard:** This verdict is strictly bound to Wave 14's 4 pillars (`OR-18`, `Q-04`/`Q-01`, `F-02`/`X-05`, `G-11` #2 Exploded Views). `G-11` #3 (3D Sketch) and `G-11` #4 (Direct Face Edit) are explicitly deferred to `v1.4+`; expanding Wave 14 to include them automatically triggers a mandatory Stage 0 (`<= 480,000 B`) gate.
- **In-Track Reclamation Levers (Authorized in Phase 14B Track D ONLY):**
  - **`W14-S1` (`-1,000 to -2,200 B`):** Externalize Wave 14 UI/worker strings + `asm-explode-strategy` `uiSelectOptions` (and optionally `m34c-drafts.ts::UI_MOLD_COMP_QUICK_PRESETS`, which MUST use build-time Vite stubbing via `knowledge-pack-vite-plugin.ts` so the synchronous Node/Vitest export stays populated for `w13-or15-or16-ui.test.ts`) into `packages/app/public/knowledge/shop-catalogs-v1.json`, preserving `BOOTSTRAP_COPY_SKIP` and `w12-stage0-catalog-hydration.test.ts`.
  - **`W14-S2` (`-2,500 to -4,500 B`):** Zero-behavior-change `panel-helpers.ts` DOM consolidation in `assembly-panel.ts` / `studio-drawer.ts` / `machinery-panel.ts` + shared checkpoint/error response dedup in `cad.worker.ts` (preserving 100% of `data-testid`s, ARIA attrs, `@sjcad/app` Tier-A `>= 93.0%`, `P-13 = 0`, and `01`–`16` goldens 100% untouched).
  - **`W14-S3` (Standby ONLY if `> 494,500 B` after `W14-S1`+`W14-S2`):** Additional legacy `createEl` consolidation in `property-manager.ts` / `property-manager-construct.ts` / `ribbon.ts`, strictly preserving `01`–`16` goldens 100% untouched and NEVER touching `three-browser-vite-plugin.ts` (`179e171`).

**Binding Per-Stage `P-18` Hard Cap Ladder (`scripts/check-bundle-size.mjs` `500,000 B` immutable):**

| Stage / Track | Branch | Expected Br11 JS Delta | Target App JS | **Hard Cap** | Reserve vs `500,000 B` | WASM (`+0 B`) | `.js` Assets | `dist/sw.js` |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | :---: | ---: |
| Baseline (`v1.2.0`) | `main` (`d2cb024`) | `0 B` | `492,729 B` | `495,000 B` | `7,271 B` | `4,620,162 B` | `3` | `2,717 B` |
| **Phase 14A — Track A** | `feat/wave-14-track-a` | **`+0 B`** *(strict)* | **`492,729 B`** | **`<= 492,729 B`** | **`>= 7,271 B`** | `4,620,162 B` | **`3`** | **`<= 2,717 B`** |
| **Phase 14A — Track B** | `feat/wave-14-track-b` | **`+0 to +1,000 B`** | `<= 493,500 B` | **`<= 493,750 B`** | **`>= 6,250 B`** | `4,620,162 B` | **`3`** | **`<= 2,750 B`** |
| **Phase 14A — Track C** | `feat/wave-14-track-c` | **`+0 B`** *(unwired)* | `<= 493,500 B` | **`<= 493,750 B`** | **`>= 6,250 B`** | `4,620,162 B` | **`3`** | **`<= 2,750 B`** |
| **Phase 14B — Track D** | `feat/wave-14-track-d` | Net **`-1,000 to +1,250 B`** | **`<= 494,000 B`** | **`<= 495,000 B`** | **`>= 5,000 B`** | `4,620,162 B` | **`3`** | **`<= 2,900 B`** |
| **Stage Close (`v1.3.0`)** | `chore/wave-14-close` | **`+0 B`** | **`<= 494,000 B`** | **`<= 495,000 B`** | **`>= 5,000 B`** | `4,620,162 B` | **`3`** | **`<= 2,900 B`** |

---

### 2. Pillar 1 — Platform & Science Manual (`OR-18`, `ADR 024`) Two-Step Independent-CI Synchronization (`+0 B` `P-18`)

To keep Phase 14A Track A 100% CI-green independently before Track C merges, manual synchronization splits cleanly across Phase 14A (Track A) and Phase 14B (Track D):
1. **Phase 14A Track A (`platformVersion: "1.2.0"`, `41 -> 54` `EQ-*` families):**
   - Registers all **`13` existing `v1.0.0 -> v1.2.0` formula families** (`EQ-CORE-006..007`, `EQ-LEATH-007..011`, `EQ-INT-006..009`, `EQ-CAM-007`, `EQ-CAL-002` — 100% verified against existing `d2cb024` files, exported symbols, and tests), updates all `9` Markdown chapters (`docs/manual/README.md`, `01`–`08`, including updating Worker RPC count `45 -> 51`, documenting all `5` `/knowledge/*-v1.json` packs, and appending all `9` new Chapter 8 shop root-cause rows from `R17` §3.1), and expands `packages/app/tests/manual-science-audit.test.ts` with live quantitative assertions covering every governing shop-physics invariant in `A10` §3.1 (`H10-T2`).
2. **Phase 14B Track D (`platformVersion: "1.3.0"`, `54 -> 55` `EQ-*` families):**
   - Appends **`EQ-ASSY-005`** (`packages/assembly/src/exploded-view.ts`) to `docs/manual/04-assemblies-machinery-and-sheet-metal.md`, `docs/manual/formula-registry.json`, `docs/manual/README.md` (`54 -> 55`, Worker RPCs `51 -> 52`, `v1.2.0 -> v1.3.0`), `docs/manual/01-platform-architecture-and-precision.md` (`51 -> 52` RPCs), `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` (`54 -> 55`), and `packages/app/tests/manual-science-audit.test.ts` (live `EQ-ASSY-005` quantitative + non-destructive zero-leakage assertions).
   - `dist/manual.html` compiles byte-deterministically with zero external CDN links, remains outside `dist/assets/*.js` (`+0 B` `P-18`), and stays precached via untouched `packages/app/pwa-sw-plugin.ts` (`+0 B` `dist/sw.js`).

---

### 3. Pillar 2 — Canonical `5`-Group `Q-04` ESLint & `26`-Shard `Q-01` StrykerJS Reconciliation (`+0 B` `P-18`)

This ADR locks **one canonical specification** reconciling all naming and split nuances between `R17` and `A10`:

#### 3.1 Canonical `5`-Group `LINT_GROUPS` (`scripts/run-lint.mjs`)
- **Explicit Ruling on `packages/app/knowledge-pack-vite-plugin.ts`:** Keep `packages/app/knowledge-pack-vite-plugin.ts` **excluded** from `eslint.config.mjs` and `packages/app/tsconfig.json` in Wave 14 (consistent with `vite.config.ts`, `playwright.config.ts`, and `vitest*.config.ts`). This preserves `eslint.config.mjs` and `packages/app/tsconfig.json` 100% untouched in Track A, prevents Track A/Track D collisions, and preserves exact `489`-file cover parity.
- **Exact Canonical `LINT_GROUPS` (Adopts `R17`'s `app-suites` over `A10`'s `app-tests-and-tools`; `134 + 142 + 86 + 54 + 73 = 489` linted files, `12/12` `typeAwareBlock`s, `0` omissions, `0` duplicates):**
  1. `kernel-and-scripts`: `['packages/kernel', 'scripts', 'eslint.config.mjs', '--max-warnings=0']` (`134` files, `1` tsconfig)
  2. `domain-interchange-leather`: `['packages/interchange', 'packages/leather', '--max-warnings=0']` (`142` files, `2` tsconfigs)
  3. `domain-horology-asm-cam`: `['packages/horology', 'packages/assembly', 'packages/cam', '--max-warnings=0']` (`86` files, `3` tsconfigs)
  4. `app-src`: `['packages/app/src', 'packages/app/pwa-sw-plugin.ts', 'packages/app/occt-wasm-vite-plugin.ts', 'packages/app/three-browser-vite-plugin.ts', '--max-warnings=0']` (`54` files, `2` tsconfigs)
  5. `app-suites`: `['packages/app/tests', 'packages/app/e2e', 'packages/app/handson', 'packages/app/perf', 'packages/app/vite.perf.config.ts', '--max-warnings=0']` (`73` files, `4` tsconfigs)
- **Verification:** `packages/kernel/tests/w11-group-q-tools.test.ts` asserts `LINT_GROUPS` length `=== 5`, `--max-warnings=0` on every group, AND programmatic 100% file-set parity with `eslint .` (`0` omitted, `0` duplicated); desktop wall-clock target `< 12.0 s` (`< 15.0 s` hard `Q-04` gate).

#### 3.2 Canonical `26`-Shard `Q-01` StrykerJS Matrix & `6/6` `vitest.stryker.config.ts` `testTimeout: 15000` Alignment
- **Timeout Alignment (Track A):** Add `testTimeout: 15000` to all `5` remaining `vitest.stryker.config.ts` files (`kernel`, `leather`, `horology`, `assembly`, `cam`; `interchange` already has `15000`), verified programmatically (`>= 15000` across `6/6` packages) in `w11-group-q-tools.test.ts`.
- **Canonical `26`-Shard Matrix (Adopts `A10` shard IDs & exact file splits, verified `0` duplicates / `0` missing files against all `6` `stryker.config.json` files):**

| Package | Canonical Shard ID (`26` Total) | Reconciles `R17` Name | `multi_shard` | Exact `mutate` Files (Phase 14A Track A = `94` files; Phase 14B Track D = `95` files) |
| :--- | :--- | :--- | :---: | :--- |
| `@sjcad/kernel` (`5`) | `kernel-solver-core` | `kernel-solver-core` | `true` | `src/sketch/solver/dogleg-solver.ts,src/sketch/solver/linear-algebra.ts,src/sketch/solver/sketch-solver.ts,src/sketch/solver/sparse-linear-algebra.ts` |
| | `kernel-constraints-topo` | `kernel-solver-sparse-topo` | `true` | `src/sketch/solver/constraints.ts,src/sketch/profile-extractor.ts,src/topology/topology-naming.ts,src/datum/datum-geometry.ts,src/precision/precision-profile.ts` |
| | `kernel-document` | *(unchanged)* | `true` | `src/document/document-session.ts` |
| | `kernel-feature-schema` | `kernel-feature-schema` | `true` | `src/document/feature-schema.ts` |
| | `kernel-persistence-params` | `kernel-persistence-params` | `true` | `src/document/document-persistence.ts,src/document/feature-registry.ts,src/document/parameter-bindings.ts,src/document/timeline-reorder.ts` |
| `@sjcad/interchange` (`5`) | `interchange-2d-core` | `interchange-2d-vector` | `true` | `src/2d/clicker-die.ts,src/2d/clipper2-polygon-kernel.ts,src/2d/dxf-exporter.ts,src/2d/dxf-importer.ts,src/2d/export-2d-ir.ts,src/2d/polygon-kernel.ts,src/2d/svg-exporter.ts` |
| | `interchange-2d-cam` | `interchange-2d-machines` | `true` | `src/2d/hpgl-exporter.ts,src/2d/kerf-library.ts,src/2d/knife-kinematics.ts,src/2d/leather-cam-layers.ts,src/2d/sheet-metal-export.ts,src/2d/tajima-dst-exporter.ts,src/2d/tiled-export.ts` |
| | `interchange-3d` | *(unchanged)* | `true` | `src/3d/cax-if-postprocessor.ts,src/3d/mesh-watertight.ts,src/3d/setup-sheet.ts,src/3d/shrink-presets.ts,src/3d/stl-exporter.ts,src/3d/threemf-exporter.ts,src/3d/zip-writer.ts` |
| | `interchange-verify-2d` | *(unchanged)* | `true` | `src/verify/laser-2d-verifier.ts,src/verify/die-plotter-dro-dst-verifier.ts,src/verify/virtual-machine-catalog.ts` |
| | `interchange-verify-3d-comp` | *(unchanged)* | `true` | `src/verify/mesh-3dp-verifier.ts,src/verify/certificate.ts,src/verify/coupon-generator.ts,src/3d/material-compensation.ts` |
| `@sjcad/leather` (`8`) | `leather-patterns-core` | `leather-patterns-core` | `true` | `src/hide-library.ts,src/stitch-line.ts,src/patterns/pattern-schema.ts,src/patterns/seam-allowance.ts,src/patterns/skiving-and-hardware.ts` |
| | `leather-patterns-templates` | `leather-patterns-templates` | `true` | `src/patterns/belt-template.ts,src/patterns/gusset-builder.ts,src/patterns/laminated-layers.ts,src/patterns/wallet-template.ts,src/patterns/watch-strap-template.ts` |
| | `leather-unroll-nest` | *(unchanged)* | `true` | `src/nesting/geometry-2d.ts,src/nesting/nester.ts,src/nesting/nesting-schema.ts,src/nesting/nfp.ts` |
| | `leather-unroll-analytic` | `leather-unroll-analytic` | `true` | `src/unroll/analytic-unroll.ts,src/unroll/developability.ts,src/unroll/hide-flatten-preset.ts,src/unroll/ruled-unroll.ts,src/unroll/unroll-math.ts,src/unroll/unroll-schema.ts` |
| | `leather-unroll-squish` | `leather-unroll-squish` | `true` | `src/unroll/sparse-ldl.ts,src/unroll/squish-back.ts,src/unroll/squish-solver.ts` |
| | `leather-knowledge-core` | *(unchanged)* | `true` | `src/materials/material-physics.ts,src/patterns/belt-sizing-engine.ts,src/patterns/multi-layer-physics.ts,src/dfm/leather-dfm.ts` |
| | `leather-stitching-catalog` | *(unchanged)* | `true` | `src/stitching/catalog.ts,src/stitching/mating-parity.ts` |
| | `leather-stitching-engines` | *(unchanged)* | `true` | `src/stitching/generators.ts,src/stitching/stitch-lace-dfm.ts` |
| `@sjcad/horology` (`1`) | `horology-pure` | *(unchanged)* | `false` | `''` *(uses `stryker.config.json`: `4` files)* |
| `@sjcad/assembly` (`2`) | `assembly-schema-se3` | `assembly-core` | `true` | **14A (Track A):** `src/se3.ts,src/assembly-schema.ts,src/mate-schema.ts` -> **14B (Track D):** appends `,src/exploded-view.ts` |
| | `assembly-mate-solver` | `assembly-mate-solver` | `true` | `src/mate-residuals.ts,src/mate-solver.ts` |
| `@sjcad/cam` (`5`) | `cam-posts-ir` | `cam-posts-knife` | `true` | `src/ir/cam-ir.ts,src/library/tool-library.ts,src/posts/backplot-verifier.ts,src/posts/dialects.ts,src/posts/gcode-core.ts` |
| | `cam-multiaxis-sim` | `cam-ir-kinematics-sim` | `true` | `src/kinematics/multiaxis-kinematics.ts,src/sim/tridexel-collision.ts,src/toolpaths/knife-cam-adapter.ts` |
| | `cam-zmap` | *(unchanged)* | `true` | `src/sim/zmap-simulator.ts` |
| | `cam-milling-25d` | *(unchanged)* | `true` | `src/toolpaths/milling-25d.ts` |
| | `cam-verify` | *(unchanged)* | `true` | `src/verify/cnc-offline-verifier.ts` |

- **Upward-Only Floor Policy:** Keep locked `thresholds.break` unchanged in Phase 14A/14B (`kernel 58%`, `interchange 36%`, `leather 36%`, `horology 33%`, `assembly 59%`, `cam 25%`); Stage Close may optionally ratchet `interchange`/`leather`/`cam` strictly upward only after live 26-shard verification confirms `>= 2.0 pp` margin (`0` runtime errors).

---

### 4. Pillar 3 — Next-Tier `F-02` / `X-05` Zero-WASM-Churn Corpus Remediation (`packages/kernel` Only)

1. **`F-02` Pure-TS Translator Remediation (`fusion-gallery-translator.ts` — Unexported, `+0 B` `P-18`):**
   - Replace greedy open-segment chaining with 2D endpoint adjacency graph construction (`LOOP_CONNECT_TOL_MM = 1e-2 mm`, staged to `5e-2 mm` only on fallback), **iterative degree-1 `Line3D` slit peeling** (never removing curved segments), **Tarjan bridge-edge `Line3D` peeling** for multi-hole `Circle3D + Arc3D + Line3D` loops (`112376_edba6451_0004`), exact simple-cycle extraction, and targeted slit-line acceptance checking strictly unconsumed `Line3D` connectors instead of `allCleanedAreLines`.
   - Execute a read-only Step 0 desktop diagnostic spike on the `115` failing `F-02` designs (`29` tapered + `95` NURBS) before finalizing `draftPrismShape` taper-sign handling in `replay-corpora-worker.mjs`.
   - Keep `unitScaleToMm = 10` exact, `F02_MAX_VOL_REL_ERROR = 1e-5` immutable, and `fusion-gallery-translator.ts` unexported from `packages/kernel/src/index.ts`.
2. **`X-05` Opt-In Bounded Healing & Tiered Deflection (`occt-wasm-kernel.ts` `<= +1,000 B` Br11, `+0 B` WASM):**
   - Add optional `maxFacesForDeepHeal?: number` (default `2000`) to `HealImportedShapeOptions` (`packages/kernel/src/port/brep-kernel.ts`): for huge assemblies (`faceCount > maxFacesForDeepHeal`), execute Stage 1 `fixShape` only (eliminating `60 s` / `2 GiB` timeout bombs).
   - For compact invalid shapes (`faceCount <= 500`) still invalid after Stage 3, add **Stage 4** in `healImportedShape()`: `sew([b4], 1e-3)` -> `fixShape` with strict `toleranceMm <= 1e-3` clamp (rejecting non-finite, `<= 0`, or `> 1e-3` tolerances!) and strict `try/finally` handle release (`P-13 = 0`). Remains **strictly opt-in** (never silently called on user parametric solids or STEP/STL/3MF exports).
   - Add tiered relative deflection in `replay-corpora-worker.mjs` (`faceCount <= 500 && diag <= 500 -> abs 0.05`; `<= 5000 -> rel 0.002`; `> 5000 -> rel 0.01, angDefl 0.8`). Document true `0`-face wireframes (`00000092`, `00000431`, `00000901`) and any `70–204 MB` `wasm32` ceilings honestly under `ADR 021` §7.

---

### 5. Pillar 4 — Non-Destructive Parametric Assembly Exploded Views (`G-11` #2)

1. **Hard Non-Destructive Display Isolation Invariant (`A10` §3.3 — Veto-Enforced under `H10-T4`/`H10-T5`):**
   - `AssemblyDocument` (`packages/assembly/src/assembly-schema.ts`) stays **100% untouched and immutable** (explicitly superseding `R17` §3.4's optional `AssemblyDocument.explodedView` sketch) — canonical placements live exclusively in `AssemblyDocument.assemblies[*].children[*].transform` (`SE(3)`).
   - Exploded state lives strictly in pure-TS `packages/assembly/src/exploded-view.ts` (`ExplodedViewSpecV1`, `ExplodedViewStepV1`, `EvaluatedExplodedView`, `evaluateExplodedView`, `generateAutoExplodedView`, `validateExplodedViewSpec`, `serializeExplodedViewSpec`, `deserializeExplodedViewSpec`) reading `flattenAssemblyInstances(doc)` read-only.
   - At `factor === 0`, `explodedMatrix3x4` equals canonical `worldMatrix3x4` to **`0.000000 mm` exact**; at `factor ∈ (0, 1]`, $T_k^{\text{exp}}(t) = (R_k, p_k + \Delta p_k(t))$ strictly preserves $SO(3)$ orientation ($R_k^T R_k = I$, $\det R_k = +1$, `<= 1e-12`) and packs canonical-to-exploded centroid segments into `Float32Array` `traceSegmentsMm`.
   - **Zero-Leakage Matrix at `factor = 1.0`:** `EXPORT_ASSEMBLY_STEP` (`AP242` XCAF SHA-256 `K-08`), `A-05`/`P-15` exact B-Rep interference, `A-06` parallel-axis mass/CoM/Steiner inertia, `A-07` BOM, `D-01` HLR / Tier-1 exports, and `OR-15` verification MUST remain **bit-identical / `0.000000` delta** whether exploded or collapsed!
2. **Off-Thread Worker RPC (`51 -> 52`), GPU Renderer & Zero-Header-Shift UI (Phase 14B Track D):**
   - Add `EVALUATE_ASSEMBLY_EXPLODE` / `ASSEMBLY_EXPLODE_EVALUATED` to `protocol.ts`, `cad-client.ts`, and `cad.worker.ts` using canonical `id: number` on requests and `id: number; ok: true` on responses (explicitly superseding `R17` §3.4's `requestId: string` sketch; zero-copy `Transferable` `[traceSegmentsMm.buffer]`, `P-13 = 0`, `P-17 = 0`, `0` main-thread `@sjcad/*` imports).
   - Extend `AssemblyViewportRenderer` (`assembly-renderer.ts`) with in-place `applyExplodedView(poses, traceSegmentsMm)` updating `InstancedMesh` matrices (`0` extra mesh draw calls, `P-10 >= 30 FPS`) + **`1` merged `THREE.LineSegments`** cleanly disposed in `clear()`/`dispose()`.
   - Mount compact `EXPLODED VIEW` controls strictly **below `BILL OF MATERIALS (A-07)`** inside the hidden-by-default `AssemblyWorkbenchPanel` (`assembly-panel.ts`): `Auto-Explode`, `Collapse`, `Strategy` catalog select (`auto` / `axial-z` / `radial` via `shop-catalogs-v1.json::uiSelectOptions`), `Factor 0–100%` slider + live max-displacement readout honoring `mm`/`µm`/`in` (`0.000 µm` parity), `Trace Lines` toggle, and bounded deterministic `Undo`/`Redo` explode controls (`0` header/ribbon changes -> **`01`–`16` goldens 100% untouched**: `74/75` prior steps at strictly `0.0000%` pixel drift, and `09-01.png` [open overflowing `AssemblyWorkbenchPanel`] passing untouched with bounded scrollbar-thumb-only diff `<= 0.0025 << 0.005`, optionally minimized to `< 0.0005` via a compact section or collapsed `<details>` expanded during `hover-help.spec.ts` live-DOM audit).
   - Append the **`7` interactive `asm-explode-*`** `data-testid` entries (`asm-explode-strategy`, `asm-explode-auto-btn`, `asm-explode-collapse-btn`, `asm-explode-factor`, `asm-explode-trails-toggle`, `asm-explode-undo-btn`, `asm-explode-redo-btn`; NOT the non-interactive `<div>` `asm-explode-readout`) into `packages/app/public/knowledge/hover-help-v1.json` in lexicographic order (`+0 B` JS, `100%` static + live-DOM CI gate green).
   - Ship Playwright E2E (`packages/app/e2e/w14-exploded-views.spec.ts`) and **Layer 2 Script `17`** (`packages/app/handson/scripts/17-w14-exploded-views.handson.ts`, `0` `window.__*` hooks, `PROVED_FAIL` negative control, dedicated atomic golden commit).

---

### 6. Provably Pairwise-Disjoint 3-Stage Wave 14 Topology & Mandatory Dual Sign-Off (`@jay` + `@hamilton` Brief `H10`)

Wave 14 executes via **Staged Mode A — Native Mega-Swarm** (`workspace: "share"` worktrees, `.agents/rules/05-swarm-preference.md`, with `@madison` `ADR 023` monitor):
1. **Phase 14A (3 Parallel Pairwise-Disjoint Tracks off `v1.2.0` `main` `d2cb024`, `A ∩ B = A ∩ C = B ∩ C = ∅`, ZERO shared barrels, 100% independent CI):**
   - **Track A (`W14-MANUAL-AND-CI-HARDENING`, `feat/wave-14-track-a`):** `OR-18` `13` existing `EQ-*` entries (`41 -> 54`, `platformVersion: "1.2.0"`) + 9-chapter sync + `manual-science-audit.test.ts` + `Q-04` `4 -> 5` ESLint split + `Q-01` `19 -> 26` StrykerJS rebalance (`94` existing files) + `6/6` `vitest.stryker.config.ts` `testTimeout: 15000` (`+0 B` `P-18`, `H10-T1`, `H10-T2`).
   - **Track B (`W14-CORPUS-REMEDIATION`, `feat/wave-14-track-b`):** Pure `packages/kernel/**` `F-02` slit-bridge + Tarjan bridge-line multi-hole remediation (`fusion-gallery-translator.ts` unexported `+0 B`) & `X-05` face-count-bounded healing + Stage 4 `sew()` (`occt-wasm-kernel.ts <= +1,000 B`) + tiered `tessellateRelative` (`replay-corpora-worker.mjs`) (`P-18 <= 493,750 B`, `+0 B` WASM, `H10-T1`, `H10-T3`).
   - **Track C (`W14-EXPLODED-VIEWS-CORE`, `feat/wave-14-track-c`):** Strictly `packages/assembly/src/exploded-view.ts` + `packages/assembly/tests/exploded-view.test.ts` ONLY (`>= 92%` V8 lines, **`>= 65%` Stryker kill rate**, `+0 B` `P-18`, `H10-T1`, `H10-T4`).
   - Recommended merge order: `Track A -> Track B -> Track C` (`0` conflicts in any order).
2. **Phase 14B (`W14-APP-INTEGRATION`, `feat/wave-14-track-d`, off post-14A `main`, built-in `14B-a`/`14B-b` 70% hard checkpoint valve):** Sole integrator wiring `packages/assembly/src/index.ts`, `assembly` Stryker configs + `mutation.yml` (`79 -> 80` Phase 2A modules), `EQ-ASSY-005` (`54 -> 55`, `"1.2.0" -> "1.3.0"`), `EVALUATE_ASSEMBLY_EXPLODE` RPC (`51 -> 52`), `AssemblyViewportRenderer` + `AssemblyWorkbenchPanel` UI, `hover-help-v1.json` 100% sync, mandatory `W14-S1`/`W14-S2` `P-18 <= 495,000 B` offset, E2E (`w14-exploded-views.spec.ts`), and Layer 2 Script `17` (`PROVED_FAIL` + atomic golden commit) (`H10-T1`, `H10-T5`).
3. **Stage Close (`chore/wave-14-close` -> tag `v1.3.0`):** Coordinator runs full desktop `npm run verify` (`Q-04 < 12 s / < 15 s`), `npm run manual:audit`, `Q-02`, **`26`-shard `Q-01` StrykerJS** (`0` runtime errors, all `6` floors PASS), live 3-OS `E-02`, fresh desktop `X-03`/`F-02`/`X-05` replay, Layer 2 `01`–`17`, `npm run bench -- --check-regression` vs `v1.2.0` (`016d724`), uniform `1.2.0 -> 1.3.0` bump & release docs, secures final **Dual `@jay` + `@hamilton` Brief `H10` (`H10-T6`) Sign-Off**, merges, and cuts annotated tag **`v1.3.0`**.

**Mandatory Dual Build-Gate Veto (`01-sjcad-invariants.md`, `A10` §4):** Every Wave 14 PR and Stage Close requires **BOTH** `@jay` (`CERTIFIED PASS` across ADR `009`/`011`/`012`/`013` 3-layer QA) **AND** `@hamilton` (`METROLOGY & CONVERSION CERTIFIED PASS` against Brief `H10` `H10-T1..H10-T6`).

---

## Consequences

- **Positive:** Eliminates `OR-18` manual drift across all `55` governing equations with executable CI verification (`+0 B` JS); cuts `Q-04` ESLint wall-clock back below `< 12 s` (`< 15 s` gate) and balances `Q-01` StrykerJS across `26` shards with `6/6` `15 s` Vitest timeout alignment (`>= 45 min` margin below `90 min`); lifts real `F-02` & `X-05` corpus pass rates with `+0 B` WASM and zero tolerance weakening; delivers `G-11` #2 Non-Destructive Parametric Assembly Exploded Views inside `<= 495,000 B` without requiring a standalone Stage 0 PR.
- **Risks & Mitigations:**
  - *Phase 14B `P-18` approaches `495,000 B`:* Mandatory `W14-S1` + `W14-S2` (`-3,500 to -6,700 B`) plus standby `W14-S3` guarantee `<= 495,000 B` (`target <= 494,000 B`) without ever touching `check-bundle-size.mjs` or `three-browser-vite-plugin.ts`.
  - *`@sjcad/assembly` tight `+0.50 pp` mutation margin (`59.50% >= 59%`):* Track C enforces `>= 65%` kill-rate density on `exploded-view.ts` and Track D runs `assembly-schema-se3` locally before PR submission.
  - *Phase 14B context pressure:* Explicit `14B-a` (barrel/Stryker/`EQ-ASSY-005`/Worker/UI/`W14-S1`/`W14-S2`/hover-help/unit tests) / `14B-b` (E2E + Layer 2 Script `17` + `PROVED_FAIL` + atomic golden commit) 70% hard handoff valve prevents compaction.
