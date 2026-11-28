# Wave 10 Phase 10B — Track C (`W10-BATCH-EXPORT-UI-AND-GOLDEN-E2E`, `feat/wave-10-track-c`) — Zero-Dep Batch Export, Lean Configurations UI, Golden E2E & Atomic Layer 2 (`P-18 <= 494,000 B`)

## Context
Read these files before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or `P-18` caps)*
- `docs/decisions/020-wave-10-golden-projects-configurations-and-s06.md` *(§1 `P-18 <= 494,000 B` & standby levers `W10-R1..R3`, §2 zero-dep callback-based batch export, §5 Phase 10B scope)*
- `docs/research/R13-wave-10-golden-projects-configurations-and-s06.md` *(§2.3 `BatchExportArtifact`/`BatchExportManifest` contracts, §2.4 lean `StudioDrawer` & 2-RPC Worker design, §3.5 `LG-1` 31-size belt batch)*
- `docs/analysis/A6-wave-10-p18-headroom-memory-and-golden-metrology.md` *(§2.2 per-chunk caps `cad.worker <= 292,500 B` / `index <= 179,500 B`, §3.2 `P-13 = 0` & `P-17 = 0` batch discipline, §5.1/§5.4 Brief `H6` gates)*
- `docs/prompts/waves/wave-10/WAVE-10-MANIFEST.md`
- Merged Phase 10A APIs now live on `main`: `packages/kernel/src/parameters/configurations.ts` (`DocumentConfigurationTable`, 4 commands, CSV/JSON codec, `generateBeltSizeFamilyConfigurations`), `packages/interchange/src/3d/zip-writer.ts` (`createDeterministicZip`), and `packages/app/src/persistence/file-io.ts` (`LocalFileIoController`).

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-10-track-c` (branched off post-Phase-10A `main` AFTER Track A + Track B merge, `workspace: "share"`).
- **Slice Class:** `UI-touching` *(sole integrator of `@sjcad/interchange` batch export, Worker RPCs, `StudioDrawer` UI, Golden Playwright E2E, and atomic Layer 2 golden update)*.
- **Context Budget:** Target `55–64%` context; hard stop at `70%` with clean **`10B-a`** (Interchange Batch + Worker + UI + Vitest/E2E) / **`10B-b`** (Script `14` + Atomic Layer 2 Golden Update) checkpoint valve (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-track-c.md`).
- **Owned Allowlist (only edit/create these paths):**
  - `packages/interchange/src/batch/configuration-batch-export.ts` *(new)*
  - `packages/interchange/src/index.ts` *(re-export `./batch/configuration-batch-export.js`)*
  - `packages/interchange/tests/batch/configuration-batch-export.test.ts` *(new)*
  - `packages/leather/tests/golden/lg1-belt-batch-export.test.ts` *(new)*
  - `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`
  - `packages/app/src/ui/studio-drawer.ts`
  - `packages/app/src/main.ts`
  - `packages/app/src/styles.css` *(minimal CSS only if strictly needed; prefer existing classes!)*
  - `packages/app/tests/w10-configurations.test.ts` *(new)*
  - `packages/app/e2e/w10-golden-projects.spec.ts` *(new)*
  - `packages/app/handson/scripts/14-w10-configurations-golden.handson.ts` *(new)*
  - `docs/handson/scripts/14-w10-configurations-golden.md` *(new)*
  - `docs/handson/goldens/{07,14}-*/**` *(ONE atomic `golden(wave-10): ...` commit: `07` ONLY if visually changed + new `14`; `01`–`06` & `08`–`13` stay `0.0000%` untouched!)*
  - `docs/handson/reports/<YYYY-MM-DD>-wave-10-track-c-<sha>.md` & `docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-track-c.md`
  - *(Conditional standby ONLY if integrated App JS `> 492,500 B`: apply `W10-R2`/`W10-R3` strictly inside `studio-drawer.ts` / `cad.worker.ts` first; request Coordinator approval before touching any other file for `W10-R1`.)*
