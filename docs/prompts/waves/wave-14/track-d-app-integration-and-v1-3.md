# Wave 14 Phase 14B — Track D (`W14-APP-INTEGRATION`, `feat/wave-14-track-d`) — `@sjcad/assembly` Barrel & `Q-01` `80`-Module Wiring, `EQ-ASSY-005` (`v1.3.0`), `EVALUATE_ASSEMBLY_EXPLODE` Worker/UI, `W14-S1`/`W14-S2` `P-18` Offset, E2E & Layer 2 Script `17`

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; off-thread Worker zero-copy `Transferable`, deterministic undo/redo, `mm`/`µm`/`in` unit fidelity)*
- `docs/decisions/026-wave-14-v1-3-architecture.md` *(§1 mandatory `W14-S1`/`W14-S2` offset holding `<= 495,000 B` [target `<= 494,000 B`]; §2 `EQ-ASSY-005` `54 -> 55` `"1.3.0"`; §3 `assembly-schema-se3` `79 -> 80` modules; §5 Non-Destructive Display Isolation & zero-header-shift UI)*
- `docs/research/R17-wave-14-v1-3-scope.md` *(§3.1 `EQ-ASSY-005`, §3.4 `EVALUATE_ASSEMBLY_EXPLODE` RPC & UI controls, §5 Golden Verification Strategy)*
- `docs/analysis/A10-wave-14-p18-ci-budget-and-v1-3-metrology.md` *(§1.3–1.4 `W14-S1`/`W14-S2`/`W14-S3` reclamation & `<= 495,000 B` cap; §3.3 Live Worker Zero-Leakage Trap across STEP/mass/BOM/interference; §4 Brief `H10-T1`, `H10-T5`)*
- `docs/prompts/waves/wave-14/WAVE-14-MANIFEST.md` *(Phase 14B allowlist & Stage Close handoff)*

