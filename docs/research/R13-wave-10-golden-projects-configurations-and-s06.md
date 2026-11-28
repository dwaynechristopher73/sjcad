# R13 — Wave 10 Research Specification: Configurations & Design Tables (`G-11` #1 / `OR-05`), 13 Golden Projects E2E Acceptance Matrix, and `S-06` 1,000-Variable Sparse Solver Promotion

- **Author:** Benjamin Franklin (`@franklin-researcher`, Principal CAD/CAM Researcher)
- **Date:** 2026-11-28
- **Branch / Base:** `docs/plan-wave-10` off clean post-Wave-9 `main` (`c7b6cad`, `v1.0.0-rc.1`: `717/717` Vitest, `29/29` E2E, `61/61` Layer 2, `97/112` Scorecard `97/97 PASS`, `P-18 = 483,325 B / 500,000 B`)
- **Charter & Inputs:** [NORTH-STAR.md](../architecture/NORTH-STAR.md) *(immutable)*, [OWNER-INPUTS.md](../architecture/OWNER-INPUTS.md), [REFERENCE-SPECS.md](../architecture/REFERENCE-SPECS.md), [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 019](../decisions/019-v1-production-hardening-p18-reclamation-and-wave-9-architecture.md)

---

## 1. Executive Recommendation