- **Forbidden Files:** `scripts/check-bundle-size.mjs`, `package.json`, `package-lock.json`, `packages/*/package.json`, `packages/kernel/**`, `packages/{horology,assembly,cam}/**`, `packages/interchange/tests/golden/**`, `packages/leather/tests/golden/lg-full-acceptance.test.ts`, `packages/app/tests/w10-hg1-lg5-pairing.test.ts`, `packages/app/src/ui/ribbon.ts`, `packages/app/handson/harness.ts`, `docs/handson/goldens/{01..06,08..13}-*/**`, `docs/{architecture,decisions,benchmarks,roadmap,prompts}/**`, `docs/handoffs/CURRENT-STATE.md`, `wasm/**`, `.github/**`.

---

## Goal
Based on the architecture, merged Phase 10A modules, and disjoint allowlist above, deliver the zero-dependency domain-agnostic batch configuration export engine (`createDeterministicZip`), full 31-size `LG-1` belt & multi-size `MG-4` buckle batch suites, lean `StudioDrawer` Configurations & 1-click Batch Export UI + 2 Worker RPCs, Playwright Golden E2E (`w10-golden-projects.spec.ts`), and Script `14-w10-configurations-golden` with ONE atomic Layer 2 golden commit strictly inside **`P-18 <= 494,000 B`** (`cad.worker <= 292,500 B`, `index <= 179,500 B`, `3` `.js` assets, `0` new deps, `P-13 = 0`, `P-17 = 0`).

## Technical Specification

1. **Zero-Dep Domain-Agnostic Batch Export (`packages/interchange/src/batch/configuration-batch-export.ts`, re-exported in `packages/interchange/src/index.ts`, `R13` §2.3 & `A6` §3.2):**
   - Implement `exportConfigurationsBatch()` supporting 3D B-Rep formats (`step-ap214`, `step-ap242`, `stl-binary`, `3mf`) directly via `@sjcad/kernel` + `@sjcad/interchange` AND 2D formats (`svg-laser`, `dxf-ac1015`, `dxf-clicker-die`, `svg-tiled-belt`, `hpgl`) via an injected `render2dForConfiguration?: (ctx) => readonly Export2DDocument[]` callback — **never import `@sjcad/leather` from `@sjcad/interchange`** (zero workspace cycle!).
   - Evaluate configurations strictly sequentially (`1` active at a time) inside `const mark = kernel.checkpoint(); try { ... } finally { kernel.releaseSince(mark); }`; restore original `activeConfigurationId` in outer `finally` (`P-13 = 0`, zero undo-stack mutation).
   - Pack artifacts sorted lexicographically + deterministic `batch-manifest.json` (`schemaVersion: '1.0.0'`, zero wall-clock timestamps, IEEE CRC-32 hex) using already-bundled `createDeterministicZip()` (`packages/interchange/src/3d/zip-writer.ts:124`, `FIXED_DOS_DATE = 1980-01-01`). Enforce **`MAX_BATCH_ZIP_BYTES = 256 * 1024 * 1024`** guard returning a structured error directing the user to select a Shop Output Folder when exceeded.
   - Tests: `packages/interchange/tests/batch/configuration-batch-export.test.ts` (multi-size `MG-4` cast buckle `STEP` + shrink `STL`/`3MF` batch + 2D callback batch + `readStoredZip` CRC-32 + `K-08` byte identity + `P-13 = 0` + `MAX_BATCH_ZIP_BYTES` guard) AND `packages/leather/tests/golden/lg1-belt-batch-export.test.ts` (full `31`-size US `26–60` + EU `70–130` `LG-1` belt family via `generateBeltSizeFamilyConfigurations`, `OR-10` automatic tiling for `24/31` sizes `> 1016 mm`, `OR-02` `0.00 mm` kerf clicker-die DXF, `L-04` Horween backbone nesting, `K-08` deterministic `.zip`).

