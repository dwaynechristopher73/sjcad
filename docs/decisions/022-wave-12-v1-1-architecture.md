# ADR 022: Wave 12 (`v1.1.0`) Architecture — Mandatory Stage 0 `P-18` Reclamation, Product Realism (`R14b`), Leathercraft Knowledge & Multi-Machine CAM (`OR-17`), and Post-`v1.0.0` Corpus Remediation (`F-02`/`X-05`)

- **Status:** Accepted (Unified Wave 12 Architecture Baseline — supersedes draft `022-wave-12-leather-knowledge-and-stitch-lace-engine.md` on `feat/wave-12-leather-knowledge-engine`)
- **Date:** 2026-11-30
- **Milestone:** Wave 12 (`v1.1.0`: Pre-Wave Hygiene -> Stage 0 `W12-STAGE0-P18-RECLAMATION` -> Phase 12A `W12-PRODUCT-REALISM-CORE` || `W12-LEATHER-KNOWLEDGE-AND-CAM` || `W12-CORPUS-REMEDIATION` -> Phase 12B `W12-APP-INTEGRATION` -> Stage Close `chore/wave-12-close` -> tag `v1.1.0`)
- **Depends On:** [ADR 009](./009-live-browser-and-ci-verification.md), [ADR 011](./011-competitive-benchmarks-and-parity-gates.md), [ADR 012](./012-multi-team-wave-architecture.md), [ADR 013](./013-test-strength-gates.md), [ADR 020](./020-wave-10-golden-projects-configurations-and-s06.md), [ADR 021](./021-wave-11-scorecard-closure-and-v1-ga.md)
- **Grounded In:**
  - [R15-wave-12-product-realism-knowledge-and-corpus-remediation.md](../research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md) (`@franklin`: side-track collision & ADR/OR registry audit, `43eafd7` realism integration & `hide-library.ts` `physicsProfileId` FK bridge, `3386a30` `OR-17` catalog externalization, 8-layer leather CAM & Tajima `.dst` exporter, clicker tonnage unit bridge, `DFM-L01`/`DFM-ST-04` harmonization, and root-cause `F-02`/`X-05` remediation specs)
  - [A8-wave-12-p18-reclamation-and-v1-1-metrology.md](../analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md) (`@hamilton`: `670e598` `P-18` forensic anatomy proving naive Wave 12 breaches `500,000 B` by `~+44 KB`, ranked Stage 0 levers `W12-R1`..`W12-R5a`, `W12-R5b`/`W12-R6` footprint controls, `Q-01` `13 -> 16` StrykerJS shard split, `Q-02`/CI timing envelopes, physical shop hardware safety audit, and mandatory Brief `H8` `H8-T1..H8-T8` metrology veto gate)
- **Immutable Locks:** `docs/architecture/NORTH-STAR.md` remains **100% immutable**. `scripts/check-bundle-size.mjs` (`DEFAULT_JS_LIMIT_BYTES = 500_000`, `DEFAULT_WASM_LIMIT_BYTES = 5_000_000`, static Brotli `q=11` summing every `*.js` under `packages/app/dist/assets/`) and `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`) remain **100% immutable and unweakened**. Strictly **`3` `.js` assets** (`index`, `cad.worker`, `occt-wasm`), **`+0 B` WASM rebuild (`4,620,162 B`)**, **`dist/sw.js < 5,000 B`**, the **Single-Side Worker Guard** (`0` runtime imports of `@sjcad/{interchange,leather,horology,assembly,cam}` on the main UI thread), **`0` corpus CAD files in Git**, and **`0` network calls in PR CI / `npm run verify`** hold throughout Wave 12 and `v1.1.0`.

---

## Context

`v1.0.0` GA (`main` commit `670e598`, annotated tag `v1.0.0`, Wave 11 Stage Close `552efaf`) shipped green across all three QA layers: `815/815` Vitest across `150` files, `30/30` Playwright E2E, `64/64` Layer 2 (`01`–`14`), `0` ESLint warnings (`eslint.baseline.mjs` deleted), `Q-02` V8 coverage (`88.73%` headless / `93.83%` Tier-A app), `Q-01` StrykerJS (`62,281` mutants across `13` shards / `6` packages, `0` runtime errors), `E-02` 3-OS CI byte parity (`25/25` Lead Score), and `106/112` Scorecard (`78/80` Parity PASS + `25/25` Lead PASS + `A-04` report-only + `2` Owner-Dispositioned `ADR 021` §7 external-corpus rows `F-02 = 91.42%` / `X-05 = 96.6%`).