### File Ownership Boundaries
- **Prerequisite:** Phase 14A Tracks A, B, and C MUST all be merged green onto `main` before branching `feat/wave-14-track-d`.
- **Branch & Worktree:** `feat/wave-14-track-d` (branched sequentially off post-14A `main`, `workspace: "share"`).
- **Context Budget & Mandatory `14B-a` / `14B-b` 70% Checkpoint Valve:** Target `55–65%` context; hard stop at **`70%`** with zero compaction. If context approaches `65%` after finishing Sub-Phase `14B-a` (barrel + `assembly-schema-se3` `79 -> 80` + `EQ-ASSY-005` + Worker/Protocol/Client + `AssemblyViewportRenderer` + `AssemblyWorkbenchPanel` + `hover-help-v1.json` 100% sync + `W14-S1`/`W14-S2` `P-18 <= 495,000 B` + unit tests), commit cleanly on `feat/wave-14-track-d`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-d-14ba.md`, and hand off Sub-Phase `14B-b` (Playwright E2E + Layer 2 Script `17` + `PROVED_FAIL` + atomic golden commit + final verify) to the next session.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - Headless barrel & `Q-01` `79 -> 80` module wiring: `packages/assembly/src/index.ts`, `packages/assembly/{stryker.config.json,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml` *(append `,src/exploded-view.ts` to `assembly-schema-se3`)*, `packages/kernel/tests/w11-group-q-tools.test.ts` *(`79 -> 80` Phase 2A pure modules)*
  - `OR-18` `EQ-ASSY-005` finalization (`54 -> 55`, `"1.3.0"`): `docs/manual/{README,01-platform-architecture-and-precision,04-assemblies-machinery-and-sheet-metal,08-calibration-accuracy-audit-and-diagnostics}.md`, `docs/manual/formula-registry.json`, `packages/app/tests/manual-science-audit.test.ts`
  - Worker / Protocol / Client (`51 -> 52` RPCs): `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`
  - Viewport & UI (`0` header/ribbon shift): `packages/app/src/viewport/{assembly-renderer,viewport}.ts`, `packages/app/src/ui/assembly-panel.ts`, `packages/app/src/{main.ts,styles.css}`
  - Mandatory `W14-S1`/`W14-S2` `P-18 <= 495,000 B` offset & `OR-14` 100% Hover-Help sync: `packages/app/public/knowledge/{shop-catalogs,hover-help}-v1.json`, `packages/app/src/ui/{panel-helpers,studio-drawer,machinery-panel,m34c-drafts}.ts`, `packages/app/knowledge-pack-vite-plugin.ts` *(ONLY if needed for `W14-S1`; preserve `BOOTSTRAP_COPY_SKIP` and stub `UI_MOLD_COMP_QUICK_PRESETS` strictly at Vite build time so Node/Vitest stays populated for `w13-or15-or16-ui.test.ts`)*, `packages/app/src/ui/{property-manager,property-manager-construct,ribbon}.ts` *(standby `W14-S3` ONLY if still `> 494,500 B` after `W14-S1`+`W14-S2`, strictly preserving `01`–`16` goldens 100% untouched)*
  - Unit, E2E & Layer 2 Script `17`: `packages/app/tests/{worker-protocol,w5-ui,w12-stage0-catalog-hydration,w14-exploded-views}.test.ts` *(`w14-exploded-views.test.ts` new)*, `packages/app/e2e/{hover-help,w13-vm-verifier-and-shrink,w14-exploded-views}.spec.ts` *(`w14-exploded-views.spec.ts` new; `w13-vm-verifier-and-shrink.spec.ts` authorized to root-cause & fix pre-existing `INBOX` `v1.2.0` `E-01` CI flake without weakening assertions)*, `packages/app/handson/scripts/17-w14-exploded-views.handson.ts` *(new — `0` `window.__*` hooks)*, `docs/handson/scripts/17-w14-exploded-views.md` *(new — ADR `013` §6 spec)*, `docs/handson/goldens/17-w14-exploded-views/**` *(dedicated atomic commit; `01`–`16` goldens 100% untouched: `74/75` steps `0.0000%` drift, `09-01.png` bounded scrollbar-thumb-only diff `<= 0.0025 << 0.005`)*, `docs/handson/reports/<YYYY-MM-DD>-wave-14-track-d-*.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-d*.md`
- **Strictly Forbidden:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts` (`0.15`/`0.005` immutable!), `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`179e171` immutable!), `wasm/**`, `package.json` `"version"` fields (`1.2.0 -> 1.3.0` belongs to Stage Close), Coordinator-Only files (`CURRENT-STATE.md`, `SCORECARD.md`, `docs/benchmarks/**`, `INBOX.md`, `NEXT-CHAT.md`, `MASTER-ROADMAP.md`, `docs/decisions/**`).

---

## Goal
Based on the architecture, `ADR 026`, `R17`, `A10`, and Phase 14B allowlist above, integrate Wave 14 end-to-end: re-export `exploded-view.ts` in `@sjcad/assembly`, activate `src/exploded-view.ts` in the `assembly-schema-se3` StrykerJS shard (`79 -> 80` Phase 2A / `94 -> 95` total pure modules), finalize `EQ-ASSY-005` (`54 -> 55`, `"1.3.0"`) in the Platform & Science Manual, wire `EVALUATE_ASSEMBLY_EXPLODE` (`51 -> 52` RPCs) + GPU `AssemblyViewportRenderer` (`InstancedMesh` + `1` `THREE.LineSegments`) + zero-header-shift `AssemblyWorkbenchPanel` UI + `hover-help-v1.json` 100% sync (`7` interactive `asm-explode-*` controls only), execute mandatory in-track `W14-S1`/`W14-S2` reclamation holding **`P-18 <= 495,000 B`** (target **`<= 494,000 B`**, **`>= 5,000 B` reserve**, strictly **`3` `.js` assets**, `+0 B` WASM, `dist/sw.js <= 2,900 B < 5,000 B`), and ship Playwright E2E + Layer 2 Script `17` (`PROVED_FAIL` + atomic golden commit, `01`–`16` goldens 100% untouched: `74/75` steps `0.0000%` drift, `09-01.png` bounded scrollbar-thumb-only diff `<= 0.0025 << 0.005`) passing **`H10-T1` & `H10-T5`**.

## Technical Specification

### Sub-Phase `14B-a` — Barrel, `Q-01` `80`-Module Wiring, `EQ-ASSY-005`, Worker/UI, `W14-S1`/`W14-S2` Offset & Unit Tests

1. **Headless Barrel & `Q-01` `79 -> 80` Module Wiring:**
   - Append `export * from './exploded-view.js';` to `packages/assembly/src/index.ts` (zero `TS2308` duplicate-export errors).
   - Append `"src/exploded-view.ts"` to `packages/assembly/stryker.config.json::mutate`, append `'tests/exploded-view.test.ts'` to `packages/assembly/vitest.stryker.config.ts::include` (keeping `testTimeout: 15000`), append `,src/exploded-view.ts` to `assembly-schema-se3` in `.github/workflows/mutation.yml`, and update `expect(totalPureModules).toBe(80)` in `packages/kernel/tests/w11-group-q-tools.test.ts`.
   - Run a local single-shard Stryker check on `assembly-schema-se3` (or verify `exploded-view.ts >= 65%` kill rate, `0` runtime errors) to confirm `@sjcad/assembly` stays safely above its `59%` break floor.

2. **`OR-18` `EQ-ASSY-005` Finalization (`54 -> 55`, `platformVersion: "1.3.0"`):**
   - Append the Parametric Assembly Exploded Views (`EQ-ASSY-005`) derivation & non-destructive canonical `SE(3)` immutability section to `docs/manual/04-assemblies-machinery-and-sheet-metal.md`.
   - Update `docs/manual/formula-registry.json` (`platformVersion: "1.3.0"`, append `EQ-ASSY-005` `54 -> 55`), `docs/manual/README.md` (`v1.2.0 -> v1.3.0`, `54 -> 55` families, `51 -> 52` RPCs), `docs/manual/01-platform-architecture-and-precision.md` (`51 -> 52` RPCs), `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md` (`54 -> 55`), and add live `EQ-ASSY-005` quantitative + non-destructive zero-leakage assertions to `packages/app/tests/manual-science-audit.test.ts`.

3. **Off-Thread Worker RPC (`51 -> 52`), GPU Renderer & Zero-Header-Shift UI:**
   - **`protocol.ts` / `cad-client.ts` / `cad.worker.ts`:** Add `EVALUATE_ASSEMBLY_EXPLODE` / `ASSEMBLY_EXPLODE_EVALUATED` using canonical `readonly id: number` on requests and `readonly id: number; readonly ok: true` on responses (explicitly overriding `R17` §3.4's `requestId: string` sketch; payload: `factor`, `strategy`, `showTraceLines`, `poses`, zero-copy `Transferable` `traceSegmentsMm: Float32Array`, `maxDisplacementMm`). Update exhaustive switches in `packages/app/tests/worker-protocol.test.ts`. **Hard Zero-Leakage Rule:** `handleEvaluateAssemblyExplode` MUST NEVER mutate `activeAssembly.doc`; `EXPORT_ASSEMBLY_STEP`, `RUN_ASSEMBLY_INTERFERENCE`, mass/inertia, and BOM MUST always operate strictly on untouched `activeAssembly.doc` (`P-13 = 0`, `P-17 = 0`, `0` main-thread `@sjcad/*` imports).
   - **`assembly-renderer.ts` & `viewport.ts`:** Add `applyExplodedView(poses, traceSegmentsMm)` updating existing `InstancedMesh` matrices in-place (`setMatrixAt` + `instanceMatrix.needsUpdate = true`, `0` extra mesh draw calls, `P-10 >= 30 FPS`) and rendering explosion trails via **`1` merged `THREE.LineSegments`** (`THREE.LineBasicMaterial` / `THREE.LineDashedMaterial`) cleanly disposed in `clear()` & `dispose()` (`0` WebGL leaks). Forward via `viewport.applyAssemblyExplodedView(...)` / `viewport.resetAssemblyExplodedView()`.
   - **`assembly-panel.ts`, `main.ts`, `styles.css`:** Mount a compact `EXPLODED VIEW` section **strictly BELOW `BILL OF MATERIALS (A-07)`** inside the hidden-by-default `AssemblyWorkbenchPanel` (`0` header/ribbon edits -> **`01`–`16` goldens 100% untouched**: `74/75` prior steps at strictly `0.0000%` drift, and `09-01.png` passing untouched with bounded scrollbar-thumb-only diff `<= 0.0025 << 0.005`, optionally minimized to `< 0.0005` via a compact section or collapsed `<details>` — if `<details>` is used, expand it during `hover-help.spec.ts` live-DOM audit):
     - Controls (`data-testid`s): `asm-explode-strategy` (catalog select via `shop-catalogs-v1.json::uiSelectOptions`), `asm-explode-auto-btn` (`Auto-Explode`), `asm-explode-collapse-btn` (`Collapse`), `asm-explode-factor` (`0–100%` range slider), `asm-explode-trails-toggle` (`Trace Lines` checkbox), `asm-explode-undo-btn` / `asm-explode-redo-btn` (deterministic bounded explode undo/redo stack), and non-interactive `<div>` `asm-explode-readout` (live `factor%` + max displacement formatted in active `mm` / `µm` / `in` unit with **`0.000 µm` round-trip parity**).
   - **`packages/app/public/knowledge/hover-help-v1.json`:** Append ONLY the **`7` interactive `asm-explode-*` controls** (`asm-explode-auto-btn`, `asm-explode-collapse-btn`, `asm-explode-factor`, `asm-explode-redo-btn`, `asm-explode-strategy`, `asm-explode-trails-toggle`, `asm-explode-undo-btn`) in strict lexicographic order — **NOT** the non-interactive `<div>` `asm-explode-readout` (because `hover-help-coverage.test.ts:39,360-362` scans `INTERACTIVE_TAGS` only and rejects extra keys as `orphanedEntries`) — with Hamilton-audited shop-accurate prose (explicitly noting that exploded view is visual-only and never alters canonical STEP/CNC/mass/interference placements, `+0 B` JS) so `hover-help-coverage.test.ts` stays `100%` green.
   - Author `packages/app/tests/w14-exploded-views.test.ts` covering panel formatting, `0.000 µm` `mm`/`µm`/`in` unit parity, undo/redo transitions, and `AssemblyViewportRenderer` in-place matrix update + `THREE.LineSegments` disposal (`@sjcad/app` Tier-A coverage `>= 93.0%`).

4. **Mandatory In-Track `W14-S1` / `W14-S2` `P-18 <= 495,000 B` Offset (`A10` §1.3):**
   - Measure `node scripts/check-bundle-size.mjs` immediately after `14B-a` compiles.
   - Apply **`W14-S1`** (externalize new Wave 14 UI/worker strings + `asm-explode-strategy` `uiSelectOptions`, and optionally `m34c-drafts.ts::UI_MOLD_COMP_QUICK_PRESETS` strictly via build-time Vite stubbing in `knowledge-pack-vite-plugin.ts` so the synchronous Node/Vitest export stays populated for `w13-or15-or16-ui.test.ts`, into `packages/app/public/knowledge/shop-catalogs-v1.json`) and **`W14-S2`** (zero-behavior-change `panel-helpers.ts` consolidation in `assembly-panel.ts` / `studio-drawer.ts` / `machinery-panel.ts` + shared checkpoint/error response wrappers in `cad.worker.ts`) — plus standby **`W14-S3`** ONLY if still `> 494,500 B` — locking **`P-18 <= 495,000 B`** (target **`<= 494,000 B`**, strictly `3` `.js` assets, `4,620,162 B` WASM `+0 B`, `dist/sw.js <= 2,900 B < 5,000 B`).

*(**70% Context Checkpoint Valve:** If context reaches `65–70%` here, commit clean `14B-a`, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-d-14ba.md`, and exit cleanly for `14B-b`.)*

### Sub-Phase `14B-b` — Playwright E2E & Layer 2 Script `17` (`PROVED_FAIL` + Atomic Golden Commit)

5. **Playwright E2E (`packages/app/e2e/w14-exploded-views.spec.ts` + `hover-help.spec.ts`):**
   - Author `packages/app/e2e/w14-exploded-views.spec.ts` proving:
     1. Load `Voron 3-Level Subassembly` (`voron-3level-mini`), capture canonical `EXPORT_ASSEMBLY_STEP` (`AP242`) bytes + SHA-256 + `A-06` mass/inertia + BOM quantities.
     2. Click `Auto-Explode` (`factor = 100%`), toggle `Trace Lines`, switch strategy (`axial-z` / `radial`), verify live `mm`/`µm`/`in` readout parity (`0.000 µm` drift) and deterministic `Undo`/`Redo` + `Collapse` (`0%`).
     3. **Live Worker Zero-Leakage Trap (`H10-T5`):** At `factor = 100%`, re-run `EXPORT_ASSEMBLY_STEP` (`AP242`) and assert **exact byte-for-byte identical SHA-256** (`K-08`) AND identical `A-06` mass/CoM/inertia & BOM readouts vs `factor = 0%`!
     4. Verify `OR-14` Hover-Help displays shop-accurate cards on `asm-explode-*` controls and `context.setOffline(true)` (`E-01`) passes with `0` console/page/WebGL errors.
   - Extend `packages/app/e2e/hover-help.spec.ts` (if needed) so the live-DOM sweep verifies the opened `AssemblyWorkbenchPanel` `asm-explode-*` controls at `100%` coverage.

6. **Layer 2 Hands-On Script `17` (`packages/app/handson/scripts/17-w14-exploded-views.handson.ts` + `docs/handson/scripts/17-w14-exploded-views.md`):**
   - Real pointer clicks & keyboard input ONLY (**`0` `window.__*` hooks**), `4` steps:
     - `17-01`: Open `Assembly Workbench`, load `Voron 3-Level Subassembly`, click `Auto-Explode` (`100%`, `Trace Lines` ON) showing exploded `InstancedMesh` assembly + crisp explosion trace lines.
     - `17-02`: Switch strategy (`Axial-Z` / `Radial`) and scrub `Factor` to `50%` showing live displacement readout & `mm`/`in` unit parity.
     - `17-03`: Export `AP242 XCAF STEP` **while exploded at `100%`** proving green `PASS` canonical export with identical `A-06` mass/CoM/inertia and BOM.
     - `17-04`: Click `Collapse` (`0%`) / `Undo` & `Redo` proving exact canonical assembly restoration (`0` console/page/WebGL errors).
   - Run mandatory `--prove-failure` blank-draw negative control (**`4/4 PROVED_FAIL`**), inspect every full-size Script `17` PNG visually on the primary model, commit `docs/handson/goldens/17-w14-exploded-views/**` in a **dedicated atomic commit**, and verify full **`01`–`17` PASS** (`maxDiff <= 0.005`, `0` hooks, **`01`–`16` goldens 100% untouched**: `74/75` steps `0.0000%` drift, `09-01.png` bounded scrollbar-thumb-only diff `<= 0.0025 << 0.005`!).

## Non-Goals
- Do not modify `scripts/check-bundle-size.mjs`, `packages/app/handson/harness.ts`, `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts`, `"version"` fields (`1.2.0 -> 1.3.0` belongs to Stage Close), or Coordinator-Only docs.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run manual:audit
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
npm run test:handson
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-14-track-d.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H10` `H10-T1`, `H10-T5` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run manual:audit` (`55` `EQ-*` families, `"1.3.0"`), `npm run verify` (all Vitest + `w14-exploded-views.spec.ts` + `hover-help.spec.ts` E2E), `npm run test:coverage` (headless `>= 87%`, Tier-A `>= 93%`), and Layer 2 `01`–`17` (Script `17` `4/4 PROVED_FAIL`, `01`–`16` goldens 100% untouched: `74/75` steps `0.0000%` drift & `09-01.png` bounded scrollbar-thumb-only diff `<= 0.0025 << 0.005`, `0` hooks) all pass; `check-bundle-size.mjs` reports strictly **`3` `.js` assets** with App JS **`<= 495,000 B`** (target `<= 494,000 B`, `>= 5,000 B` reserve), `4,620,162 B` WASM (`+0 B`), and `dist/sw.js <= 2,900 B < 5,000 B`; `w11-group-q-tools.test.ts` confirms `26` shards / `80` Phase 2A (`95` total) modules; certified by **both `@jay` and `@hamilton` (`H10-T1`, `H10-T5`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `boundaries.test.ts` passes `5/5` (`0` main-thread domain imports, `0` leaked catalog bytes), `cad.worker.ts` transfers `traceSegmentsMm` zero-copy with `P-13 = 0` & `P-17 = 0`, `hover-help-coverage.test.ts` & `hover-help.spec.ts` prove `100%` coverage across all `9` tabs & drawers including `asm-explode-*`, and `harness.ts`, `check-bundle-size.mjs`, `pwa-sw-plugin.ts`, and `three-browser-vite-plugin.ts` have zero diffs.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Live Playwright E2E proves (a) `EXPORT_ASSEMBLY_STEP` (`AP242`) at `factor = 100%` emits the **exact same SHA-256 byte stream** (`K-08`) and `0.000000` delta `A-06` mass/CoM/inertia & BOM as `factor = 0%`; (b) switching `mm`/`µm`/`in` preserves `0.000 µm` readout parity; (c) `Undo`/`Redo`/`Collapse` deterministically restores canonical pose; and (d) `context.setOffline(true)` loads cleanly under `COOP`/`COEP` with `0` WebGL/console errors.