2. **Lean Worker RPCs & `StudioDrawer` UI (`packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`, `studio-drawer.ts`, `main.ts`, `R13` §2.4 & `A6` §2.2):**
   - Existing `EXECUTE_COMMAND` & `DocumentSnapshotPayload` already handle all 4 configuration commands & state sync (`+0` extra state RPCs). Add strictly **2** new worker RPC pairs: (1) `IMPORT_CONFIGURATION_CSV` / `EXPORT_CONFIGURATION_CSV` and (2) `BATCH_EXPORT_CONFIGURATIONS` -> `CONFIGURATIONS_BATCH_EXPORTED` transferring `[zipBytes]` zero-copy (`Transferable`, `P-17 = 0`).
   - In `studio-drawer.ts` (using `panel-helpers.ts` exclusively; **zero uppercase `M*` milestone strings** per `w9-ribbon-ux.test.ts:80`!):
     - Tab 1 (`Params (fx)`): add collapsible `CONFIGURATIONS & DESIGN TABLE` section (`config-active-select`, `config-id-input`, `config-overrides-input`, `config-save-btn`, `config-import-csv-btn`, `config-export-csv-btn`, `config-belt-preset-btn`, `config-table`).
     - Tab 4 (`Tier-1 Export`): add compact `BATCH EXPORT CONFIGURATIONS` row (`batch-export-format-select`, `batch-export-run-btn`, `batch-export-status`).
   - In `main.ts` (preserving 6-package Single-Side Worker Guard — `0` runtime imports from `@sjcad/{interchange,leather,horology,assembly,cam}`!): when `fileIo.getShopOutputFolderName() !== null`, write each batch artifact sequentially via `fileIo.writeExportArtifact()` (`P-17 = 0`); otherwise write the single deterministic `.zip` via `fileIo.writeExportArtifact(zipFilename, zipBytes, 'application/zip')`.

3. **Tests, Golden Playwright E2E, Script `14` & Atomic Layer 2 Update:**
   - `packages/app/tests/w10-configurations.test.ts`: unit-test CSV/belt-preset UI flow, FSA Shop Folder vs `.zip` fallback routing, and zero `M*` labels / Single-Side Worker Guard continuity.
   - `packages/app/e2e/w10-golden-projects.spec.ts`: browser E2E covering Configurations creation/switch/undo-redo, Belt Family Preset -> 1-click Batch Export (`.zip` / status verified), and `LG-1`/`LG-3`/`LG-4`/`LG-5` & `MG-4` workflows (`E-05` `0` console/page/WebGL errors).
   - Author `packages/app/handson/scripts/14-w10-configurations-golden.handson.ts` (`3` steps, `0` `window.__*` hooks: `14-01` Configurations + Belt Family Table, `14-02` Active Config Switch + Undo/Redo, `14-03` 1-Click Batch Export) + `docs/handson/scripts/14-w10-configurations-golden.md`.
   - Execute **ONE atomic golden commit** (`golden(wave-10): approve 14-w10-configurations-golden [and refresh 07 if changed]`) after primary-model full-size PNG inspection, keeping `01`–`06` & `08`–`13` **`0.0000%` untouched**, then confirm `npm run test:handson` (`01`–`14` PASS) AND `npm run test:handson:prove-failure -- --script=14` (`PROVED_FAIL`).

## Non-Goals
- Do not install any npm package (`0` new deps), modify `scripts/check-bundle-size.mjs`, touch `packages/kernel/**`, or re-baseline goldens `01`–`06` or `08`–`13`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
npm run test:handson
npm run test:handson:prove-failure -- --script=14
git diff --name-only main..HEAD
```
Write `docs/handson/reports/<YYYY-MM-DD>-wave-10-track-c-<sha>.md` & `docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-track-c.md`. PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H6` `A6` §5.1/§5.4 `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/skipped, `boundaries.test.ts` `5/5`, 6-package Single-Side Worker Guard `0` violations, `0` `M*` labels); `lg1-belt-batch-export.test.ts` & `configuration-batch-export.test.ts` prove 31-size `LG-1` + multi-size `MG-4` `K-08` byte-identical ZIPs & `P-13 = 0`; `check-bundle-size.mjs` reports strictly `3` `.js` assets with **`cad.worker <= 292,500 B`**, **`index <= 179,500 B`**, combined App JS **`<= 494,000 B`** (`4,620,162 B` WASM, `dist/sw.js < 5,000 B`); and desktop `npm run test:handson` passes `01`–`14` (`01`–`06` & `08`–`13` `0.0000%` untouched, `PROVED_FAIL` confirmed), certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track C's allowlist (`0` new npm deps, `0` `@sjcad/leather` imports inside `packages/interchange/src/**`, `0` edits to `scripts/check-bundle-size.mjs` or `01`–`06`/`08`–`13` goldens).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Exceeding `MAX_BATCH_ZIP_BYTES` returns a structured error recommending Shop Output Folder instead of crashing; batch export restores the exact pre-batch `activeConfigurationId` and undo stack even when a configuration fails mid-batch (`P-13 = 0`); and `test:handson:prove-failure -- --script=14` proves blank-canvas detection fires cleanly.