Four high-value engineering streams converged immediately after `v1.0.0` and must be integrated without regressions, ADR/OR collisions, or `P-18` bundle breaches:
1. **Hard `P-18` Headroom Wall:** Clean `main` (`670e598`) sits at **`491,492 B / 500,000 B`** (`8,508 B` reserve). Empirical measurement (`A8` §1.2) proves that merging `feat/product-realism-belts-buckles-watches` (`43eafd7`, `+8,740 B`) alone lands at `~500,232 B` (`FAIL`), and naively wiring `OR-17`'s 8 leather knowledge modules (`3386a30`, `+34,090 B`) plus CAM/UI (`~+8,000–12,000 B`) breaches `500,000 B` by `~+44 KB`. Dynamic `import()` chunks cannot reduce `P-18` because `scripts/check-bundle-size.mjs` sums all `*.js` files in `dist/assets/`.
2. **Side-Track Registry Collisions:** Four parallel side-tracks (`PR #90`, `PR #91`, `PR #94`, `PR #96+#97`, `43eafd7`, `38647de`, and uncommitted Madison Execution Monitor) introduced overlapping `R14`, `ADR 021`, `ADR 022`, and `OR-15` identifiers plus a shared `packages/app/pwa-sw-plugin.ts` edit.
3. **Shop-Floor Realism & Knowledge Integration Gaps:** `hide-library.ts` (`43eafd7`) and `material-physics.ts` (`38647de`) need a zero-duplication foreign-key bridge; `clicker-die.ts` (`tons/in`) and `leather-dfm.ts` (`lbf/mm`) carry a `78.74×` unit mismatch unless explicitly bridged; `DFM-L01` (`2.0 mm`) and `DFM-ST-04` (`3.0 mm`) require clear non-weakened labels; `DFM-L04` CO₂ laser bans require a hard zero-byte export interlock; `cad.worker.ts:1182` on `43eafd7` omits `packed.transferables` on belt `preview3D`; and `@sjcad/leather` (`36.56%` vs `36%` break floor) requires `Q-01` shard expansion (`13 -> 16`) with `>= 50%` per-file kill rates on new `OR-17` modules.
4. **Post-`v1.0.0` External Corpus Remediation (`F-02` & `X-05`):** Ground-truth schema analysis (`R15` §4) isolated exact pure-TS + already-compiled `occt-wasm@5.18.6-sjcad.1` remediation paths (`makeEllipseArcOriented`, `makeBSplineEdge`, `extrude_bodies` UUID tracking, signed `TwoSides` interval extrusion, and staged `fixShape`/`healSolid`/`removeDegenerateEdges` + `tessellateRelative`) with `+0 B` WASM rebuild and zero tolerance weakening.

---

## Decisions

### 1. Canonical ADR, Research-ID & Owner-Requirement (`OR`) Registry Lock + Pre-Wave Hygiene Gate

All numbering collisions across `main`, open PRs, and side-track branches are permanently resolved as follows (superseding `A8`'s passing reference to `R15-*` for `43eafd7` and superseding `38647de`'s draft `ADR 022`):