1. **Configurations & Design Tables (`G-11` #1 / `OR-05`):** Extend `DocumentState` (`packages/kernel/src/document/feature-schema.ts:991`) **additively at `schemaVersion = 1`** with an optional `configurations?: DocumentConfigurationTable` field (mirroring `parameters?` and `parameterBindings?` at lines `1000–1002`), preserving 100% `E-04` `v0`/`v1` compatibility with zero breaking schema bump. Implement pure-TS configuration resolution, deterministic CSV/JSON import/export (`K-08`), and 4 undoable `DocumentCommand` variants in `packages/kernel/src/parameters/configurations.ts`, plus a leak-free (`P-13 = 0`) headless **1-click batch export orchestrator** in `packages/interchange/src/batch/configuration-batch-export.ts` reusing `@sjcad/interchange`'s existing zero-dep `createDeterministicZip` (`packages/interchange/src/3d/zip-writer.ts:124`) and `@sjcad/app`'s existing FSA `LocalFileIoController` (`packages/app/src/persistence/file-io.ts:166`).
2. **13 Golden Projects E2E Acceptance (`OWNER-INPUTS.md` §5):** Honest audit shows **`3/13`** projects (`LG-2`, `MG-1`, `HG-2`) have full blank-doc-to-shop-file headless + UI E2E coverage, **`7/13`** (`LG-1`, `LG-3`, `LG-4`, `LG-5`, `MG-2`, `MG-3`, `HG-3`) have headless coverage with UI/E2E or blank-doc workflow gaps, and **`3/13`** (`MG-4`, `HG-1`, `MG-5`) lack dedicated end-to-end pipelines. Close all 10 remaining gaps in Wave 10 via headless + Playwright E2E acceptance suites (`MG-4` cast buckle, `HG-1` watch case paired with `LG-5`, real out-of-git `GPL-3.0-only` `VoronDesign/Voron-2@V2.4r2` `MG-5` runner, and full `LG-1..5` pipelines) with **zero runtime bundle bloat** from test/bench suites.
3. **`S-06` (`1,000`-Variable Coupled Sketch Solver):** **Promote `S-06` from `DECLARED_GAP` to `MUST_MATCH` (`p95 <= 50 ms` on `desktop`, `gate: 'bench'`) using SJ Cad's existing zero-dependency pure-TS sparse `LDL^T` solver — do NOT add `@salusoft89/planegcs`.** Live empirical benchmarks on this workstation prove `1,000`-var coupled Warren-truss drag **`p95 = 7.121 ms`** (`horology`: `6.888 ms`, `maxResidual = 9.35e-9 mm`, `0` branch flips, near-linear scaling exponent **`0.799`**) and a dense-bandwidth 2D `25×20` coupled grid (`1,000` vars) at **`p95 = 19.686 ms`**, well under `50 ms`. Add one mandatory guardrail: cap Phase 3 dense Jacobi SVD fallback (`dogleg-solver.ts:2004–2031`) at `SPARSE_DENSE_DIAG_MAX_VARS = 256` with a sparse diagnostic fallback for rank-deficient/conflicting large components (`nc > 256`). Registry shifts **`79/25/8 -> 80/25/7`** (`112` total unchanged).

---

## 2. Deep-Dive 1: Configurations & Design Tables (`G-11` #1 / `OR-05`)

### 2.1 Candidate Architecture Matrix (`DocumentState` Schema & Batch Delivery)

| Decision Axis | Option A (Recommended) | Option B (Rejected) | Why Option A Wins |
| :--- | :--- | :--- | :--- |
| **Schema Version** | Stay `CURRENT_DOCUMENT_SCHEMA_VERSION = 1` with optional `configurations?: DocumentConfigurationTable` (same additive pattern as `parameters?` / `parameterBindings?` at `feature-schema.ts:1000–1002`) | Bump `CURRENT_DOCUMENT_SCHEMA_VERSION` to `2` + add `v1 -> v2` migrator | Keeps every `E-04` `v0`/`v1` fixture (`bench-group-e-persist.test.ts:208–260`) and existing `.sjcad.json` files 100% compatible with zero churn; documents without configurations omit the key identically to `parameters`. |
| **Override Semantics** | Override `UserParameterSpec.expression` strings (re-evaluated through `evaluateParameterTable` DAG) + optional per-row `suppressedFeatureIds` | Store raw post-evaluated `mm` numbers bypassing equations | Preserves derived equations (e.g., `cutLength = F + size + T`, `holeSpan = (n - 1) * pitch`) automatically when a single column like `waistSize` changes (`OR-05`). |
| **Multi-File Delivery** | Dual path: (1) direct per-file write via `fileIo.writeExportArtifact()` when FSA Shop Output Folder is active, else (2) single deterministic `.zip` via existing `createDeterministicZip` (`zip-writer.ts:124`) | Trigger `N = 31` separate `<a download>` clicks or add `jszip` dependency | `createDeterministicZip` is already in `@sjcad/interchange` (`+0 B` new dep, `K-08` fixed `1980-01-01` DOS timestamp, CRC-32 verified), avoiding browser multi-download blockers when FSA folder isn't selected. |

### 2.2 Additive `v1` Schema & Headless Kernel Contracts (`packages/kernel`)

**File:** `packages/kernel/src/parameters/configurations.ts` (re-exported via `packages/kernel/src/parameters/index.ts` and `packages/kernel/src/index.ts`).

```ts
/** Single named configuration row in a DocumentConfigurationTable (`G-11` #1, `OR-05`). */
export interface DocumentConfigurationRow {
  /** Stable slug ID (e.g., `'us-36'`, `'eu-95'`, `'default'`); regex `/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/`. */
  readonly id: string;
  /** Human-readable display label (e.g., `'US 36 in — 38.1 mm Heavy'`). */
  readonly name: string;
  /** Optional parameter expression overrides keyed by existing `UserParameterSpec.name`. */
  readonly parameterOverrides: Readonly<Record<string, string>>;
  /** Optional feature IDs explicitly suppressed in this configuration (unioned with base `feature.suppressed`). */
  readonly suppressedFeatureIds?: readonly FeatureId[] | undefined;
  /** Optional deterministic filename suffix / SKU note (zero timestamps). */
  readonly description?: string | undefined;
}

/** Optional serializable design table stored on `DocumentState` (`schemaVersion = 1`). */
export interface DocumentConfigurationTable {
  /** Active configuration row ID (`null` = base document parameter table with no overrides). */
  readonly activeConfigurationId: string | null;
  /** Ordered, unique-ID configuration rows (canonical order preserved on serialization). */
  readonly rows: readonly DocumentConfigurationRow[];
}
```

**Schema & Persistence Integration:**
- **`packages/kernel/src/document/feature-schema.ts:991–1003`:** Add `readonly configurations?: DocumentConfigurationTable | undefined;` to `DocumentState`, and extend `cloneDocumentState` to deep-clone `configurations` (omitting key when undefined or `rows.length === 0 && activeConfigurationId === null`).
- **`packages/kernel/src/document/document-persistence.ts:1555–1566`:** Validate `rawDoc['configurations']` when present: verify unique `row.id` slug syntax, verify `activeConfigurationId === null` or matches a `row.id`, verify every override key exists in `parameters` and evaluates cleanly via `evaluateParameterTable(resolveConfigurationParameters(parameters, row))` (rejecting cycles/unit mismatches/unknown parameters with `DocumentMigrationError('INVALID_SCHEMA', ...)`), and verify `suppressedFeatureIds` entries are strings. Never emit timestamps (`K-08`).
- **`packages/kernel/src/parameters/parameter-types.ts:11–21`:** Extend `ParameterErrorCode` with `'UNKNOWN_CONFIGURATION' | 'DUPLICATE_CONFIGURATION' | 'INVALID_CONFIGURATION_CSV'` (keeping existing error hierarchy unified).

**Undoable `DocumentCommand` Extensions (`feature-schema.ts:1006–1062`):**
```ts
  | { readonly type: 'SET_ACTIVE_CONFIGURATION'; readonly configurationId: string | null }
  | { readonly type: 'UPSERT_CONFIGURATION'; readonly row: DocumentConfigurationRow }
  | { readonly type: 'DELETE_CONFIGURATION'; readonly configurationId: string }
  | {
      readonly type: 'IMPORT_CONFIGURATION_TABLE';
      readonly rows: readonly DocumentConfigurationRow[];
      readonly mode: 'replace' | 'merge';
      readonly activeConfigurationId?: string | null | undefined;
    };
```
Every command runs through `DocumentSession.execute()` snapshot history (`document-session.ts:5108–5270`), guaranteeing 100% deterministic multi-step undo/redo (`F-07`) and atomic validation (every row's overrides + feature bindings validated via `validateFeatureParameterBinding` before state mutation; zero partial state on error).

**Evaluation Hook in `DocumentSession.#syncCache()` (`document-session.ts:2972–3065`):**
1. Resolve active row: `const activeRow = getActiveConfigurationRow(this.#state.configurations);`.
2. **Suppression union (line `2999`):** Effective suppression for `feature.id` is `feature.suppressed === true || activeSuppressedSet.has(feature.id)`. Existing downstream dependency cascade (`getDirectFeatureDependencies`, lines `3003–3007`) and handle eviction (`#releaseCachedBody`, lines `3011–3016`) automatically handle configuration-suppressed features with **`P-13 = 0` leaks**!
3. **Parameter override merge (lines `3033–3036`):** Pass `resolveEffectiveParameters(this.#state.parameters, activeRow)` into `evaluateParameterTable(...)` before `resolveFeatureWithBindings(...)` (`parameter-bindings.ts`). Because `getFeatureSignature(feature)` hashes resolved numeric feature params (`document-session.ts:3067`), switching configurations cleanly reuses unchanged upstream B-Rep bodies and releases invalidated ones automatically.
4. **Cascading cleanup on `DELETE_PARAMETER` / `DELETE_FEATURE`:** `DELETE_PARAMETER` rejects if referenced by a configuration override (unless `unbindReferences: true`, which strips that override key); `DELETE_FEATURE` prunes the deleted `featureId` from all rows' `suppressedFeatureIds`.

**Deterministic CSV & JSON Design-Table Codec (`packages/kernel/src/parameters/configurations.ts`):**
- Canonical CSV header: `id,name,<sortedParam1>,<sortedParam2>,...,@suppress,description` (RFC 4180 escaping, `\n` LF line endings, zero timestamps, sorted parameter columns -> `K-08` byte-identical).
- Special column `@suppress` holds semicolon-separated `FeatureId`s (e.g., `feat-5;feat-7`); empty cells inherit the base `UserParameterSpec.expression` (never fabricating values).
- Pure helpers: `exportConfigurationsToCsv(table, parameters)`, `parseConfigurationsFromCsv(csvText, parameters)` (throws `ParameterError('INVALID_CONFIGURATION_CSV', ...)` on unknown column headers, duplicate IDs, or invalid expressions), plus built-in headless factory `generateBeltSizeFamilyConfigurations(options)` generating the exact `OWNER-INPUTS.md` §3.2 / `belt-template.ts:57–63` US `26–60 in` (`18` rows) and EU `70–130 cm` (`13` rows) = **`31` belt configurations** in one call.

### 2.3 1-Click Batch Export Orchestrator (`@sjcad/interchange` + Worker)

**File:** `packages/interchange/src/batch/configuration-batch-export.ts` (100% headless; zero DOM/Three.js).

```ts
export type BatchExportFormat =
  | 'step-ap214'
  | 'step-ap242'
  | 'stl-binary'
  | '3mf'
  | 'svg-laser'
  | 'dxf-ac1015'
  | 'dxf-clicker-die'
  | 'svg-tiled-belt'
  | 'hpgl';

export interface BatchExportArtifact {
  readonly configurationId: string;
  readonly configurationName: string;
  readonly format: BatchExportFormat;
  readonly filename: string;          // e.g., "<docSlug>/<configId>/<docSlug>-<configId>.step"
  readonly mimeType: string;
  readonly data: Uint8Array | string;
  readonly bytes: number;
  readonly sha256Hint?: string | undefined; // optional pure-TS CRC-32 hex via computeCrc32
  readonly crc32Hex: string;
}

export interface BatchExportManifest {
  readonly schemaVersion: '1.0.0';
  readonly documentName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly configurationCount: number;
  readonly artifactCount: number;
  readonly entries: readonly {
    readonly configurationId: string;
    readonly configurationName: string;
    readonly resolvedParameters: Readonly<Record<string, number>>;
    readonly totalVisibleVolumeMm3: number;
    readonly boundingBox: BoundingBox | null;
    readonly files: readonly { readonly filename: string; readonly format: BatchExportFormat; readonly bytes: number; readonly crc32Hex: string }[];
  }[];
}
```

- **Strict `P-13 = 0` WASM Handle Discipline:**
  - For **B-Rep 3D formats (`STEP`/`STL`/`3MF`)**: Clone the session's `DocumentState` into a dedicated temporary `DocumentSession` (or save/restore `activeConfigurationId` in `try { ... } finally { ... }`), wrap every per-configuration tessellation/export step in `const mark = kernel.checkpoint(); try { ... } finally { kernel.releaseSince(mark); }`, and dispose the temporary session in `finally` (`session.dispose(false)`). Assert `kernel.getActiveShapeCount() === beforeActive && kernel.getWasmShapeCount() === beforeWasm` at batch end.
  - For **2D Leather / Belt Family Batch Export (`SVG`/`DXF`/`Clicker-Die`/`Tiled`/`HPGL`)**: Pure-TS `@sjcad/leather` (`buildBeltPattern` / `buildWalletPatterns` / `buildWatchStrapPatterns`) + `@sjcad/interchange` (`exportToSvg`, `exportToDxf`, `exportClickerDieDxf`, `exportTiled2D`, `exportToHpgl`) — **0 WASM handles allocated**, running all `31` US+EU belt sizes in `< 150 ms`!
- **Deterministic Packaging (`K-08`):** Sort artifacts lexicographically by `filename`, emit `batch-manifest.json` (`JSON.stringify(..., null, 2)`, zero timestamps), and return either the artifact array (for FSA Shop Output Folder direct multi-file write) or a single deterministic stored ZIP buffer via `createDeterministicZip(...)` (`packages/interchange/src/3d/zip-writer.ts:124`).

### 2.4 Minimal-Footprint Workbench UI & Worker RPC Integration (`P-18` Lean)

Keep Wave 10's UI/worker delta strictly aligned with `@hamilton-analyst`'s `<= 494,000 B` (`>= 6,000 B` reserve below immutable `500,000 B`) target:
- **Worker Protocol (`packages/app/src/worker/protocol.ts` + `cad-client.ts` + `cad.worker.ts`):**
  - `DocumentSnapshotPayload` already returns `state: DocumentState` — so `configurations` flows automatically to UI with **zero extra state sync RPC**!
  - Existing `EXECUTE_COMMAND` RPC handles all 4 new `DocumentCommand` mutations automatically (`+0` new command RPCs!).
  - Add strictly **2** new worker RPC pairs:
    1. `IMPORT_CONFIGURATIONS_CSV` / `EXPORT_CONFIGURATIONS_CSV` (or handle CSV import via `IMPORT_CONFIGURATION_CSV` RPC returning updated `DocumentSnapshotPayload` + CSV string on export).
    2. `BATCH_EXPORT_CONFIGURATIONS` -> `CONFIGURATIONS_BATCH_EXPORTED` returning `{ zipBytes: ArrayBuffer (Transferable), zipFilename, manifest, artifacts?: { filename, mimeType, bytes: ArrayBuffer }[] }` (transferring zero-copy `ArrayBuffer`s to avoid `P-17` main-thread long tasks).
- **UI Placement (reusing `panel-helpers.ts` exclusively — zero duplicate DOM helpers):**
  - **`StudioDrawer` Tab 1 (`Params (fx)`, `studio-drawer.ts:426–448`):** Add one compact collapsible section `CONFIGURATIONS & DESIGN TABLE` below `FEATURE PARAMETER BINDINGS`: active config `<select data-testid="config-active-select">`, `+ Add / Update` row editor (`config-id-input`, `config-overrides-input`), `Import CSV` / `Export CSV` buttons (`config-import-csv-btn`, `config-export-csv-btn`), `Belt Family Preset` (`config-belt-preset-btn` — 1 click populates US/EU belt sizes), and compact `<table data-testid="config-table">`.
  - **`StudioDrawer` Tab 4 (`Tier-1 Export`, `studio-drawer.ts:1185–1236`) & `EXPORT` Ribbon:** Add one compact `BATCH EXPORT CONFIGURATIONS` row (`batch-export-format-select` + `batch-export-run-btn` + `batch-export-status`). When `fileIo.getShopOutputFolderName() !== null` (`main.ts:225,1660`), iterate `fileIo.writeExportArtifact()` directly into the Shop Output Folder; otherwise write the single deterministic `.zip` archive via `fileIo.writeExportArtifact(zipFilename, zipBytes, 'application/zip')`.

---

## 3. Deep-Dive 2: 13 Golden Projects Blank-Document-to-Shop-File E2E Acceptance Matrix

### 3.1 Honest Full-Repo Audit (`OWNER-INPUTS.md` §5)

Classification legend:
- **(a) Complete:** Blank-document-to-shop-file headless acceptance + Playwright UI E2E + verified shop output files.
- **(b) Headless-Partial:** Headless unit/interchange coverage exists, but missing full blank-doc-to-shop-file chain, cross-project pairing, or Playwright UI E2E.
- **(c) Missing E2E Pipeline:** Building blocks exist in kernel/interchange, but no dedicated Golden Project blank-doc-to-shop-file acceptance test or runner exists yet.

| ID | Golden Project | Class | Existing Verified Coverage in Repo | Exact Remaining Gap to Close in Wave 10 | Target Shop Files & Key Gates |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **`LG-1`** | Belt family (`OWNER` widths, US `26–60` / EU `70–130`) | **(b)** | `belt-template.ts`; `lg-e2e-interchange.test.ts:106` (US 44 single belt); `bench-group-f-m3-4b.test.ts:424`; `m4-studio-and-params.spec.ts:157` (tiled btn only) | Missing 1-click Configurations batch export across full 31-size US/EU family + hide strip nesting (`L-04`) + dedicated UI E2E building & batch-exporting `LG-1` | 31× SVG/DXF, tiled `1016×610` SVG/DXF (`OR-10`), 0-kerf clicker DXF (`OR-02`/`11`), HPGL, `L-01/03/04`, `X-06/07/08` |
| **`LG-2`** | Bifold / card wallet (`4–6` panels) | **(a)** | `wallet-template.ts`; `lg-e2e-interchange.test.ts:154`; `m4-studio-and-params.spec.ts:118–155`; `07-m4-studio-params-export.handson.ts:156` | Minor: add headless assertion of 1:1 inter-panel stitch-hole pairing across all 3 styles (`OR-12`: turned-edge bifold, minimalist slim, custom) | Multi-panel SVG, DXF (`auditDxf PASS`), multi-die clicker batch DXF, HPGL, nested hide SVG (`L-01/02/05`) |
| **`LG-3`** | Gusseted bag / dopp kit (`3D -> unroll -> gusset -> hardware`) | **(b)** | `gusset-builder.ts`; `lg-e2e-interchange.test.ts:200` (standalone `buildGussetPattern` only; no 3D panel unroll or UI E2E) | Missing blank-doc 3D bag panel build -> `unrollSurface` (`U-03`) -> `buildGussetPattern` (`L-05` `<= 0.05 mm` perimeter & 1:1 stitch-hole pairing) -> hardware markers -> cut/stitch DXF/SVG + UI E2E | Panel + gusset SVG/DXF/clicker/HPGL with paired stitch holes & hardware markers (`U-03`, `L-05`) |
| **`LG-4`** | Molded holster / sheath over 3D blank (`Squish` + `SquishBack`) | **(b)** | `squish-solver.ts`, `squish-back.ts`; `lg-e2e-interchange.test.ts:239` (mesh dome -> `unrollSurface` -> exports; no `SquishBack` stitch/trim round-trip or holster UI E2E) | Missing 3D blank -> `Squish` (`leather-vegtan` `U-04/05`, `0` inverted tris) -> `SquishBack` (`U-06 <= 0.05 mm` stitch/trim curve round-trip) -> cut/stitch DXF/SVG/HPGL + UI E2E | Flattened holster SVG/DXF/clicker/HPGL + strain report (`U-04/05/06`) |
| **`LG-5`** | Watch strap (`20/22 mm` lug, skive zones, pairing w/ `HG-1`) | **(b)** | `watch-strap-template.ts`; `lg-e2e-interchange.test.ts:312` (20/18 dress only; no `22 mm` heavy, no `HG-1` lug-width clearance pairing, no UI E2E) | Missing both `20/18` dress & `22/20` heavy tool strap E2E + explicit `HG-1` lug-width pairing assertion (`0.20–0.40 mm` spring-bar/lug clearance) + skive-zone layer check + UI E2E | Strap SVG/DXF/clicker/HPGL with `SKIVE` + `STITCH` layers (`L-01/02`, `OR-12`) |
| **`MG-1`** | Sheet-metal hopper (`4` trapezoid walls, flanges, bolt pattern) | **(a)** | `m5-3-sheet-metal.test.ts:196`; `m5-3-hlr-and-sheet-metal-export.test.ts:251`; `w6-ui.spec.ts:109–140`; `10-w6-mates-sheet-metal-hlr.handson.ts:111` | **Complete (`a`)** — verify continuity in Wave 10 Golden Matrix summary | Bent 3D STEP, 1:1 flat DXF/SVG (`U-07 <= 1e-6 mm`), 4-view HLR SVG (`X-06`, `K-08`) |
| **`MG-2`** | Two-stage gear reducer (shafts, keys, bearings, H7/g6, BOM) | **(b)** | `m6-2-assembly-fits-mg2-hg2.test.ts:158` (headless fits/BOM/interference); `w6-ui.spec.ts:45` (`gearbox-subassembly` mates/clash UI) | Missing vendor STEP bearing round-trip import (`X-04`) + XCAF AP242 assembly export + BOM CSV/JSON in one unified blank-doc-to-shop-file `MG-2` acceptance test | AP242 XCAF STEP, BOM JSON/CSV, interference report (`0` clashes, `A-01/05/07`, `H-05`) |
| **`MG-3`** | Knee-mill fixture plate (`Bridgeport DRO`, `OR-04`) | **(b)** | `m5-3-setup-package.test.ts:35` (10 holes, 4-hole BCD, Tap M6, 0 G-code); `w5-ui.spec.ts:249` & `w6-ui.spec.ts:109` (DRO UI) | Missing blank `DocumentSession` build (`Box` + `Hole` features + datum origin) -> `MachiningSetupPackage` -> HLR + STEP + DRO Markdown/JSON in one UI E2E | AP242 STEP, Bridgeport DRO MD/JSON (`0` G/M tokens, `<= 305 mm` Y travel), HLR SVG (`F-01`, `OR-04`) |
| **`MG-4`** | **Cast belt buckle** (draft `>= 2°`, flask check, shrink STL/3MF) | **(c)** | Building blocks only: `draft-builder.ts:17`, `surface-analysis.ts:545`, `setup-sheet.ts:557`, `stl-3mf-shrink.test.ts:67` (uses box/cylinder, not a buckle!) | **No `MG-4` buckle model or pipeline exists.** Build full blank-doc parametric cast buckle + E2E + metrology test (§3.2) | Watertight shrink-scaled `STL` & `3MF` (`C83600`/`C65500`, `X-10`), `AP242` STEP, flask advisory MD/JSON (`OR-03`, `U-02`) |
| **`MG-5`** | **Voron 2.4 real assembly import benchmark** | **(c)** | Synthetic 500-part proxy only (`m5-1-benchmark.test.ts:10`, `assembly-benchmark.ts`); `corpus-manifest.ts` has `3` corpora (`fusion360`, `nist`, `abc`) — **no `voron-2.4` entry** | **No real Voron 2.4 out-of-git runner exists.** Add `voron-2.4` (`GPL-3.0-only`) to `corpus-manifest.ts` + `fetch-corpora.mjs` + `replay-corpora.mjs` (§3.4) | Out-of-git real STEP import report: exact part count, `P-14 <= 60 s`, `P-12 <= 2.5 GB`, `P-13 = 0`, `A-03`/`P-10 >= 30 FPS` |
| **`HG-1`** | **Watch case** (middle, bezel, caseback, lugs) | **(c)** | Building blocks only: `setup-sheet.test.ts:224` & `m5-3-setup-package.test.ts:379` (metadata mocks); `solid-dressing.test.ts:371` (10×10 plate) | **No `HG-1` 3D watch case B-Rep or pipeline exists.** Build multi-part horology-profile watch case + `LG-5` pairing + E2E (§3.3) | `AP242` XCAF STEP, shrink-scaled `316L`/`C65500` watertight `STL` & `3MF` (`X-10`), flask advisory, `K-01` |
| **`HG-2`** | Wheel-and-pinion pair (`m=0.05 mm`, arbors, jewel seats) | **(a)** | `m6-1-watch-gears-and-mesh.test.ts`; `m6-2-assembly-fits-mg2-hg2.test.ts:233`; `wave-6-hg2-integration.test.ts`; `w7-ui.spec.ts:117`; `11-w7-horology-workbench.handson.ts:115` | **Complete (`a`)** — verify continuity in Wave 10 Golden Matrix summary | `AP242` XCAF STEP + `H-07` turning handoff (`0` G-code, `H-01/03/06`, `0` overlap) |
| **`HG-3`** | Hand-wound movement (`6497` class: `Ø36.60 × 4.50 mm`, `17` jewels) | **(b)** | `hg3-movement.ts`; `m6-3-hg3-and-specimens.test.ts:43`; desktop `run-benchmarks.mjs:1242–1357` (`4×36` sweep `0` overlap) | Missing blank-doc-to-shop-file AP242 XCAF + BOM + H-04 tolerance-stack package test & optional UI preview/export smoke in `horology-panel.ts` | `AP242` XCAF STEP, 17-jewel BOM, `4,000:1` ratio & `4×36` clearance report (`A-08`, `H-04`) |

### 3.2 `MG-4` Cast Belt Buckle Specification (Blank Doc -> Foundry Pattern Files)

- **Target File:** `packages/interchange/tests/golden/mg4-cast-buckle.test.ts` (headless full-stack acceptance) + UI E2E coverage in `packages/app/e2e/w10-golden-projects.spec.ts`.
- **Parametric B-Rep Model (`DocumentSession`, `machining` profile, driven by `parameters` + `parameterBindings` + `configurations`):**
  - Parameterized by `strapWidth` (default `38.1 mm` / `1.5 in`; configurations for `31.75 mm` `1.25 in` & `38.1 mm` `1.5 in`), `frameBar` (`7.0 mm`), `buckleLen` (`62.0 mm`), `thickness` (`6.0 mm`), `draftDeg` (`2.5 deg >= 2.0 deg` per `CASTING_DRAFT_PRESETS_RAD.investmentBrassHardware` at `draft-builder.ts:18`), `filletR` (`1.2 mm`).
  - Feature tree from blank document: (1) outer frame sketch + blind extrude (`thickness`), (2) inner window cut extrude (`strapWidth + 1.2 mm` clearance × `buckleLen - 2 * frameBar`), (3) tongue-pin crossbar & prong-rest notch cut, (4) `draft` feature (`+Z` pull direction, neutral plane `Z = 0`, `>= 2.0°` on outer & inner vertical sidewalls), (5) edge `fillet` (`1.2 mm`) for wax/resin flow and leather-safe contact.
- **Verification & Shop Outputs:**
  1. `analyzeDraftAngle()` (`packages/kernel/src/surfacing/surface-analysis.ts:545`, `minDraftAngleDeg: 2.0`, `pullDirection: [0, 0, 1]`): assert `undercutFaceCount === 0` (`U-02` PASS).
  2. `evaluateCastingFlaskFit()` (`packages/interchange/src/3d/setup-sheet.ts:557`): verify buckle (`~62 × 52.1 × 6 mm`) fits inside owner's smallest `2.5 × 4 in` (`63.5 × 101.6 mm`) or `3 × 5 in` (`76.2 × 127.0 mm`) perforated investment flask (`recommendedFlaskId !== null`).
  3. Export watertight `STL` (`exportStl`, binary) and `3MF` (`exportThreeMf`) with `shrinkScale` for **`C83600` (`1.0156`, `+1.56%`)** AND **`C65500` (`1.0156`)** AND custom `ShopCalibrationProfileV1` override (e.g. `1.0142`), chord tolerance `0.008 mm <= 0.01 mm` (`RESIN_CHORD_TOLERANCE_RANGE_MM` for `19–50 µm` DLP resin). Assert `auditMeshWatertightness()`: **`0` open edges, `0` non-manifold edges, `X-10` PASS**, scaled bounding box matches `nominal * scaleFactor` within **`<= 1e-4 mm`**, `K-08` byte-identical across 2 runs, and **`P-13 = 0` leaks**.

### 3.3 `HG-1` Watch Case Specification (Middle, Bezel, Caseback, Lugs + `LG-5` Pairing)

- **Target File:** `packages/horology/tests/hg1-watch-case.test.ts` (or `packages/interchange/tests/golden/hg1-watch-case.test.ts`) + UI E2E check.
- **Multi-Part Horology-Profile Assembly (`precisionProfile: 'horology'`, `1e-4 mm` B-Rep, `39.00 mm` OD case sizing `HG-3`'s `Ø36.60 mm` movement):**
  1. **Case Middle + 4 Lugs:** `revolve` (`360°`) axisymmetric middle (`OD 39.00 mm`, movement seat bore `ID 36.65 mm`, total height `8.20 mm`), add 4 parametric lugs via `extrude` (`join`) + `mirror` (X & Y) with exact inner lug-to-lug opening `lugWidthMm` (`20.00 mm` default, `22.00 mm` configuration), `hole` spring-bar bores (`Ø0.85 mm` coaxial through lug tips), edge `fillet` (`0.40 mm`), `draft` (`>= 1.5°` casting-pattern variant via `CASTING_DRAFT_PRESETS_RAD.precisionWatchCase` at `draft-builder.ts:16`), and crown tube bore (`Ø4.20 mm` at 3 o'clock).
  2. **Bezel:** `revolve` stepped snap/press bezel (`OD 39.00 mm`, crystal seat `ID 33.40 mm`, height `2.40 mm`) + `circularPattern` (`12` grip notches or hour indices, `K-05` closure `<= 1e-11 rad`).
  3. **Caseback:** `revolve` screw-down caseback (`OD 38.20 mm`, height `2.10 mm`) with `M35 × 0.5` modeled thread groove (`createThreadGroove` / `HoleFeatureParams` thread mode `'modeled'`) + `circularPattern` (`6` caseback wrench notches).
- **Verification & Shop Outputs:**
  1. `K-01` micro-feature validity (`0.40 mm` fillet, `Ø0.85 mm` spring-bar bore, `0.50 mm` thread pitch survive STEP round-trip with dim error `<= 1e-4 mm`), `checkShapePdq()` `0` VDA 4955 violations.
  2. Export **AP242 XCAF Assembly STEP** (`exportAssemblyToXcafStep`) with 3 named bodies (`CaseMiddle`, `Bezel`, `Caseback`) + CAx-IF validation properties (`K-08` deterministic) AND **`OR-03` cast-pattern watertight `STL` & `3MF`** (`316L` `1.0215` & `C65500` `1.0156`, `0.005 mm` Saturn 4 Ultra chord tol, `X-10` `0` open edges, fits `2.5 × 4 in` investment flask).
  3. **Cross-Vertical `HG-1` <-> `LG-5` Pairing Check:** Instantiate `buildWatchStrapPatterns` (`LG-5`) for `20 mm` and `22 mm` nominal lug widths; assert `caseLugOpeningMm - strapLugEndWidthMm` lies in **`[0.20, 0.40] mm`** (or exact clearance contract matching `watch-strap-template.ts`) and spring-bar pocket diameter accommodates `Ø1.80 mm` spring bar cleanly (`0` interference, `P-13 = 0` leaks).

### 3.4 `MG-5` Real Out-of-Git Voron 2.4 Import Benchmark Specification

Verified directly against GitHub API (`2026-11-28`, zero guessing):
- **Upstream Repository:** `https://github.com/VoronDesign/Voron-2`
- **SPDX License:** **`GPL-3.0-only`** (`https://github.com/VoronDesign/Voron-2/blob/V2.4r2/LICENSE`) — **strictly NEVER committed to Git** (`redistributionAllowed: false`).
- **Pinned Immutable Release Ref:** Tag `V2.4r2` -> commit SHA **`45128487e8e8e4aa113bb2cbfdf5bf6752d242d3`**.
- **Exact STEP Archive:** `CAD/VORON2.4_Assembly.step.zip`
  - Size: **`36,957,755` bytes (`35.25 MiB`)**, Git blob SHA-1 `33e0b866d2eb3eb947408fc21306372a6b2addf3`.
  - Pinned raw URL: `https://raw.githubusercontent.com/VoronDesign/Voron-2/45128487e8e8e4aa113bb2cbfdf5bf6752d242d3/CAD/VORON2.4_Assembly.step.zip`
  - Initial `sha256Checksums`: `PENDING_SHA256_PIN` (strict Zero-Fabrication; real SHA-256 recorded on first local `--accept-licenses --allow-unpinned` fetch).
- **Exact Integration into Existing Corpus Harness (`corpus-manifest.ts`, `fetch-corpora.mjs`, `replay-corpora.mjs`):**
  1. Add `'voron-2.4'` to `CORPUS_IDS` (`corpus-manifest.ts:4`) with `cacheSubdir: 'voron-2.4'`, `metricIds: ['A-03', 'P-10', 'P-12', 'P-14']`, `license: 'GPL-3.0-only'`, `redistributionAllowed: false`.
  2. In `fetch-corpora.mjs`: add deflate-capable ZIP extraction (using Node's built-in `zlib.inflateRawSync` on PKZIP local headers or `unzip -o` fallback, zero new npm deps) to extract `VORON2.4_Assembly.step` inside `.corpus-cache/voron-2.4/` after SHA-256 verification and `.license-ack.json` write.
  3. In `replay-corpora.mjs`: add `replayVoron24Assembly(options)`:
     - **Offline / Uncached / PR CI Behavior (Zero-Fabrication):** If `.corpus-cache/voron-2.4/*.step` is absent or `.license-ack.json` is missing/invalid, return `{ corpusId: 'voron-2.4', status: 'skipped', skipped: SKIPPED_NOT_CACHED_REASON, result: null, leakedHandles: 0 }` with **exit `0`**, **zero network calls**, and **zero synthetic substitution**.
     - **Cached Desktop Execution:** Import via `importAssemblyFromXcafStep(kernel, stepText)` (`packages/interchange/src/3d/xcaf-assembly.ts:520`; fallback to `kernel.importStep` if single-compound), record exact discovered **part count**, **import wall-clock `ms` (`P-14 <= 60,000 ms`)**, **peak RSS / WASM heap (`P-12 <= 2.5 GB`)**, valid-solid count, bounding box, tessellation triangle count, and dispose every handle asserting **`P-13 = 0` leaks**. Record observed part count in `docs/benchmarks/results/` (fulfilling `OWNER-INPUTS.md` §6: *"Record the part count on first import"*). *(Note: exact OCCT WASM import time & XCAF leaf count of the 35.25 MiB Voron ZIP is `Unverified — needs spike` until first desktop fetch.)*

### 3.5 Leather `LG-1`..`LG-5` Blank-Document-to-Shop-File Acceptance Closures

Add `packages/leather/tests/golden/lg-full-acceptance.test.ts` (headless blank-doc-to-shop-file) + `packages/app/e2e/w10-golden-projects.spec.ts` (UI E2E):
- **`LG-1`:** Blank doc -> create `waistSize`, `beltWidth`, `buckleFold`, `tipLength` parameters -> populate 31-row US/EU `DocumentConfigurationTable` -> run 1-click batch export (`SVG` + `DXF` + `OR-10` tiled `1016×610 mm` for sizes `>= 34 in` up to `1714.5 mm` + `OR-02`/`11` 0-kerf clicker-die DXF) + `L-04` hide strip nesting along Horween backbone (`0` defect overlap, grain `<= ±1°`) + UI E2E switching configurations & batch-exporting.
- **`LG-2`:** Verify all 3 `OR-12` wallet styles (bifold turned-edge, slim raw-edge, custom) assert exact 1:1 stitch-hole pairing across mated panel edges (`L-05`) and clean `L-02` seam allowances.
- **`LG-3`:** Blank doc -> build 3D developable dopp-kit body loft/panel -> `unrollSurface` (`U-03` area rel `<= 1e-6`) -> `buildGussetPattern` matching unrolled perimeter (`L-05 <= 0.05 mm`, equal stitch-hole counts) -> place D-ring/zipper hardware markers -> export cut/stitch SVG/DXF/clicker/HPGL + UI E2E selecting `gusset` template & exporting.
- **`LG-4`:** Blank doc -> 3D double-curved holster blank surface -> `unrollSurface` (`Squish` w/ `leather-vegtan` `U-04/05`, `0` inverted tris, symmetry `<= 1e-6`) -> define 2D stitch & trim curves -> `squishBackCurve` (`U-06 <= 0.05 mm` 3D round-trip) -> export cut/stitch SVG/DXF/HPGL + UI E2E.
- **`LG-5`:** Build both `20/18 mm` dress & `22/20 mm` heavy watch straps (`OR-12`), verify skiving zone polygons (`SKIVE` layer), `Ø2.0 mm` sizing holes (`DRAG_KNIFE_TIGHT_RADIUS` warning in HPGL), `HG-1` lug-width fit clearance (`0.20–0.40 mm`), and UI E2E selecting `watch-strap` & exporting.

---

## 4. Deep-Dive 3: `S-06` (`1,000`-Variable Coupled Sketch Solver) Empirical Evaluation

### 4.1 Live Empirical Benchmark Results (2026-11-28, Ryzen 9 3950X, Node v26.13.1)

Executed directly against unmodified `packages/kernel/src/sketch/solver/{dogleg-solver,sparse-linear-algebra}.ts` using the exact `S-05` `buildCoupledTrussSketch()` topology (`packages/kernel/tests/bench-perf.ts:98–238`, 1 rotational DOF, 1 mm tip drag/frame, V8 JIT warmed, `1` warm-up + `5` cold runs / `10` drag runs), plus a harsher high-bandwidth **2D triangulated `25 × 20` grid (`1,000` vars, `997` eqs, `1` DOF)**:

| Topology & Profile | Vars (`nc`) | Eqs (`mc`) | `J` nnz | `LDL^T` `lNnz` | Cold `p50` / `p95` (ms) | Drag `p50` / `p95` (ms) | Max Residual (mm) | Branch Flips | Peak Drag Heap Delta |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | :---: | ---: |
| **Warren Truss** (`machining`, `1e-5`) | `150` | `149` | `590` | `510` | `0.759` / `1.280` | `1.267` / `1.492` | `6.88e-8` | `0` | `1.47 MB` |
| **Warren Truss** (`machining`, `1e-5`) | `400` | `399` | `1,590` | `1,385` | `1.838` / `2.111` | `2.459` / `2.685` | `6.01e-8` | `0` | `2.57 MB` |
| **Warren Truss** (`machining`, `1e-5`) | **`1,000`** | **`999`** | **`3,990`** | **`3,485`** | **`2.693` / `4.833`** | **`5.768` / `7.121`** | **`8.82e-8`** | **`0`** | **`6.63 MB`** |
| **Warren Truss** (`horology`, `1e-6`) | **`1,000`** | **`999`** | **`3,990`** | **`3,485`** | **`2.619`** *(1-shot)* | **`5.532` / `6.888`** | **`9.35e-9`** | **`0`** | **`3.93 MB`** |
| **2D `25×20` Grid** (`horology`, `1e-6`) | **`1,000`** | **`997`** | `~3,940` | higher 2D fill | **`6.031`** *(1-shot)* | **`19.399` / `19.686`** | **`1.23e-12`** | **`0`** | — |

- **Measured Scaling Exponents (Warren Truss, `machining`):**
  - Warm drag `150 -> 400`: **`0.676`**; `400 -> 1,000`: **`0.930`**; overall `150 -> 1,000`: **`0.799`** (sub-linear / $O(n)$!).
  - Cold solve `150 -> 1,000`: **`0.668`**.
- **Headroom vs Target (`<= 50 ms` p95):** **`7.0×`** margin on the `S-05`-class truss (`7.121 ms <= 50 ms`) and **`2.54×`** margin even on a dense 2D `25×20` coupled grid (`19.686 ms <= 50 ms`), while achieving **`<= 9.35e-9 mm` residual** (`> 100×` tighter than the `1e-6 mm` `horology` requirement) and **`0` branch flips**.

### 4.2 Candidate Solver Evaluation Matrix

| Candidate | `1,000`-Var Drag `p95` | `P-18` JS / WASM Cost | License & Worker Hygiene | Verdict |
| :--- | :---: | :---: | :--- | :--- |
| **SJ Cad Pure-TS Sparse `LDL^T` (`dogleg-solver.ts` + `sparse-linear-algebra.ts`)** | **`7.12 ms`** (truss) / **`19.69 ms`** (2D grid) | **`~+250 B` Br11** (Phase 3 guard only), `0 B` WASM | Zero external deps; 100% headless; `0` WASM handles | **RECOMMENDED** |
| **`@salusoft89/planegcs` (FreeCAD PlaneGCS WASM)** | `~10–30 ms` *(est.)* | `+150–400 KB` WASM + glue JS (breaches `P-18` JS/WASM budget) | LGPL-2.1 separate Emscripten runtime, dual memory heap, breaks unified `S-04` diagnostics | **REJECTED (unnecessary)** |

### 4.3 Critical Bottleneck Identified & Required Phase 3 Guardrail

Inspection of `packages/kernel/src/sketch/solver/dogleg-solver.ts` uncovered **one real scaling trap** that MUST be closed before promoting `S-06`:
- **Root Cause (`dogleg-solver.ts:1168–1184` & `2003–2031`):** `analyzeConvergedFullRank()` only handles converged full-row-rank components (`mc <= nc`, `compMaxRes <= solverTol`, non-zero pivots). If a user adds **1 redundant constraint (`mc = 1001 > nc = 1000`)** or **1 conflicting constraint (`compMaxRes > solverTol`)** on a `1,000`-var sketch, `analyzeConvergedFullRank()` returns `null`, falling through to **lines `2023–2031`**: allocating an `8 MB` dense `Float64Array(mc * nc)` and running $O(mn^2)$ dense Jacobi `computeSvd(jMat, mc, nc, { fullU: true, fullV: true })` + dense `computeColumnPivotedQr` — which stalls for tens of seconds at `n = 1,000`!
- **Required Fix (`SPARSE_DENSE_DIAG_MAX_VARS = 256`):**
  1. Keep 100% exact dense SVD + Column-Pivoted QR diagnostics unchanged for all components with `nc <= 256` (preserving `S-04` minimal-conflict/redundancy attribution 100%).
  2. For `nc > 256` when `analyzeConvergedFullRank()` returns `null`:
     - If `compMaxRes > solverTol`: run **O(mc) sparse residual conflict attribution** (mark owner constraints with `|r[row]| > solverTol` into `conflictingSet`, set `hasLeftNullspaceConflict = true`, estimate `rank` via regularized sparse `LDL^T` pivot count) — zero `mc * nc` dense allocation!
     - If `compMaxRes <= solverTol` (rank-deficient / redundant): run **sparse `LDL^T` pivot-drop scan** on `J J^T` (rows whose unregularized pivot `< SPARSE_EXACT_PIVOT_TOL` map to `redundantSet`, computing `rank = mc - zeroPivotCount`, `dof = Math.max(0, nc - rank)`).
  3. **Symbolic cache (`SymbolicGramCache`, line `1887`):** Confirm 16-entry LRU cache keys `(mc, nc, rowPtr, colIdx)` cleanly at `n = 1,000` (`~140 KB` per cached 1,000-var pattern -> `<= 2.2 MB` worst-case full cache; safe).

### 4.4 Metric Registry & ADR `011` Promotion Impact

- **Recommended Tier:** Promote **`S-06`** from `DECLARED_GAP` -> **`MUST_MATCH`** (NOT `BEAT`: commercial sparse 2D solvers like D-Cubed/SolidWorks solve `1,000`-var sketches `< 50 ms`, so matching `<= 50 ms` is honest competitive parity per ADR `011` §3).
- **Updated Spec (`packages/kernel/src/bench/metric-registry.ts:314–329`):**
  - `title`: `'Large sketch: 1,000 coupled variables drag-solve latency (p95, sparse pure-TS LDL^T)'`
  - `target: 50`, `targetSummary: '<= 50 ms (p95) at 1,000 coupled vars, residual <= 1e-6 mm, 0 branch flips'`, `tier: 'MUST_MATCH'`, `gate: 'bench'`, `hostClass: 'desktop'`, `milestone: 'Wave 10'`, remove `gapReason`.
- **Registry Count Delta:** **`79 MUST_MATCH | 25 BEAT | 8 DECLARED_GAP` -> `80 MUST_MATCH | 25 BEAT | 7 DECLARED_GAP`** (`112` total unchanged; `verify: 74 | bench: 26 | report_only: 12` unchanged).
- **Coordinated Updates Required:** `packages/kernel/src/bench/metric-registry.ts:64,314–329`, `packages/kernel/tests/bench-registry.test.ts:37–39,63–66,205–250`, `packages/kernel/tests/bench-perf.ts` (`benchmarkS06LargeSketch()`), `packages/kernel/scripts/run-benchmarks.mjs`, and ADR `011` §8 amendment.

---

## 5. Golden Verification Strategy

1. **Configurations & Batch Export (`G-11` #1 / `OR-05`):**
   - Unit + property tests in `packages/kernel/tests/configurations.test.ts`: `v0`/`v1` backward compatibility (`E-04` fixtures pass unmodified), CSV/JSON `K-08` round-trip byte identity, cyclic/unit-mismatch/unknown-param rejection, multi-step undo/redo (`F-07`) across `SET_ACTIVE_CONFIGURATION`/`UPSERT`/`DELETE`/`IMPORT`, and feature-suppression dependency cascade with `P-13 = 0`.
   - Batch export tests in `packages/interchange/tests/batch/configuration-batch-export.test.ts`: `31`-size US/EU `LG-1` belt batch (`SVG` + `DXF` + `OR-10` tiled + `OR-02` clicker-die) AND multi-size 3D `MG-4` buckle batch (`STEP` + shrink-scaled `STL`/`3MF`) verifying `readStoredZip()` CRC-32 integrity, `K-08` byte determinism, exact dimensional parity per row, and **`P-13 = 0`** WASM handle leaks.
2. **13 Golden Projects Acceptance:**
   - Dedicated headless acceptance suites (`mg4-cast-buckle.test.ts`, `hg1-watch-case.test.ts`, `lg-full-acceptance.test.ts`, `mg2-mg3-hg3-acceptance.test.ts`) + out-of-git `voron-2.4` corpus manifest/skip tests in `bench-corpus-manifest.test.ts` (asserting strict offline uncached skip with `0` network calls).
   - Playwright E2E suite `packages/app/e2e/w10-golden-projects.spec.ts` covering Configurations CSV/belt-family switch + 1-click batch export + `LG-1/3/4/5` & `MG-4` UI workflows (`E-05` `0` console/page/WebGL errors).
3. **`S-06` Sparse Solver:**
   - Unit regression in `packages/kernel/tests/sparse-linear-algebra.test.ts`: verify `1,000`-var redundant (`mc = 1001`) and conflicting (`compMaxRes > solverTol`) sketches complete in `< 50 ms` via the `SPARSE_DENSE_DIAG_MAX_VARS = 256` guard (no dense SVD stall) while `nc <= 256` `S-04` exact diagnostics remain 100% unchanged.
   - Desktop `npm run bench`: `S-06` passes `p95 <= 50 ms`, `residual <= 1e-6 mm`, `0` branch flips (`98/112` measured, `73/80` parity).

---

## 6. Risks, Unknowns & Proposed ADR `020` Outline for `@adams`

- **Risks & Mitigations:**
  1. *`P-18` Budget Tightness (`16,675 B` reserve below `500,000 B`):* Keep Configurations UI strictly inside `studio-drawer.ts` reusing `panel-helpers.ts`, reuse existing `createDeterministicZip` & `file-io.ts`, and keep all Golden Project acceptance suites in `tests/` + `e2e/` (`+0 B` runtime). Coordinate exact per-track `P-18` ceiling (`<= 494,000 B`) with `@hamilton-analyst`'s `A6`.
  2. *Voron 2.4 (`MG-5`) Desktop WASM Memory/Time (`Unverified — needs spike`):* `VORON2.4_Assembly.step.zip` is `35.25 MiB` compressed (uncompressed STEP may exceed `150–300 MB` text!). Enforce strict out-of-git caching (never run in PR CI), stream-check file size, and add an explicit `OOM / > 2.5 GB` diagnostic catch in `replayVoron24Assembly` so desktop benchmarking fails honestly if `wasm32` linear heap is exceeded.
  3. *Layer 2 Golden Impact:* Adding the `CONFIGURATIONS` section inside `studio-drawer.ts` Tab 1 (`Params (fx)`) and batch export row inside Tab 4 (`Tier-1 Export`) affects `07-m4-studio-params-export.handson.ts` (and new `14-w10-configurations-golden.handson.ts`). Isolate all `studio-drawer.ts` / `main.ts` / `styles.css` changes to ONE dedicated Wave 10 UI integrator track with a single atomic Layer 2 golden refresh.
- **Proposed ADR `020` Outline (`Wave 10 Architecture`):**
  1. §1 Additive `v1` `DocumentConfigurationTable` Schema & Headless Batch Export Contract (`G-11` #1 / `OR-05`)
  2. §2 `S-06` Promotion (`DECLARED_GAP -> MUST_MATCH`, `p95 <= 50 ms`, `80/25/7`, ADR `011` §8 amendment) & Phase 3 `SPARSE_DENSE_DIAG_MAX_VARS = 256` Guardrail
  3. §3 13 Golden Projects Blank-Doc-to-Shop-File Acceptance Matrix (`MG-4`, `HG-1`, `LG-1..5`, `MG-2/3`, `HG-3`) & Out-of-Git `GPL-3.0-only` `VoronDesign/Voron-2@V2.4r2` (`MG-5`) Policy
  4. §4 Disjoint Multi-Track Wave 10 Split (e.g., Phase 10A: Track A `Kernel Configs + S-06 Guard` || Track B `Interchange Batch + MG-4/HG-1/LG/MG-5 Golden Acceptance` -> Phase 10B: Track C `Lean Config/Batch UI + E2E + Atomic Layer 2`) & Dual `@jay` + `@hamilton` `H6` Gates.