| Registry | Canonical ID | Canonical Path / Scope | Collision Resolved | Target PR / Stage |
| :--- | :---: | :--- | :--- | :--- |
| **ADR** | **`ADR 021`** | `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md` | **Locked on `main` (`670e598`)** — PR #94 vacates `021` | Merged (`v1.0.0`) |
| **ADR** | **`ADR 022`** | `docs/decisions/022-wave-12-v1-1-architecture.md` (this ADR) | Supersedes `38647de` draft `022-wave-12-leather-knowledge-and-stitch-lace-engine.md` | `docs/plan-wave-12` |
| **ADR** | **`ADR 023`** | `docs/decisions/023-subagent-execution-and-task-compliance-monitor.md` | Renumbered from uncommitted Madison Monitor draft `022-...` | Pre-Wave Tooling PR (`+0 B`) |
| **ADR** | **`ADR 024`** | `docs/decisions/024-platform-science-manual-and-calculation-audit.md` | Renumbered from PR #94 (`5855852`) colliding `021-...` | Standalone Rebase PR #94 (`+0 B`) |
| **Research** | **`R14`** | `docs/research/R14-wave-11-scorecard-closure-and-v1-ga.md` | **Locked on `main` (`670e598`)** | Merged (`v1.0.0`) |
| **Research** | **`R14b`** | `docs/research/R14b-product-realism-belts-buckles-straps-watches.md` | Renamed from `43eafd7`'s colliding `R14-...` | Wave 12 Phase 12A Track A |
| **Research** | **`R15`** | `docs/research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md` | Wave 12 master research specification (`@franklin`) | `docs/plan-wave-12` |
| **Analysis** | **`A8`** | `docs/analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md` | Wave 12 systems/hardware/metrology analysis (`@hamilton`) | `docs/plan-wave-12` |
| **Owner Req** | **`OR-14`** | Toggleable Universal Hover-Help (PR #90) | Unchanged (impl Wave 13) | Pre-Wave Docs PR (`+0 B`) |
| **Owner Req** | **`OR-15`** | Offline Virtual Machine Accuracy & Preflight Verifier (PR #91) | **PR #91 retains `OR-15`** (paired with `OR-16`, impl Wave 13) | Pre-Wave Docs PR (`+0 B`) |
| **Owner Req** | **`OR-16`** | Material-Driven Shrinkage, Expansion & Mold Sizing Advisor (PR #91) | Unchanged (impl Wave 13) | Pre-Wave Docs PR (`+0 B`) |
| **Owner Req** | **`OR-17`** | Embedded Leathercraft, Multi-Layer Physics, Belt Sizing & Stitch/Lace Knowledge Engine | Appended in Wave 12 Phase 12A Track B | **Wave 12 (`ADR 022`)** |
| **Owner Req** | **`OR-18`** | Platform & Science Manual + Executable Calculation Audit + Offline `/manual.html` | Renumbered from PR #94's colliding `OR-15` | Standalone Rebase PR #94 (`+0 B`) |

**Pre-Wave Hygiene Gate (Fast-Track `+0 B` JS PRs before or cleanly coordinated with Stage 0):**
1. **PR-H1 (Docs — `+0 B`):** Rebase & merge `PR #90` (`OR-14`) and `PR #91` (`OR-15`/`OR-16`) onto `main`, locking `OR-14`..`OR-16` in `docs/architecture/OWNER-INPUTS.md`.
2. **PR-H2 (Agent Tooling — `+0 B`):** Consolidate `PR #96` & `PR #97` (reconciling `.agents/rules/05-swarm-preference.md`) plus uncommitted **Madison Execution Monitor** renumbered to **`ADR 023`** (updating internal `ADR 022` refs in `.agents/skills/agent-monitor/SKILL.md` and `.agents/rules/07-agent-monitor.md` -> `ADR 023`; strictly excluding `__pycache__/*.pyc` and adding `__pycache__/` to `.gitignore`).
3. **PR-H3 (Standalone Rebase PR #94 — `+0 B`):** Rebase `feat/platform-science-manual` onto `main`, renumbering `ADR 021` -> **`ADR 024`** and `OR-15` -> **`OR-18`**, and coordinating its single `packages/app/pwa-sw-plugin.ts` precache edit cleanly with Stage 0 (either merged right before Stage 0 or rebased right after Stage 0).
4. **Redundant Working-Tree `docs/knowledge/` Note:** Verified 100% SHA-256 identical to `b8b171f` on `feat/wave-12-leather-knowledge-engine` (`17/17` files, `0` diffs); absorbed canonically in Phase 12A Track B.

---

### 2. Mandatory Stage 0 `P-18` Reclamation & Offline `/knowledge/*.json` Architecture

**Binary Rule (`A8` §1):** **NO Wave 12 feature code merges until Stage 0 (`W12-STAGE0-P18-RECLAMATION`, branch `chore/wave-12-seam-prep`) achieves `P-18 <= 468,000 B` (target `<= 465,000 B`)** across strictly **`3` `.js` assets** (`index`, `cad.worker`, `occt-wasm`), `dist/sw.js <= 3,000 B` (`< 5,000 B` cap), **`+0 B` WASM (`4,620,162 B`)**, **`0` behavior changes**, **`64/64` Layer 2 (`01`–`14`) `0.0000%` unintended drift**, and **`H8-T1` PASS**.

Stage 0 executes four mandatory zero-behavior-change reclamation levers plus one conditional buffer lever:
1. **`W12-R2` (`-7,500 to -10,500 B`, `index`):** Consolidate raw `createEl()` DOM boilerplate across `property-manager.ts`, `property-manager-construct.ts`, `ribbon.ts`, `sketch-advanced-popover.ts`, `studio-drawer.ts`, `machinery-panel.ts`, and `horology-panel.ts` onto `packages/app/src/ui/panel-helpers.ts`, plus shared numeric-draft validator helper across `m3-construct-drafts.ts` and `m34c-drafts.ts` (preserving every `data-testid`, CSS class, ARIA attr, and `@sjcad/app` Tier-A coverage `>= 93.0%`).
2. **`W12-R5a` (`-6,150 to -6,800 B`, `cad.worker` + `index`):** Introduce SJ Cad's offline SW-precached static reference data seam (`packages/app/public/knowledge/shop-catalogs-v1.json`, served from `dist/knowledge/shop-catalogs-v1.json` -> **`+0 B` `P-18` JS**):
   - Add **`'.json'`** to `PRECACHE_EXTENSIONS` in `packages/app/pwa-sw-plugin.ts:14` (and verify offline `/knowledge/*.json` loading under `COOP`/`COEP` headers in `packages/app/tests/pwa-sw.test.ts` + `E-01` Playwright offline test).
   - Externalize strictly declarative static data tables (zero executable JS, zero `eval`) from existing `v1.0.0` modules: `STARTER_SHOP_TOOL_LIBRARY` (`packages/cam/src/library/tool-library.ts`), `GLYPH_TABLE` (`packages/kernel/src/sketch/sketch-project-text.ts`), `shrink-presets.ts`, `OWNER_HIDE_LIBRARY`/`OWNER_TANNERIES` (`packages/leather/src/hide-library.ts`), `kerf-library.ts`, and static HTML/CSS report stylesheet template in `setup-sheet.ts`.
   - Headless Node packages store declarative tables in dedicated `*-catalog-data.ts` leaf modules imported directly and synchronously by Vitest (**`0` `node:fs` in `packages/*/src/`**, **`0` imports from `packages/app`**, keeping `boundaries.test.ts` 100% green). During Vite browser/worker builds ONLY, a tiny build-safe Vite externalization plugin (`packages/app/vite.config.ts` + `packages/app/knowledge-pack-vite-plugin.ts`) swaps those `*-catalog-data.ts` leaves with empty runtime hydration stores so **`0 B`** of static catalog data enters `dist/assets/*.js`; both `cad.worker.ts` (during `INIT`) and main-thread `packages/app/src/main.ts` (for `GLYPH_TABLE` used by `sketch-session.ts`) hydrate once via SW-cached `fetch('/knowledge/shop-catalogs-v1.json')`.
3. **`W12-R3` (`-6,500 to -8,500 B`, `cad.worker`):** Replace `resolveUiCamTool` (`443` LOC in `cad.worker.ts:4946`) with direct lookup against hydrated `STARTER_SHOP_TOOL_LIBRARY`, and factor shared `withCheckpointAndMeshReply`, `packMultiSolidPayload`, and `validateFiniteSpec` helpers while preserving exact `protocol.ts` wire shapes and `P-13 = 0` `checkpoint()`/`releaseSince()` pairing.
4. **`W12-R4` (`-1,100 to -2,571 B`, `index`):** Export display-only `@sjcad/kernel/sketch-spline-eval` subpath (`packages/kernel/package.json` + `src/sketch/sketch-spline-eval.ts`) and rewire **both** `packages/app/src/sketch/sketch-overlay.ts` and `packages/app/src/sketch/sketch-session.ts` (with optional one-shot button-triggered Worker offload of `sketch-modify` / `sketch-project-text` via `protocol.ts`/`cad-client.ts`, keeping interactive drag/snap 100% on main thread for `P-11`) so `index` eliminates duplicated full `sketch-spline.ts` (`-1,097 B` exact).
5. **`W12-R1` (`-1,200 to -2,400 B`, Conditional ONLY):** Trim verified unused `SpotLight`/`PointLight`/`RectAreaLight` & `Clearcoat`/`Anisotropy` PBR uniform branches in `packages/app/three-browser-vite-plugin.ts` **ONLY** if `W12-R2` + `W12-R5a` + `W12-R3` + `W12-R4` do not clear **`<= 468,000 B`**.

**Binding Per-Stage `P-18` Hard Cap Ladder (`scripts/check-bundle-size.mjs` `500,000 B` immutable):**
- **Stage 0 (`chore/wave-12-seam-prep`):** **`<= 468,000 B`** (target `<= 465,000 B`; `>= 32,000 B` reserve), `dist/sw.js <= 3,000 B`
- **Phase 12A Track A (`feat/wave-12-track-a`):** **`<= 470,000 B`** (`+0 B` app/worker wiring; compact `hide-library.ts` swatches), `dist/sw.js <= 3,000 B`
- **Phase 12A Track B (`feat/wave-12-track-b`):** **`<= 470,000 B`** (`+0 B` app JS; `OR-17` prose externalized to `leather-knowledge-v1.json`, barrels deferred to Track D), `dist/sw.js <= 3,400 B`
- **Phase 12A Track C (`feat/wave-12-track-c`):** **`<= 471,200 B`** (`<= +1,200 B` `cad.worker` cap for `occt-wasm-kernel.ts` native ellipse/BSpline & `healImportedShape`; `fusion-gallery-translator.ts` & `replay-corpora*.mjs` are `+0 B` Node-only), `dist/sw.js <= 3,400 B`
- **Phase 12B Track D (`feat/wave-12-track-d`) & Stage Close (`v1.1.0`):** **`<= 495,000 B`** (**`>= 5,000 B` reserve** below immutable `500,000 B`, strictly `3` `.js` assets, `WASM = 4,620,162 B <= 5,000,000 B`, `dist/sw.js < 5,000 B`). Apply `W12-R6` shared helper compaction if needed before ever touching `495,000 B`.

---

### 3. Unified Product Realism (`R14b`), Leathercraft Knowledge Engine (`OR-17`) & Multi-Machine CAM Contracts

1. **Zero-Duplication `hide-library.ts` <-> `material-physics.ts` Foreign-Key Bridge (`R15` §2.3):**
   - `packages/leather/src/hide-library.ts` owns shop tannery supply & visual PBR metadata (`17` swatches + `6` metallic hardware finishes), carrying a required `physicsProfileId: string` foreign key referencing `LEATHER_PHYSICS_CATALOG` in `packages/leather/src/materials/material-physics.ts` (single source of mechanical/chemical/DFM truth; zero duplicated physical properties).
   - Shared 3D B-Rep helper boilerplate across `belt-3d-builder.ts` and `buckle-3d-builder.ts` lives in `packages/leather/src/patterns/brep-3d-helpers.ts`.
   - `watch-case-builder.ts` (`Ø40 mm` stepped case middle, `Ø36.65 mm` movement seat vs `HG-3` `Ø36.60 mm` mainplate = `0.025 mm` radial clearance, `Ø0.85 mm` spring-bar bores) and upgraded `hg3-movement.ts` (curved sculpted bridges + 3-spoke balance wheel) run under `horology` precision (`1e-4 mm` B-Rep) with strict `P-13 = 0` cleanup.
2. **`W12-R5b` `OR-17` Externalized Knowledge Pack (`packages/app/public/knowledge/leather-knowledge-v1.json`):**
   - Keep **100%** of physics formulas, tolerances, numeric constants, and DFM decision branches compiled in TypeScript across the 8 `@sjcad/leather` modules (`materials/material-physics.ts`, `dfm/leather-dfm.ts`, `patterns/{belt-sizing-engine,multi-layer-physics}.ts`, `stitching/{catalog,generators,mating-parity,stitch-lace-dfm}.ts`), cutting `cad.worker` footprint by **`-13,700 to -14,700 B` Br11** via moving verbose catalog prose, specialty preset descriptions, and `DFM-L01..L12`/`DFM-ST-01..07` remediation strings into dedicated `*-catalog-data.ts` leaf modules swapped cleanly by Stage 0's `knowledge-pack-vite-plugin.ts` during browser/worker builds and hydrated at runtime from `packages/app/public/knowledge/leather-knowledge-v1.json` (validated 1:1 by ID-parity Vitest tests; zero `node:fs`, zero `fetch`, zero `packages/app` imports in headless `src/`).
3. **Zero-Circular-Dependency `@sjcad/interchange` Leather CAM & Tajima `.DST` Modules:**
   - Because `@sjcad/leather` depends on `@sjcad/interchange`, **`@sjcad/interchange` MUST NEVER import `@sjcad/leather`**. `packages/interchange/src/2d/leather-cam-layers.ts` and `tajima-dst-exporter.ts` accept pure structural input interfaces (ply IDs, `laserCutSafe`, `tannage`, stitch polylines).
   - **8-Layer Multi-Ply Leather CAM (`leather-cam-layers.ts`):** Maps `cut`, `overcut`, `stitch`, `skive`, `crease`, `core-placement`, `dry-hinge`, and `hardware-backer` onto SJ Cad's `Export2DDocument` (`1:1` mm `SVG`/`DXF`, `0` duplicate vectors).
   - **Hard `DFM-L04` CO₂ Laser Toxic-Fume Interlock:** When `targetProcess === 'co2-laser'` and ANY ply has `laserCutSafe === false` (**PVC, Kydex, FKM, Gore-Tex ePTFE, Neoprene, G10/FR4, Poron XRD, spring steel**), export **MUST fail hard (`ok: false, payload: null` or `LeatherCamSafetyError`, strictly `0` SVG/DXF bytes emitted)**. Chrome-tanned hides (`tannage === 'chrome-tan'`) allow export ONLY with an explicit mandatory **HEPA + activated-carbon fume extraction advisory**.
   - **Exact Clicker Tonnage Unit Bridge (`packages/interchange/src/2d/clicker-die.ts` + `leather-cam-layers.ts`):** Export canonical `tonnageFactorTonsPerInchToLbfPerMm(tonsPerInch)` implementing **`shearFactorLbfPerMm = (tonnageFactorTonsPerInch * 2000) / 25.4`** (`<= 1e-9 tons` parity between `exportClickerDie()` and `validateLeatherStackDFM()` across `20T` and `40T` Herman Schwabe presses; preserve `'unknown_factor'` when omitted).
   - **Steel-Core Clearance Harmonization (`DFM-L01` vs `DFM-ST-04`):** Retain both strict thresholds unweakened with distinct shop UI labels: `DFM-L01` = *"Steel-Core Nominal Centerline Clearance (`>= 2.0 mm`)"* and `DFM-ST-04` = *"Steel-Core 2D Hole-Edge Envelope (`>= 3.0 mm`)"*.
   - **Tajima `.DST` Binary Exporter (`tajima-dst-exporter.ts`):** Exact `512`-byte ASCII header (`LA:`, `ST:`, `CO:`, `+X:`, `-X:`, `+Y:`, `-Y:`, `0x1A` + `0x20` padding), `3`-byte balanced-ternary `0.1 mm` stitch records (`±121` units = `±12.1 mm` max step), automatic multi-jump splitting (`0x83`) for hops `> 12.1 mm`, residual error diffusion guaranteeing **`<= 0.10 mm`** per-stitch AND **`<= 0.10 mm`** cumulative drift, `0x00 0x00 0xF3` EOF, CNC Delrin/Acrylic clamp-jig DXF (`±6.0 mm` via Clipper2), and co-located `parseTajimaDst()` round-trip verifier.
4. **StrykerJS `Q-01` `13 -> 16` Shard Expansion & `@sjcad/leather` `36%` Floor Protection (`A8` §3.1):**
   - Expand `.github/workflows/mutation.yml` and `scripts/run-mutation-summary.mjs` from `13 -> 16` shards by splitting `@sjcad/leather` (`3 -> 6` shards: existing `leather-patterns`, `leather-unroll-nest`, `leather-unroll` + new `leather-knowledge-core`, `leather-stitching-catalog`, `leather-stitching-engines`), add `leather-cam-layers.ts` + `tajima-dst-exporter.ts` to `packages/interchange/stryker.config.json` (`interchange-2d`), append the new pure-TS CAM test(s) to `packages/interchange/vitest.stryker.config.ts`'s explicit `include` list, and update `packages/kernel/tests/w11-group-q-tools.test.ts` (`61 -> 71` pure modules + `16` shards).
   - Keep B-Rep-coupled `belt-3d-builder.ts`, `buckle-3d-builder.ts`, and `watch-case-builder.ts` excluded from pure-TS Stryker globs (`ADR 021` §6) and explicitly exclude `tests/patterns/belt-and-buckle-3d.test.ts` in `packages/leather/vitest.stryker.config.ts` so OCCT WASM never spawns inside Stryker worker pools.
   - Every new `OR-17` pure-TS module MUST achieve **`>= 50%` per-file mutation kill rate** so `@sjcad/leather` rises safely above its locked `36%` break floor (`36.56%` at `v1.0.0`).
5. **Phase 12B Zero-Copy Worker Transfer & Shop-Clean UI:**
   - Fix `43eafd7`'s `cad.worker.ts:1182` bug by pushing `packed.transferables` into `postMessage` transferables for belt `preview3D` (true zero-copy `ArrayBuffer` transfer, `P-13 = 0`).
   - Ship lean `packages/app/src/ui/leather-dfm-panel.ts` (`panel-helpers.ts`, lazy offline `fetch('/knowledge/leather-knowledge-v1.json')`, clean shop labels — zero `M*` milestone jargon) and `packages/app/src/viewport/stitch-lace-renderer.ts` (`THREE.InstancedMesh` for stitches + merged ribbon `BufferGeometry` for lacing with clean GPU `.dispose()`, `P-10 >= 30 FPS`, `P-17 = 0`).
   - All leather swatch, buckle finish, multi-layer stack, and stitch/lace mutations route through `DocumentSession` undo/redo commands.

---

### 4. Post-`v1.0.0` External Corpus Remediation (`F-02` & `X-05`) — Zero Tolerance Weakening

`ADR 021` §7 locks `F-02` (`>= 99%`, `volRel <= 1e-5`, exact body count, `replayedShapeId !== refShapeId`, `0` crashes, `0` leaks) and `X-05` (`>= 99%`, `0` crashes, `0` leaks, `peakRSS <= 2.5 GB`) permanently unweakened, with **`0` corpus CAD files in Git**, **`0` PR CI network calls**, and **`+0 B` WASM rebuild** (`occt-wasm@5.18.6-sjcad.1`, `4,620,162 B`):

1. **`F-02` Remediation (`packages/kernel/**` ONLY, `R15` §4.1):**
   - **Exact Native OCCT Curve Edges:** Extend `SketchProfileSegment` (`profile-extractor.ts`) additively with `'ellipse'` and `'bspline'` variants and wire `OcctWasmBRepKernel.#buildWireFromLoop()` directly to existing `occt-wasm@5.18.6-sjcad.1` `makeEllipseArc` (`makeEllipseArcOriented`, enforcing `majorRadius >= minorRadius` axis swap) and `makeBSplineEdge` (collapsing Fusion repeated knots to `(uniqueKnots, multiplicities)`, retaining polyline fallback ONLY on malformed upstream splines).
   - **Exact `extrude_bodies` UUID Scoping & Signed `TwoSides` Interval:** Parse `entity.extrude_bodies` / `entity.bodies` in `fusion-gallery-translator.ts` so `cut`/`intersect`/`join`/`newBody` target exact Fusion body UUIDs (stopping false sibling cuts and false multi-body fusion). Replace dual-extrude `TwoSides` with exact `[min(z1, z2), max(z1, z2)]` signed interval extrusion (and cut for same-side tapered prisms).
   - **Loop-Repair & Compound Hygiene:** Call `unwrapSolids` after `join`, apply `healSolid`/`fixShape` fallback on grazing coplanar `cut` faces, add staged `1e-2 -> 5e-2 mm` endpoint snap + micro-bridge (`< 0.5%` perimeter), generalize arbitrary-curve slit-bridge splitting, support `outerLoops.length > 1` disjoint regions, and run whole-sketch `'world'` vs `'local'` `coordMode` auto-detection.
2. **`X-05` Remediation (`packages/kernel/**` ONLY, `R15` §4.2):**
   - **Staged Opt-In `healImportedShape(shapeId, options)` (`BRepKernel` & `OcctWasmBRepKernel`):** Uses already-compiled `occt-wasm@5.18.6-sjcad.1` `fixShape`, `removeDegenerateEdges`, `fixFaceOrientations`, and `healSolid` (`1e-4 -> 1e-3 mm`) with `0 ms` fast-path on already-valid shapes and strict `P-13 = 0` handle cleanup (`importStep()` stays strict by default for `K-08`/`X-03`).
   - **Pre-Mesh Healing & Scale-Aware `tessellateRelative` Guard (`replay-corpora-worker.mjs`):** Heal before meshing and query `getBoundingBox` + `subShapeCount('face')`; keep `linearDeflection: 0.05` on compact models (`maxDiagMm <= 500 && faceCount <= 500`) and switch to `relative: true` (`tessellateRelative`) on large/high-face assemblies to eliminate `60 s` timeouts and `BRepMesh` heap/stack OOB aborts.
   - **Honest Ceiling Rule & Zero Custom WASM Churn:** Keep `occt-wasm@5.18.6-sjcad.1` (`+0 B` WASM) throughout Wave 12 (`v1.1.0`). If a desktop Track C spike proves any residual upstream `BRepMesh` OOB or unhealable Onshape/Fusion dataset defect caps strict replay below `99.0%`, report the exact measured percentages and per-model diagnostics honestly under `ADR 021` §7 without weakening any threshold; any future `occt-wasm-5.18.6-sjcad.2` build requires a separate owner-approved spike.
   - **Bundle Guard:** Keep Track C's `occt-wasm-kernel.ts` additions strictly `<= +1,200 B` Br11 (`cad.worker`).

---

### 5. 4-Stage Disjoint Wave 12 Architecture & Mandatory Dual Sign-Off (`@jay` + `@hamilton` Brief `H8`)

Wave 12 executes via **Staged Mode A — Native Mega-Swarm** (`workspace: "share"` worktrees, `.agents/rules/05-swarm-preference.md`):
1. **Stage 0 (`W12-STAGE0-P18-RECLAMATION`, `chore/wave-12-seam-prep`):** Sequential off `main` -> clears `P-18 <= 468,000 B` + SW `.json` precache -> merges to `main`.
2. **Phase 12A (3 Parallel Pairwise-Disjoint Headless Tracks off post-Stage-0 `main`, `A ∩ B = A ∩ C = B ∩ C = ∅`, ZERO shared root barrels):**
   - **Track A (`W12-PRODUCT-REALISM-CORE`, `feat/wave-12-track-a`)**
   - **Track B (`W12-LEATHER-KNOWLEDGE-AND-CAM`, `feat/wave-12-track-b`)**
   - **Track C (`W12-CORPUS-REMEDIATION`, `feat/wave-12-track-c`)**
   - Recommended merge order onto `main`: `Track A -> Track B -> Track C` (all disjoint; CI green on each).
3. **Phase 12B (`W12-APP-INTEGRATION`, `feat/wave-12-track-d`, off post-12A `main`):** Sole integrator owning unified shared root barrels (`packages/leather/src/{index,patterns/index}.ts`, `packages/interchange/src/{index,2d/index}.ts`), Worker/Protocol/Viewport/UI wiring, Playwright E2E, and Layer 2 Script `15-w12-realism-and-leather-knowledge.handson.ts` (with built-in `12B-a`/`12B-b` 70% context checkpoint valve).
4. **Stage Close (`chore/wave-12-close` -> tag `v1.1.0`):** Coordinator runs uncontended desktop `npm run verify`, `npm run test:coverage` (`Q-02`), `16`-shard `Q-01` StrykerJS, live 3-OS `E-02`, desktop cached `F-02`/`X-05` replay, Layer 2 `01`–`15` (`69+` steps PASS), `npm run bench -- --check-regression` vs `v1.0.0` (`552efaf`), uniform `1.0.0 -> 1.1.0` bump & docs polish, obtains **Dual `@jay` + `@hamilton` Brief `H8` (`H8-T8`) Sign-Off**, merges, and cuts annotated tag **`v1.1.0`**.

**Mandatory Dual Build-Gate Veto (`01-sjcad-invariants.md`, `A8` §5):** Every Wave 12 PR (Stage 0, Tracks A/B/C/D, and Stage Close) requires **BOTH** `@jay` (`CERTIFIED PASS` across ADR `009`/`011`/`012`/`013` 3-layer QA) **AND** `@hamilton` (`METROLOGY & CONVERSION CERTIFIED PASS` against Brief `H8` gates `H8-T1..H8-T8`).

---

## Consequences

- **Positive:** Resolves every side-track ADR/OR/Research collision cleanly; reclaims `>= 23.5–26.5 KB` of real `P-18` headroom while introducing an offline-verified `/knowledge/*.json` static data seam (`+0 B` JS); delivers full 3D product realism (`R14b`), the 14-volume + 19-DFM-rule Leathercraft & Stitch/Lace Knowledge Engine (`OR-17`), multi-machine Leather CAM + Tajima `.dst` export with hard `DFM-L04` laser safety interlock and exact clicker tonnage unit parity, and zero-WASM-churn `F-02`/`X-05` corpus remediation — all inside `P-18 <= 495,000 B` (`>= 5,000 B` reserve) with `16`-shard StrykerJS protecting `@sjcad/leather`'s `36%` floor.
- **Risks & Mitigations:**
  - *Stage 0 falls short of `<= 468,000 B`:* Trigger conditional `W12-R1` Three.js residual strip (`-1,200 to -2,400 B`) before entering Phase 12A; never weaken `500,000 B`.
  - *Phase 12B context pressure (large integration scope):* Explicit `12B-a` (barrels + Worker + Viewport/UI + unit tests) / `12B-b` (E2E + Layer 2 Script `15` + golden commit) 70% hard handoff valve prevents compaction.
  - *Irreducible upstream `F-02`/`X-05` dataset defects:* Publish honest per-model diagnostics and measured scores under `ADR 021` §7; never weaken `>= 99%` or `volRel <= 1e-5`.
