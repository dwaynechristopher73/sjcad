# R15 — Wave 12 (`v1.1.0`) Architecture Research: Product Realism, Leathercraft Knowledge Engine, `P-18` Catalog Externalization & Post-`v1.0.0` Corpus Remediation (`F-02` / `X-05`)

- **Author:** Benjamin Franklin (`@franklin`, Principal CAD/CAM Researcher)
- **Date:** 2026-11-30
- **Baseline:** Clean `main` at **`670e598`** (annotated tag **`v1.0.0`** — Wave 11 GA COMPLETE GREEN: `815/815` Vitest across `150` files, `30/30` E2E, `64/64` Layer 2, `106/112` Scorecard [`78/80` Parity PASS + `25/25` Lead PASS + `A-04` report-only + `2` `ADR 021 §7` rows `F-02 = 91.42%` / `X-05 = 96.6%`], `P-18 = 491,492 B <= 492,000 B`, `4,620,162 B` WASM, `dist/sw.js = 2,353 B`)
- **Companion Analysis:** `A8-wave-12-p18-reclamation-and-v1-1-metrology.md` (`@hamilton`)
- **Feeds Into:** `docs/decisions/022-wave-12-v1-1-architecture.md` & `docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md` (`@adams`)
- **Immutability Locks:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM static Brotli `q=11`), and `packages/app/handson/harness.ts` (`0.15` pixel / `0.5%` ratio) remain **100% immutable**.

---

## §1 — Executive Recommendation & Complete Side-Track Inventory / Collision Audit

### 1.1 Executive Recommendation (One Clear Architectural Path)

Execute **Wave 12 (`v1.1.0`)** as a **4-stage gated delivery pipeline** anchored on clean `v1.0.0` `main` (`670e598`):

1. **Pre-Wave Hygiene (Independent Fast-Track Docs/Tooling PRs — `+0 B` JS):** Merge the non-code/tooling side-tracks cleanly before branching Wave 12 tracks so ADR/OR numbering is permanently locked on `main` (`PR #90` `OR-14`, `PR #91` `OR-15`/`OR-16`, `PR #96` & `PR #97` agent rules reconciled, uncommitted **Madison Monitor** renumbered to **`ADR 023`**, and `feat/platform-science-manual` PR #94 renumbered to **`ADR 024`** / **`OR-18`** as a standalone `+0 B` `P-18` PR).
2. **Stage 0 — `P-18` Bundle Reclamation (`>= 20–25 KB` Reclaimed before Feature Wiring):** Because `main` (`670e598`) sits at **`491,492 B`** (`8,508 B` reserve) and `feat/product-realism-belts-buckles-watches` (`43eafd7`) alone adds **`+8,740 B`** (`499,692 B` on `c65e51f`), Stage 0 MUST reclaim headroom and introduce the **SW-precached `/knowledge/*.json` catalog externalization seam** in `packages/app/pwa-sw-plugin.ts` before Phase 12B wires realism + knowledge into `cad.worker.ts` and `@sjcad/app`.
3. **Phase 12A — 3 Pairwise-Disjoint Parallel Headless Tracks (`A ∩ B ∩ C = ∅`, `+0 B` App JS):**
   - **Track 12A-1 (`W12-PRODUCT-REALISM-CORE`):** Absorb headless builders from `43eafd7` (`belt-3d-builder.ts`, `buckle-3d-builder.ts`, `hide-library.ts` PBR swatches linked via `physicsProfileId`, `watch-case-builder.ts`, upgraded `hg3-movement.ts`) + rename `R14` -> `R14b`.
   - **Track 12A-2 (`W12-LEATHER-KNOWLEDGE-AND-CAM`):** Absorb the 14-volume `docs/knowledge/` (`b8b171f`) + 8 headless `@sjcad/leather` engines (`3386a30`) refactored into **slim numeric physics core + externalized prose JSON packs** (`packages/app/public/knowledge/*.json`), PLUS new `@sjcad/interchange` CAM modules (`leather-cam-layers.ts`, `tajima-dst-exporter.ts`, `clicker-die.ts` unit bridge).
   - **Track 12A-3 (`W12-CORPUS-REMEDIATION`):** Remediate **`F-02`** (`91.42% -> >= 99%` via exact OCCT `makeEllipseArcOriented`/`makeBSplineEdge`, `extrude_bodies` UUID scoping, signed `TwoSides` interval extrusion, and loop-repair fixes) and **`X-05`** (`96.6% -> >= 99%` via already-compiled `occt-wasm@5.18.6-sjcad.1` `fixShape`/`healSolid`/`removeDegenerateEdges` + adaptive `tessellateRelative` pre-mesh guard, with targeted C++ WASM patch fallback only if spike shows `BRepMesh` OOB survives).
4. **Phase 12B — Worker, Lean UI, 3D Viewport, E2E & Layer 2 Integration (`W12-APP-INTEGRATION`) -> Stage Close (`v1.1.0`):** Wire realism + leather DFM/stitch-lace previews into `cad.worker.ts`, `protocol.ts`, `studio-drawer.ts`, `horology-panel.ts`, `assembly-renderer.ts`, new lean `leather-dfm-panel.ts` (`panel-helpers.ts`), and `stitch-lace-renderer.ts` (`THREE.InstancedMesh` + procedural ribbon `BufferGeometry`), keeping `P-18 <= 495,000 B` (`>= 5 KB` post-`v1.1.0` reserve), `3` `.js` assets, `P-17 = 0`, and Dual `@jay` + `@hamilton` Brief `H8` Sign-Off.

---

### 1.2 Complete Side-Track Branch, Open PR & Working-Tree Inventory (vs `main` `670e598`)

Every side-track artifact inspected directly via `git log`, `git diff`, and SHA-256 comparison:

| # | Artifact / Branch / PR | Head SHA (Base) | Scope & File Count | Collisions vs `main` (`670e598`) & Other Side-Tracks | Disposition |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | `feat/product-realism-belts-buckles-watches` | `43eafd7` (off `c65e51f`) | **18 files** (`+3,230 / -46`): `belt-3d-builder.ts`, `buckle-3d-builder.ts`, `watch-case-builder.ts`, `hg3-movement.ts`, `hide-library.ts` (17 swatches + 6 finishes), Worker/UI/tests/E2E, `R14` doc | **(a)** `docs/research/R14-product-realism-belts-buckles-straps-watches.md` **collides in `R14` prefix** with merged `R14-wave-11-scorecard-closure-and-v1-ga.md`; **(b)** `docs/prompts/INBOX.md` modified on `main`; **(c)** `packages/leather/src/patterns/index.ts` overlaps `38647de`; **(d)** `0` source conflicts in `packages/app/**` or `packages/horology/**` vs `670e598`! | **Split cleanly:** Headless core -> **Track 12A-1** (rename `R14` -> `R14b`); App/Worker/UI/E2E -> **Phase 12B** after Stage 0 `P-18` reclamation |
| **2** | `feat/wave-12-leather-knowledge-engine` | `38647de` (`b8b171f`..`38647de`, off `dba0e34`) | **42 files** (`+16,080 / -1`): 17 files in `docs/knowledge/` (14 volumes + 3 READMEs), `OR-17`, draft `ADR 022` & `WAVE-12-MANIFEST.md`, 8 headless `@sjcad/leather` modules + 8 Vitest suites | **(a)** Draft `docs/decisions/022-wave-12-leather-knowledge-and-stitch-lace-engine.md` collides with uncommitted Madison `ADR 022` & needs unification into Wave 12 master `ADR 022`; **(b)** `docs/prompts/INBOX.md` modified on `main`; **(c)** `packages/leather/src/patterns/index.ts` overlaps `43eafd7`; **(d)** `docs/architecture/OWNER-INPUTS.md` appends `OR-17` (needs ordering after `OR-14`..`OR-16`); **(e)** `36,071 B` combined Brotli `q=11` requires catalog externalization before Worker import | **Absorb into Track 12A-2** (keep all 8 engines + 8 test suites, externalize prose catalogs to `/knowledge/*.json`, supersede draft `ADR 022` & `WAVE-12-MANIFEST.md` with unified Wave 12 `ADR 022`) |
| **3** | Uncommitted `docs/knowledge/` in `/home/dac/projects/sjcad` | Working tree (untracked) | **17 files** (`docs/knowledge/README.md`, `leather/` 9 files, `stitching-and-lacing/` 7 files) | **Verified 100% SHA-256 byte-for-byte identical** to `b8b171f` on `feat/wave-12-leather-knowledge-engine` (`git=17, wt=17, only_git=[], only_wt=[], diffs=[]`) | **Zero work lost:** Canonical copy already committed in `b8b171f`; working-tree copies are redundant duplicates once `b8b171f` merges in Track 12A-2 |
| **4** | `feat/platform-science-manual` (**PR #94**) | `5855852` (`00e2674`..`5855852`, off `e78129b`) | **20 files** (`+3,616 / -5`): `docs/manual/` (9 files + `formula-registry.json` 1,278 lines), `scripts/build-manual.mjs`, `manual-science-audit.test.ts` (695 lines), `pwa-sw-plugin.ts` + `pwa-sw.test.ts`, `ADR 021` / `OR-15` | **(a)** `docs/decisions/021-platform-science-manual-and-calculation-audit.md` **collides with merged `main` `ADR 021`** (`021-wave-11-scorecard-closure-and-v1-ga.md`); **(b)** `OR-15` **collides with PR #91 `OR-15`**; **(c)** `README.md`, `docs/USER-GUIDE.md`, `docs/prompts/INBOX.md`, `package.json` modified on `main`; **(d)** `packages/app/pwa-sw-plugin.ts` will also be touched by Stage 0 `/knowledge/*.json` precaching | **Standalone Rebase PR (Pre-Wave or post-Stage-0):** Renumber `ADR 021` -> **`ADR 024`** and `OR-15` -> **`OR-18`**, rebase `README.md`/`USER-GUIDE.md`/`package.json`/`INBOX.md`, merge cleanly (`+0 B` `P-18` JS!). Coordinate single `pwa-sw-plugin.ts` merge with Stage 0 |
| **5** | `docs/owner-input-or14-hover-help` (**PR #90**) | `219d8e1` | **3 files** (`+160`): `OWNER-INPUTS.md` (`OR-14`), `OR-14-toggleable-hover-help-spec.md`, `INBOX.md` | Minor `INBOX.md` / `OWNER-INPUTS.md` tail-append rebase vs `main` | **Fast-track Pre-Wave Docs PR** (`+0 B` JS); reserves **`OR-14`** permanently on `main` (implementation queued Wave 13) |
| **6** | `docs/owner-inputs-or15-or16` (**PR #91**) | `1a7130d` | **4 files** (`+341 / -1`): `OWNER-INPUTS.md` (`OR-15`, `OR-16`), `OR-15-...spec.md`, `OR-16-...spec.md`, `INBOX.md` | Minor `INBOX.md` / `OWNER-INPUTS.md` tail-append rebase vs `main` | **Fast-track Pre-Wave Docs PR** (`+0 B` JS); reserves **`OR-15`** & **`OR-16`** permanently on `main` (implementation queued Wave 13) |
| **7** | `chore/antigravity-skills-standby` (**PR #96**) & `chore/ultra-swarm-policy` (**PR #97**) | `77f8936` (4 files) & `c8e3afa` (2 files) | `.agents/rules/05-swarm-preference.md`, `06-antigravity-skills-standby.md`, `.agents/skills/sjcad-power-tools/SKILL.md`, `INBOX.md` | **Both PR #96 and PR #97 edit `.agents/rules/05-swarm-preference.md`** + `INBOX.md` | **Consolidate into 1 Pre-Wave Agent-Tooling PR** reconciling both edits to `05-swarm-preference.md` (`+0 B` JS) |
| **8** | Uncommitted **Madison Execution Monitor** in `/home/dac/projects/sjcad` | Working tree (untracked + `INBOX.md`) | **12 files** (excl. `__pycache__`): `.agents/{hooks.json,agents/madison.md,rules/07-agent-monitor.md,skills/agent-monitor/SKILL.md}`, `scripts/agent-monitor/{__init__,core,monitor_hook,monitor_cli,test_monitor}.py`, `docs/decisions/022-subagent-execution-and-task-compliance-monitor.md` | **Collides with `ADR 022`** (reserved for unified Wave 12 architecture); `__pycache__/*.pyc` MUST NOT be committed (add to `.gitignore` if absent) | **Fast-track Pre-Wave Tooling PR:** Rename `docs/decisions/022-...` -> **`docs/decisions/023-subagent-execution-and-task-compliance-monitor.md`**, update internal `ADR 022` refs in `.agents/skills/agent-monitor/SKILL.md` / `07-agent-monitor.md` -> `ADR 023`, commit without `__pycache__` (`+0 B` JS) |

---

### 1.3 Canonical ADR, Research-ID & Owner-Requirement (`OR`) Numbering Resolution Table

| Registry | Canonical ID | Canonical Path / Title | Supersedes / Resolves Collision | Status & Target PR |
| :--- | :---: | :--- | :--- | :--- |
| **ADR** | **`ADR 021`** | `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md` | **LOCKED ON `main` (`670e598`)** — PR #94 MUST vacate `021` | Merged (`v1.0.0`) |
| **ADR** | **`ADR 022`** | `docs/decisions/022-wave-12-v1-1-architecture.md` — Unified Wave 12 (`v1.1.0`): Product Realism, Leathercraft Knowledge Engine (`OR-17`), `P-18` Reclamation & `F-02`/`X-05` Remediation | Supersedes `38647de` draft `022-wave-12-leather-knowledge-and-stitch-lace-engine.md` | `docs/plan-wave-12` (`@adams`) |
| **ADR** | **`ADR 023`** | `docs/decisions/023-subagent-execution-and-task-compliance-monitor.md` — Madison Monitor | Renumbered from uncommitted working-tree draft `022-subagent-execution-and-task-compliance-monitor.md` | Pre-Wave Tooling PR (`+0 B`) |
| **ADR** | **`ADR 024`** | `docs/decisions/024-platform-science-manual-and-calculation-audit.md` — Platform & Science Manual (`OR-18`) | Renumbered from PR #94 (`5855852`) draft `021-platform-science-manual-and-calculation-audit.md` | Standalone Rebase PR #94 (`+0 B`) |
| **Research** | **`R14`** | `docs/research/R14-wave-11-scorecard-closure-and-v1-ga.md` | **LOCKED ON `main` (`670e598`)** | Merged (`v1.0.0`) |
| **Research** | **`R14b`** | `docs/research/R14b-product-realism-belts-buckles-straps-watches.md` | Renamed from `43eafd7`'s colliding `R14-product-realism-belts-buckles-straps-watches.md` | Track 12A-1 |
| **Research** | **`R15`** | `docs/research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md` | This specification | `docs/plan-wave-12` |
| **Owner Req** | **`OR-14`** | Toggleable Universal Hover-Help (`docs/research/OR-14-toggleable-hover-help-spec.md`) | PR #90 (`219d8e1`) — unchanged | Pre-Wave Docs PR (impl Wave 13) |
| **Owner Req** | **`OR-15`** | Offline Virtual Machine Accuracy & Preflight Verifier (`docs/research/OR-15-...`) | PR #91 (`1a7130d`) — **wins `OR-15`** (PR #91 filed before PR #94 & matches `OR-16` pair) | Pre-Wave Docs PR (impl Wave 13) |
| **Owner Req** | **`OR-16`** | Material-Driven Shrinkage, Expansion & Mold Sizing Advisor (`docs/research/OR-16-...`) | PR #91 (`1a7130d`) — unchanged | Pre-Wave Docs PR (impl Wave 13) |
| **Owner Req** | **`OR-17`** | Embedded Leathercraft, Multi-Layer Physics, Belt Sizing & Stitch/Lace Knowledge Engine | `38647de` (`b8b171f`) — unchanged | **Wave 12 (`ADR 022`)** |
| **Owner Req** | **`OR-18`** | Comprehensive Platform & Science Manual + Executable Calculation Audit + Offline `/manual.html` | Renumbered from PR #94 (`5855852`) `OR-15` | Standalone Rebase PR #94 (`ADR 024`) |

---

## §2 — Clean Integration Architecture for Owner Product Realism (`43eafd7`)

### 2.1 Forensic Merge-Conflict & API Delta Audit (`43eafd7` vs `main` `670e598`)

Running `git diff --name-only c65e51f..main` against all 18 files modified in `43eafd7` proves that **Wave 11 (`c65e51f..670e598`) touched ZERO source files in `packages/app/src/`, `packages/leather/src/`, or `packages/horology/src/` that overlap `43eafd7`**. Only `docs/prompts/INBOX.md` changed on both branches, plus the `R14` filename collision and the cross-branch `packages/leather/src/patterns/index.ts` barrel overlap with `38647de`.

Exact API deltas on `43eafd7` verified line-by-line:

| Layer | File | Exact Verified Delta (`43eafd7`) | Integration Action |
| :--- | :--- | :--- | :--- |
| **`@sjcad/leather`** | `src/hide-library.ts` (`+158` lines) | Adds `LeatherColorSwatch`, `LeatherColorId` (17 swatches via compact tuple table `RAW_LEATHER_SWATCHES`), `LEATHER_COLOR_SWATCHES`, `BuckleHardwareFinishId` (6 finishes), `BUCKLE_HARDWARE_FINISHES`, `getLeatherColorSwatch()`, `getBuckleHardwareFinish()`. | **Track 12A-1:** Add typed `physicsProfileId: string` FK on each swatch linking cleanly into `LEATHER_PHYSICS_CATALOG` (§2.3). |
| **`@sjcad/leather`** | `src/patterns/buckle-3d-builder.ts` (`765` lines -> `665` actual, `26,386 B` raw) | Exports `buildBuckle3D(kernel, spec)` (`heel-bar`, `center-bar`, `roller`, `watch-tang`) returning `Buckle3DBuildResult` with `parts`, `frameShapeId`, `tongueShapeId`, `rollerShapeId`, `releaseAll()`. Pure `BRepKernel` port calls only; zero `occt-wasm`/DOM/Three imports. | **Track 12A-1:** Absorb verbatim + verify `P-13 = 0` on all 4 styles & invalid-input throws. |
| **`@sjcad/leather`** | `src/patterns/belt-3d-builder.ts` (`747` lines, `27,209 B` raw) | Exports `buildBuckledLoopBelt3D()` & `buildBelt3DAssembly()` (`'buckled-loop' \| 'flat-pattern'`), deriving strap/chape/keeper/tip/fasteners + buckle directly from `buildBeltPattern()` (`OR-09`) and `buildBuckle3D()`. | **Track 12A-1:** Absorb verbatim; optionally accept `LeatherLayerStackV2` total thickness in Phase 12B. |
| **`@sjcad/horology`** | `src/horology-parts/watch-case-builder.ts` (`763` lines, `29,708 B` raw) | Exports `buildWatchCase3D(kernel, spec)` (Ø40 mm stepped case middle, 4 sculpted tapered curved lugs with Ø0.85 mm spring-bar bores, chamfered bezel, fluted crown+tube, exhibition caseback w/ 6 wrench notches) and `buildWatchMovement3D(kernel, zOffsetMm)` (lean 17-jewel `HG-3` multi-instance builder). | **Track 12A-1:** Absorb verbatim; verify `allValid === true` and `P-13 = 0` under `horology` precision (`1e-4 mm`). |
| **`@sjcad/horology`** | `src/kinematics/hg3-movement.ts` (`+165` lines) | Replaces `rectCCWLoop` with `sculptedBridgeCCWLoop()` (smooth circular corner fillets + bowed perimeter arc) and adds `buildBalanceWheelSolid()` (3-spoke balance wheel with 3 CW sector cutouts). | **Track 12A-1:** Absorb verbatim; confirm existing `HG-3` kinematic tests (`A-08`, `H-04`) stay 100% green. |
| **`@sjcad/app` Protocol** | `src/worker/protocol.ts` (`+12` lines) | Extends `LeatherPatternRequestParams` (`leatherColorId`, `buckleStyle`, `hardwareFinishId`), `LeatherPatternResultPayload` (`preview3D?: readonly InstancedPreviewPrototypePayload[]`), `InstancedPreviewPrototypePayload` (`roughness?`, `metalness?`), `HorologyPartKind` (`'watch-case' \| 'hg3-movement' \| 'watch-complete'`), `HorologyPartPayload` (`prototypes?`). | **Phase 12B:** Absorb verbatim; zero breaking changes to existing Worker RPC consumers. |
| **`@sjcad/app` Worker** | `src/worker/cad.worker.ts` (`+162` lines) | Imports `buildBuckledLoopBelt3D`, `buildWatchCase3D`, `buildWatchMovement3D`; populates `preview3D` inside `handleBuildLeatherPattern` (`belt` case) inside `try { ... } finally { belt3d.releaseAll(); }`; handles `watch-case`/`hg3-movement`/`watch-complete` inside `handleBuildHorologyPart` with zero-copy `Transferable` typed arrays and `try/finally` release. | **Phase 12B:** Absorb after Stage 0 reclamation; **verify `transferables.push(...packed.transferables)`** on `handleBuildLeatherPattern`'s `preview3D` (note `43eafd7` `cad.worker.ts:1182` packs meshes without pushing `packed.transferables` into response transferables — fix in Phase 12B for true zero-copy Worker transfer!). |
| **`@sjcad/app` Viewport/UI** | `assembly-renderer.ts` (`+6`), `studio-drawer.ts` (`+48`), `horology-panel.ts` (`+7`), `main.ts` (`+37`) | Wires per-prototype `roughness`/`metalness` on existing `THREE.MeshStandardMaterial` (`+0` shader chunks), adds belt leather color & buckle style/finish dropdowns, adds 3 watch options to `HorologyPanel` (note: strip `HG-1`/`HG-3` or `M*` milestone jargon if any violates shop-UI labeling — `'Watch Case (Ø40mm)'`, `'Full 17-Jewel Movement'`, `'Complete Mechanical Watch'`), routes `preview3D` & `prototypes` to `viewport.setAssemblyScene(..., true)`. | **Phase 12B:** Absorb cleanly; verify `0` `@sjcad/leather` or `@sjcad/horology` runtime imports in `packages/app/src/{ui,viewport,main}.ts`. |

### 2.2 ADR `012` Headless Boundary & `P-18` Footprint Audit of `43eafd7`

- **ADR `012` Boundary Verification (Verified by Static Inspection):** All 5 domain files on `43eafd7` (`belt-3d-builder.ts`, `buckle-3d-builder.ts`, `hide-library.ts`, `watch-case-builder.ts`, `hg3-movement.ts`) import **exclusively** `@sjcad/kernel` types (`BRepKernel`, `ShapeId`, `AffineMatrix3x4`, `PlanarCurve2DSegment`, `SketchPlaneFrame`) and sibling headless modules — **zero** `occt-wasm`, Three.js, DOM, or browser-storage imports. `packages/app/src/ui/{studio-drawer,horology-panel}.ts` use string literal option lists with **zero** runtime domain imports (Single-Side Worker Guard intact).
- **`P-18` Footprint Driver Analysis:** `43eafd7` increased `packages/app/dist/assets/*.js` static Brotli `q=11` from `490,952 B` (Wave 10 `c65e51f`) to **`499,692 B` (`+8,740 B`)**, driven by `belt-3d-builder.ts` (`27.2 KB` raw), `buckle-3d-builder.ts` (`26.4 KB` raw), `watch-case-builder.ts` (`29.7 KB` raw), `hide-library.ts` swatches (`+5.8 KB` raw), and `cad.worker.ts` + UI wiring (`+7.4 KB` raw). On `main` (`670e598`, **`491,492 B`**), merging `43eafd7` verbatim without Stage 0 reclamation would land at **`~500,232 B`** — **BREACHING the immutable `500,000 B` `P-18` ceiling by ~`232 B`**! Therefore **Stage 0 `P-18` Reclamation (`>= 20–25 KB` reclaimed per `@hamilton` `A8`) is a mandatory architectural prerequisite before Phase 12B**.
- **Low-Cost Realism Footprint Savings (`~1.2–1.8 KB` Brotli):**
  1. Factor repeated helper boilerplate (`XY_FRAME`, `XZ_FRAME`, `IDENTITY_MATRIX`, `polygonToCurveLoop`, `makeClosedFaceExtrude`) shared across `belt-3d-builder.ts` and `buckle-3d-builder.ts` into one tiny internal helper `packages/leather/src/patterns/brep-3d-helpers.ts`.
  2. Externalize verbose swatch/tannery marketing labels (`name`, `tannery`, `tannageLabel`) to `/knowledge/leather-swatches.json` while keeping only compact `[id, physicsProfileId, colorHex, edgeHex, stitchHex, roughness, metalness]` numeric tuples in `hide-library.ts`.

### 2.3 Zero-Duplication Unification: `hide-library.ts` <-> `material-physics.ts`

`hide-library.ts` (`43eafd7`) and `material-physics.ts` (`38647de`) serve **strictly orthogonal responsibilities** and MUST NOT duplicate mechanical/DFM properties or visual PBR values:

- **`packages/leather/src/hide-library.ts`** = **Shop Tannery Supply & Visual PBR Registry**:
  - `OWNER_HIDE_LIBRARY` (4 owner supply profiles: `±0.2 mm` split / `±0.4 mm` unsplit tolerance bands & flatten strain bounds)
  - `LEATHER_COLOR_SWATCHES` (17 authentic tannery sRGB hex + `edgeHex` + `stitchThreadHex` + PBR `roughness`/`metalness`)
  - `BUCKLE_HARDWARE_FINISHES` (6 metallic PBR finishes)
- **`packages/leather/src/materials/material-physics.ts`** = **Mechanical, Chemical & DFM Physics Registry**:
  - `LEATHER_PHYSICS_CATALOG` (13 grain/tannage physics profiles: `elasticModulusMpa`, `minSafeSkiveThicknessMm`, `burnishable`, `oilWaxBleedRisk`, `chromeSteelCorrosionRisk`, `laserCutSafe`, `chromeLaserFumeAdvisory`)
  - `TECHNICAL_CORE_AND_LINER_CATALOG` (25+ cores & 10-domain technical liners)

**Canonical Bridge Interface (added to `hide-library.ts`, zero duplication):**

```ts
export interface LeatherColorSwatch {
  readonly id: LeatherColorId;
  readonly name: string;
  readonly tannery: string;
  readonly tannageLabel: string;
  /** Foreign key into `LEATHER_PHYSICS_CATALOG` (`material-physics.ts`) — single source of physics truth. */
  readonly physicsProfileId: string;
  readonly colorHex: string;
  readonly edgeHex: string;
  readonly stitchThreadHex: string;
  readonly roughness: number;
  readonly metalness: number;
}
```

Exact 17-to-13 foreign-key mapping (all 13 target IDs verified in `38647de:packages/leather/src/materials/material-physics.ts:161-427`):
- `horween-english-tan-dublin`, `horween-natural-cxl`, `horween-brown-latigo`, `horween-black-latigo` -> `'horween-veg-retan-full-grain'`
- `horween-color8-cordovan` -> `'shell-cordovan-fg'`
- `wc-chestnut-bridle`, `wc-tan-bridle`, `wc-burgundy-bridle`, `wc-dark-brown-bridle` -> `'wickett-and-craig-veg-tan-bridle'`
- `baker-australian-nut`, `baker-london-colour`, `baker-russet` -> `'oak-bark-bridle-fg'`
- `hermes-gold`, `hermes-etoupe` -> `'box-calf-chrome-fg'`
- `oxblood-hornback`, `navy-alligator`, `chocolate-lizard` -> `'buttero-veg-tan-fg'` *(exotic veg/combination glazed face; or dedicated `'exotic-glazed-fg'` if added to `LEATHER_PHYSICS_CATALOG`)*.

---

## §3 — Clean Integration Architecture for Leathercraft & Stitch/Lace Knowledge Engine (`OR-17`)

### 3.1 Forensic Audit of the 8 Headless Modules on `feat/wave-12-leather-knowledge-engine` (`3386a30`)

Direct inspection of `38647de` confirms all 8 headless modules (`244,507 B` raw TS -> **`36,071 B` static Brotli `q=11`** per `@hamilton` advisory in `38647de:docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md`) have **zero DOM, Three.js, or `occt-wasm` imports**, and carry 8 full Vitest test suites (`2,544` lines of tests):

| Module (`packages/leather/src/...`) | Raw Size | Single-Quoted Strings (`>40 B` Prose) | Measured Brotli `q=11` | Primary Bloat Driver |
| :--- | :---: | :---: | :---: | :--- |
| `materials/material-physics.ts` (`1,119` L) | `48,088 B` | `16,815 B` (`10,040 B`) | `6,942 B` | Verbose prose notes, tannery descriptions, application guidance & edge recommendations |
| `stitching/catalog.ts` (`2,225` L) | `68,933 B` | `12,967 B` (`3,363 B`) | `6,978 B` | 16 thread fiber classes, 7 sizing tables, natural/synthetic/316L lace catalogs, Schmetz/Groz-Beckert needle prose |
| `stitching/generators.ts` (`1,516` L) | `54,092 B` | `49,415 B` (`48,975 B`) | *~7.5 KB* | Large embedded docstrings/templates + 11 lacing pattern metadata & formula descriptions |
| `patterns/multi-layer-physics.ts` (`983` L) | `41,608 B` | `2,541 B` (`289 B`) | *~4.2 KB* | Pure numerical solvers (`k_eff`, $\Delta L$, *bombé* $\Delta W$, drop-in negative ease, rembordé notches) |
| `stitching/stitch-lace-dfm.ts` (`978` L) | `38,928 B` | `4,068 B` (`2,539 B`) | *~3.8 KB* | 7-gate DFM (`DFM-ST-01`..`07`), spiral lace-disc $R_{\text{disc}}$, thread/lace BOM |
| `patterns/belt-sizing-engine.ts` (`884` L) | `35,161 B` | `24,410 B` (`23,327 B`) | *~3.2 KB* | Global conversion tables (`US`/`EU`/`UK`/`JP`/`Alpha`) + specialty preset prose |
| `dfm/leather-dfm.ts` (`657` L) | `29,627 B` | `23,178 B` (`21,505 B`) | *~2.1 KB* | 12-rule DFM (`DFM-L01`..`12`) verbose diagnostic/remediation message strings |
| `stitching/mating-parity.ts` (`814` L) | `27,050 B` | `11,523 B` (`10,987 B`) | *~1.4 KB* | Integer mating-seam parity (`N_A === N_B`) + 3D Darboux stitch & lace ribbon sweeps |

### 3.2 Catalog Data Externalization Architecture (Protecting `P-18 <= 500,000 B`)

Because `scripts/check-bundle-size.mjs` sums **every `.js` file** beneath `packages/app/dist/assets/`, dynamic `import()` code-splitting into lazy JS chunks does **NOT** reduce `P-18`. Conversely, static JSON files served from **`packages/app/public/knowledge/*.json`** copy to `packages/app/dist/knowledge/*.json` (**strictly outside `dist/assets/*.js`** -> **`+0 B` `P-18` JS cost**!) and remain **100% offline** via SJ Cad's Service Worker!

#### Recommended Two-Tier Split (Zero Breaking Changes for Headless Node Tests)

1. **Tier 1 — Compact Pure-Numeric Physics & Formula Core (Bundled in `@sjcad/leather` Worker JS — target `<= 10–12 KB` Brotli total):**
   - Keep **100% of mathematical solvers, DFM predicates, numeric constants, and compact tuple-packed physical parameters** in `@sjcad/leather` (zero `fetch`, zero filesystem I/O, 100% synchronous & deterministic in Node and Web Worker).
   - Store catalog numeric physics as **positionally packed compact tuples** (identical to `RAW_LEATHER_SWATCHES` in `hide-library.ts`, which compresses `~2.5×` tighter than repeated verbose JS object-literal property keys and prose strings).
   - For DFM findings (`LeatherDFMIssue`, `StitchLaceDfmFinding`), emit concise structured `{ ruleId, severity, measuredValue, limitValue, unit, shortMessage }` codes in the Worker core; detailed multi-sentence shop remedies & standards citations hydrate from Tier 2 JSON on the UI side.
2. **Tier 2 — Offline SW-Precached Knowledge Data Packs (`packages/app/public/knowledge/*.json` — `+0 B` `P-18` JS):**
   - Generated deterministically from a single canonical TS/JSON source during build (or committed under `packages/app/public/knowledge/` and validated by a Vitest schema parity test against `@sjcad/leather` IDs):
     - `/knowledge/leather-materials-meta.json` — rich display names, ISO 15115 / FTC citations, tannery notes, edge-finishing guides, adhesive/wax notes for all 13 leather classes & 25+ technical liners/cores.
     - `/knowledge/stitch-lace-catalog-meta.json` — thread brand equivalents (`Fil Au Chinois`, `Ritza 25`, `Vinymo MBT`, `A&E`, `Coats`, `Amann`, `Gore Tenara`), Schmetz/Groz-Beckert needle point prose (`LR`/`LL`/`S`/`D`/`VR`/`PCL`/`DI`), 11 lacing pattern step guides, stainless-steel hardware & corrosion notes.
     - `/knowledge/leather-dfm-remedies.json` — full operator remediation cards for `DFM-L01`..`DFM-L12` and `DFM-ST-01`..`DFM-ST-07` keyed by `ruleId`.
   - **Service Worker Offline Precaching (`packages/app/pwa-sw-plugin.ts:14`):** Extend `collectPrecacheUrls()` to include `.json` assets located strictly under `/knowledge/` (e.g., `candidate.startsWith('/knowledge/') && ext === '.json'`), keeping `dist/sw.js` `< 3,000 B` (well under the `5,000 B` cap) and preserving `E-01` 100% offline PWA readiness with **0 network requests after install**.
   - **Self-Contained Headless Node Tests:** Headless Vitest suites in `packages/leather/tests/` execute against Tier 1 pure numeric catalogs & solvers directly (zero `fetch`, zero browser APIs); optional rich-metadata parity tests validate 1:1 ID coverage between `@sjcad/leather` IDs and `packages/app/public/knowledge/*.json` via `node:fs` inside tests only.
   - **Tree-Shaking Import Discipline in `cad.worker.ts`:** `cad.worker.ts` MUST import only the specific symbols wired into active Worker RPC handlers (never `import * as leather` or re-exporting unused lookup tables), so Rollup dead-code elimination drops any unreferenced sub-tables automatically.

### 3.3 `@sjcad/interchange` CAM Export Modules (`OR-17` Phase 12A-2)

Add two pure, DOM-free modules inside `packages/interchange/src/2d/` (exported via `packages/interchange/src/2d/index.ts`):

#### A. `packages/interchange/src/2d/leather-cam-layers.ts`
Extends SJ Cad's existing `Export2DDocument` / `OperationLayer` IR (`export-2d-ir.ts`) with the **8 standardized multi-ply leather production layers** from `docs/knowledge/leather/08-...md` §12.2 while maintaining 100% backward compatibility with existing LightBurn/RDWorks/DXF/Clicker-Die exporters:

| Multi-Ply Layer | Canonical `OperationLayer` Map | LightBurn / DXF Color | Machine Routing Rules |
| :--- | :---: | :---: | :--- |
| `cut` | `'cut'` | `#FF0000` (Red) | `0.000 mm` kerf for Clicker Die (`OR-02`); kerf-compensated for Laser (`OR-07`) |
| `overcut` | `'cut'` (dashed / sublayer `OVERCUT`) | `#FF00FF` (Magenta) | Rough-cut trim-after-glue (`+2.5–4.0 mm` + $\Delta W_{\text{crown}}$) |
| `stitch` | `'stitch'` | `#0000FF` (Blue) | Kerf-contracted laser slits (`slit_laser = max(0.1 mm, slit_nom - kerf)`); round lace holes inset `-kerf/2` |
| `skive` | `'score'` | `#00AA00` (Green) | Inward skiving ramp boundary + `[start -> target mm]` annotation |
| `crease` | `'crease'` | `#FF8800` (Orange) | Fold lines (`rembordé`, buckle fold `F`, lug fold, gusset pleats) |
| `core-placement` | `'engrave'` | `#00AAAA` (Cyan) | Light flesh-side registration etch for steel / *âme* cores |
| `dry-hinge` | `'construction'` | `#CCCC00` (Yellow) | Unglued `6–10 mm` fold hinge / rough-sanded pigment mask |
| `hardware-backer` | `'cut'` (sublayer `BACKER`) | `#8800CC` (Purple) | Nested beveled `Salpa`/`Bontex` reinforcement discs (`PUNCH_TUBES` layer for round die punches) |

**Hard CO₂ Laser Toxic-Fume Interlock (`DFM-L04`):**
```ts
export interface LeatherCamExportGuardInput {
  readonly targetProcess: 'co2-laser' | 'clicker-die' | 'knife-plotter' | 'cnc-router';
  readonly plyMaterialIds: readonly string[];
}

export interface LeatherCamExportGuardResult {
  readonly allowed: boolean;
  /** Non-empty triggers hard export throw (`LeatherCamSafetyError`) when targetProcess === 'co2-laser'. */
  readonly blockedMaterialIds: readonly string[];
  /** Informational shop-hygiene advisory (e.g. HEPA/carbon extraction for chrome-tanned hides). */
  readonly advisories: readonly string[];
}
```
- **Hard Block (`DFM-L04`):** When `targetProcess === 'co2-laser'`, ANY ply with `laserCutSafe === false` (`kydex-thermoplastic`, `pvc-*`, `fkm-fluoroelastomer`, `gore-tex-eptfe`, `neoprene-*`, `g10-fr4`, `poron-xrd-foam`, `steel-301-spring`, `steel-1095-spring`) **MUST throw a hard `LeatherCamSafetyError` and emit zero SVG/DXF bytes**, redirecting the operator to Clicker Die DXF, CNC, or Knife Plotter.
- **Chrome-Tan Shop Hygiene Advisory:** When `targetProcess === 'co2-laser'` and any ply has `tannage === 'chrome-tan'` (e.g. `box-calf-chrome-fg`, `epsom-embossed-tg`, `zermatt-haas-calf`), allow export **with an explicit mandatory `advisories` entry** requiring HEPA + activated-carbon fume extraction (trivalent/hexavalent chromium thermal decomposition hygiene).

#### B. `packages/interchange/src/2d/tajima-dst-exporter.ts`
Pure-TS binary **Tajima `.DST`** encoder (`Uint8Array`) + **CNC Delrin/Acrylic Clamp Jig DXF** (`±6.0 mm` channel offset via existing `createClipper2PolygonKernel()`) for programmable pattern sewers (**Juki AMS / Brother BAS**):
- **512-Byte ASCII Header (`DST_HEADER_BYTES = 512`):** Fixed `LA:` label (16 chars), `ST:` total stitch count, `CO:` color changes, `+X`/`-X`/`+Y`/`-Y` extents in `0.1 mm` units (`10 units/mm`), `AX`/`AY`/`MX`/`MY`, `PD:******`, terminated with `0x1A` and padded with `0x20` to byte `512`.
- **3-Byte Balanced-Ternary Stitch Records (`±121` units = `±12.1 mm` per step):** Encodes exact integer `dx, dy` deltas in `0.1 mm` (`±1, ±3, ±9, ±27, ±81` bitplanes across bytes `b0, b1, b2`) with automatic multi-jump splitting whenever `|dx| > 121` or `|dy| > 121`, `3`-stitch start/end back-tacks, `JUMP` (`b2 |= 0x83`), `STOP/TRIM` (`b2 = 0xC3`), and `END` (`00 00 F3`).
- **Round-Trip Verifier (`parseTajimaDst`):** Co-located pure parser reconstructing exact `(x, y)` mm needle drops to prove `<= 0.05 mm` (`0.5` DST unit) quantization bound and exact stitch count parity in Vitest.

### 3.4 Exact Clicker Tonnage Unit Bridge & Steel-Core Clearance Harmonization

1. **Clicker Tonnage Unit Bridge (`DFM-L12` <-> `packages/interchange/src/2d/clicker-die.ts`):**
   - Verified in `main:packages/interchange/src/2d/clicker-die.ts:52`: `ClickerDieOptions` accepts `tonnageFactorTonsPerInch?: number` (short tons per linear inch of cutting rule).
   - Verified in `38647de:packages/leather/src/dfm/leather-dfm.ts:165`: `DFMClickerPressInput` expects `shearFactor` in **lbf per linear mm** (`requiredTons = (ruleLengthMm * shearFactor * rubberFactor) / 2000`).
   - **Exact Canonical Conversion Helper (exported from `leather-cam-layers.ts` and referenced by `cad.worker.ts`):**
     $$\text{shearFactorLbfPerMm} = \frac{\text{tonnageFactorTonsPerInch} \times 2000}{25.4}$$
     (e.g., `1.0 ton/in` -> `78.74015748 lbf/mm`, guaranteeing exact `1:1` tonnage parity between `exportClickerDie()` and `validateLeatherStackDFM()` against the owner's `20T` and `40T` Herman Schwabe presses!).
   - Zero-Fabrication Rule preserved: if `tonnageFactorTonsPerInch` is omitted (`undefined`), `clicker-die.ts` continues reporting `tonnageStatus: 'unknown_factor'` and `DFM-L12` stays explicit `'unmeasured'` / skips tonnage fabrication.

2. **Steel-Core Clearance Harmonization (`DFM-L01` vs `DFM-ST-04`):**
   - Verified in `38647de:packages/leather/src/dfm/leather-dfm.ts:110`: **`DFM-L01`** checks `coreInsetMm - stitchEdgeMarginMm >= 2.0 mm` (**nominal 1D centerline clearance** between rigid steel core edge and stitch centerline; `1.5 mm` for Kydex/G10).
   - Verified in `38647de:packages/leather/src/stitching/stitch-lace-dfm.ts:321`: **`DFM-ST-04`** checks exact 2D Euclidean point-to-polygon clearance from every punched stitch/lace hole edge to `steelCorePolygon` (`>= 3.0 mm` **conservative 2D hole-edge envelope** accounting for needle deflection + pricking iron slant width + punch tolerance).
   - **Unified DFM Inspector Contract:** Both rules execute without weakening either threshold and display distinct harmonized labels in `leather-dfm-panel.ts`:
     - `DFM-L01`: **"Steel-Core Nominal Centerline Clearance (`>= 2.0 mm`)"**
     - `DFM-ST-04`: **"Steel-Core 2D Hole-Edge Envelope (`>= 3.0 mm`)"**

### 3.5 Lean `@sjcad/app` UI & 3D Viewport Wiring (Phase 12B)

- **`packages/app/src/ui/leather-dfm-panel.ts` (`<= 2.5 KB` Brotli):** Built exclusively with `packages/app/src/ui/panel-helpers.ts` (`createDrawerHeader`, `createSelectRow`, `createNumberInputRow`, `createActionButton`) + lazy `fetch('/knowledge/leather-dfm-remedies.json')` on panel open (cached in memory, offline via SW). Surfaces: (a) Multi-Layer Stack selector (`Face / Core / Liner`), (b) Belt Sizing Datum (`D1`–`D4`) & Global Size Converter, (c) Unified 19-Rule DFM Inspector (`DFM-L01`..`L12` + `DFM-ST-01`..`ST-07`, color-coded `ERROR`/`WARN`/`PASS` badges + `DFM-L04` laser-ban lock), and (d) Stitch/Lace BOM + Cobra Class 4 Setup Card. **Zero** `M*` internal milestone labels; **zero** runtime `@sjcad/leather` imports on main UI thread.
- **`packages/app/src/viewport/stitch-lace-renderer.ts` (`<= 1.5 KB` Brotli):** Consumes zero-copy `Transferable` Darboux instance matrices (`Float32Array`, `12` floats/stitch) and swept lace ribbon buffers (`Float32Array` positions/normals + `Uint32Array` indices) from `cad.worker.ts`:
  - Renders 600+ slanted saddle/lock stitches as **1 `THREE.InstancedMesh` draw call** reusing existing `THREE.MeshStandardMaterial` (`roughness: 0.55, metalness: 0.0`).
  - Renders braided edge lacing (including 316L stainless steel `roughness: 0.20, metalness: 0.92`) as **1 merged `BufferGeometry` draw call** — keeping `P-09 >= 60 fps` and **`P-17 = 0` long tasks**!
- **Undo/Redo Determinism:** Every multi-layer stack, leather swatch, buckle finish, or stitch/lace parameter mutation flows through `DocumentSession` command transactions so `Ctrl+Z` / `Ctrl+Y` deterministically restores both 2D patterns, 3D preview meshes, and DFM state.

---

## §4 — Post-`v1.0.0` Remediation Architecture for `F-02` (`91.42% -> >= 99%`) & `X-05` (`96.6% -> >= 99%`)

**Non-Negotiable Invariant (ADR `021` §7):** Zero tolerance weakening. `F-02` stays locked at **`>= 99%` valid, `volRel <= 1e-5`, exact body count, `0` crashes, `0` leaks, `replayedShapeId !== refShapeId`**. `X-05` stays locked at **`>= 99%` valid & tessellated, `0` crashes, `0` leaks, `<= 2.5 GB` RSS**.

### 4.1 `F-02` Remediation (`1,577 / 1,725 = 91.42%`, `148` Remaining Designs, `0` Crashes)

#### Ground-Truth Schema Scan of All `1,725` Test-Split Designs (Verified Directly on `.corpus-cache/fusion360-gallery`)

Scanning all `1,725 / 1,725` test-split JSONs revealed **three high-impact root causes** in `main:packages/kernel/src/bench/fusion-gallery-translator.ts` and `main:packages/kernel/scripts/replay-corpora-worker.mjs`:
- **Total operations across `1,725` designs:** `3,923` `ExtrudeFeature` ops (`2,112` `NewBody`, `972` `Join`, `836` `Cut`, `3` `Intersect`; **`0` non-`Sketch`/`ExtrudeFeature` ops** — every single design in the `r1.0.1` reconstruction test split is pure `Sketch + ExtrudeFeature`!).
- **Exact Fusion body tracking present in `3,923 / 3,923` (`100%`) ops:** Every `ExtrudeFeature` entity carries both `extrude_bodies: string[]` (exact participating/affected body UUIDs!) and `bodies: Record<bodyUuid, { index, name, faces }>` — currently completely ignored by `fusion-gallery-translator.ts:88-99`!
- **`TwoSidesFeatureExtentType` (`109` ops):** `74` `(pos, pos)`, **`9` `(pos, neg)`**, **`10` `(neg, pos)`**, **`5` `(neg, neg)`**, `7` `(0, pos)`, `4` `(pos, 0)` — **`24` signed non-positive `TwoSides` ops** mishandled by `replay-corpora-worker.mjs:369-385`!
- **Higher-order curves:** `NurbsCurve3D` (`241,122` curves across **`80` designs**), `Ellipse3D` (`260` curves across **`13` designs**), `EllipticalArc3D` (`1,350` curves across **`4` designs**).

#### Candidate Evaluation Matrix (`F-02` Curve Fidelity & Execution)

| Candidate Approach | Volume Precision | Runtime / Memory | `P-18` Impact | Verdict |
| :--- | :---: | :---: | :---: | :--- |
| **A. Exact Native OCCT Curve Edges (`makeEllipseArcOriented` / `makeBSplineEdge`)** *(verified in `node_modules/occt-wasm/dist/raw-types.d.ts:253-257` & `index.js`)* | **`~1e-12..1e-8`** (`1000×` better than `1e-5`) | Fast (`1` B-Rep edge per curve vs `200+` polyline edges) | **`+0 B`** (only in kernel port/adapter; translator never bundled in `@sjcad/app`) | **RECOMMENDED** |
| B. Tighter Polyline Discretization (`chordTol = 1e-6 mm`, `MAX_NURBS_SUBDIV_DEPTH = 14`) | `~1e-6..1e-5` (still fails high-curvature ellipses / small radii) | `10×–40×` wire edge explosion; OCCT `healWire` & `booleanOp` slowdowns/OOM | `+0 B` | Rejected (brittle & slow) |

#### Exact Engineering Fixes Across All 4 `ADR 021 §7` Failure Buckets

1. **Bucket 1 — `29` NURBS / Ellipse Discretization Failures (`volRel = 1e-5..1e-3`) -> Exact Native OCCT Curves:**
   - **Root Cause:** `fusion-gallery-translator.ts:178` sets `DEFAULT_CURVE_CHORD_TOL_MM = 5e-4` and converts every `Ellipse3D`, `EllipticalArc3D`, and `NurbsCurve3D` into inscribed `'line'` polylines (`discretizeEllipseCurve` `L510-599`, `discretizeNurbsCurve` `L601-735`). For an ellipse/spline of radius $R = 10\text{ mm}$, inscribed sagitta $\delta = 5 \times 10^{-4}\text{ mm}$ produces relative area underestimation $\approx \frac{2\delta}{3R} \approx 3.3 \times 10^{-5} > 10^{-5}$!
   - **Exact Fix:** Extend `SketchProfileSegment` (`packages/kernel/src/sketch/profile-extractor.ts:26-52`) with two optional exact curve segment variants (strictly backward-compatible; existing `profile-extractor.ts` callers unaffected) and handle them directly inside `OcctWasmBRepKernel.#buildWireFromLoop()` (`packages/kernel/src/adapter/occt-wasm-kernel.ts:1110-1194`):
     ```ts
     | {
         readonly kind: 'ellipse';
         readonly sourceEntityId: SketchEntityId;
         readonly center: Vec2;
         readonly majorAxisDir: Vec2; // unit 2D vector along major radius
         readonly majorRadius: number;
         readonly minorRadius: number;
         readonly startAngle: number; // rad in [0, 2π)
         readonly endAngle: number;   // rad; |end - start| === 2π for full ellipse
         readonly ccw: boolean;
         readonly start: Vec2;
         readonly end: Vec2;
       }
     | {
         readonly kind: 'bspline';
         readonly sourceEntityId: SketchEntityId;
         readonly degree: number;
         readonly controlPoints: readonly Vec2[];
         readonly weights: readonly number[] | null;
         readonly knots: readonly number[];          // unique knots
         readonly multiplicities: readonly number[]; // OCCT multiplicity array matching unique knots
         readonly periodic: boolean;
         readonly start: Vec2;
         readonly end: Vec2;
       }
     ```
   - **Verified `occt-wasm@5.18.6-sjcad.1` Calls (`node_modules/occt-wasm/dist/index.js`):**
     - Full ellipse (`|end - start| >= 2π - 1e-9`) or elliptical arc: lift `center`, `majorAxisDir`, and `normal` (`seg.ccw ? frame.normal : -frame.normal`) into 3D and call `this.#occt.makeEllipseArc(center3D, normal3D, majorR, minorR, startAngle, endAngle, xDir3D)` (which invokes `this.#raw.makeEllipseArcOriented(...)` when `xDir` is supplied!). Note: verify `majorRadius >= minorRadius` (swap axes & shift angles by `±π/2` if `minorR > majorR`, because OCCT `gp_Elips` throws `Standard_ConstructionError` if `majorRadius < minorRadius`!).
     - NURBS curve: collapse Fusion's flat repeated knot vector into `(uniqueKnots, multiplicities)`, lift 2D `controlPoints` to 3D flat `[x0,y0,z0,...]` via `point2DTo3D(frame, p)`, pass uniform `weights` (`Array(n).fill(1)` when non-rational), and call `this.#occt.makeBSplineEdge(poles3D, weights, uniqueKnots, multiplicities, degree, periodic)` (already proven in `occt-wasm-kernel.ts:6438`!). Keep adaptive polyline fallback ONLY if OCCT rejects a malformed/degenerate upstream spline.
   - **Expected Recovery:** **`26–29 / 29`** designs (`100%` of valid ellipses & clamped/periodic NURBS drop to `volRel <= 1e-8`).

2. **Bucket 2 — `26` Multi-Body `Cut` Scope & `TwoSides` Negative `AgainstDistance` Ambiguities:**
   - **Fix 2A (`TwoSides` Exact Signed Interval, `replay-corpora-worker.mjs:369-385`):**
     - Verified on `100229_aa33a237_0002.json` (`e1.AlongDistance = +3.81`, `e2.AgainstDistance = -1.27`): Side 1 endpoint along `n` is $z_1 = +\text{dist}_1$, Side 2 endpoint along `n` is $z_2 = -\text{dist}_2$.
     - When `|taperOneRad| <= 1e-9 && |taperTwoRad| <= 1e-9`: replace dual extrude + `booleanFuse` with ONE exact extrusion from `zMin = Math.min(z1, z2)` to `zMax = Math.max(z1, z2)` (translate `faceId` by `n * zMin`, extrude by `n * (zMax - zMin)`). Handles all `24` signed `(pos,neg)`, `(neg,pos)`, `(neg,neg)` cases with zero coplanar fuse defects!
     - When tapered and `z1 * z2 > 0` (same side of sketch plane, i.e., one distance negative): the solid is the larger-magnitude tapered prism MINUS the smaller-magnitude tapered prism (boolean cut, not fuse!).
   - **Fix 2B (`extrude_bodies` UUID Scoping, `fusion-gallery-translator.ts` + `replay-corpora-worker.mjs:399-500`):**
     - Parse `entity.extrude_bodies?: readonly string[]` and `entity.bodies?: Readonly<Record<string, { index: number; name: string }>>` into `TranslatedFusionExtrudeOp` (`affectedBodyIds: readonly string[]`, `resultBodyIds: readonly string[]`).
     - Maintain `activeBodyMap: Map<string, ShapeId>` (falling back to spatial AABB overlap ONLY for synthetic fixtures lacking UUIDs):
       - `newBody`: bind resulting unwrapped solid(s) to newly appearing UUIDs in `op.extrude_bodies` (ordered deterministically by centroid/body index when multiple disjoint profiles spawn multiple bodies).
       - `cut` / `intersect`: execute boolean cut/intersect **ONLY** against bodies whose UUID is in `op.extrude_bodies` (preserving untouched sibling bodies that spatially overlap the cutter!).
       - `join`: fuse tool solids ONLY with bodies in `op.extrude_bodies` (plus any bodies removed from `op.bodies` that merged into a surviving `extrude_bodies` UUID!).
   - **Expected Recovery:** **`23–26 / 26`** designs.

3. **Bucket 3 — `16` Body-Count Edge Cases (`replay-corpora-worker.mjs:400-526`):**
   - **Root Causes Found by Code Inspection:**
     1. `replay-corpora-worker.mjs:433-444` (`join`) does NOT call `kernel.unwrapSolids(fused)` after `booleanFuse`, leaving disjoint fused compounds opaque to subsequent `activeBodies` tracking and `cut` scoping.
     2. `replay-corpora-worker.mjs:459` drops a body after `cut` if `!isValidShape(cutId)` without attempting `kernel.healSolid` / `fixShape` on grazing coplanar cut faces.
     3. When a `NewBody` feature has `> 1` profiles (`L403-413`), `booleanFuse(toolSolids[0], toolSolids.slice(1))` merges touching profiles into 1 solid, which is right when `op.extrude_bodies.length === 1`, but if `op.extrude_bodies.length === toolSolids.length` (tangent-touching distinct bodies in Fusion), fusing them collapses body count from `2 -> 1`! Checking `op.extrude_bodies.length` prevents false merges.
   - **Expected Recovery:** **`13–16 / 16`** designs.

4. **Bucket 4 — `12` Upstream Profile Loop Gaps (`> 0.01 mm`) & `~30` Mixed-Curve / Degenerate Loops (`fusion-gallery-translator.ts:877-1237`):**
   - **Fix 4A (Endpoint Snapping & Micro-Sliver Filtering):**
     - On `NurbsCurve3D` (`L707-718`) and `EllipticalArc3D` (`L554-596`), exact endpoints are often projected from 3D face intersections with `1e-2..5e-2 mm` chord-end drift against adjacent `Line3D`/`Arc3D` endpoints. Relaxing chain-stitch snap tolerance selectively from `LOOP_CONNECT_TOL_MM = 1e-2` to a staged `1e-2 -> 5e-2 mm` (only when gap `< 0.5%` of loop perimeter AND inserting an explicit closing `Line3D` micro-bridge if `gap <= 0.05 mm`, never altering valid `<= 1e-2 mm` loops) closes minor upstream Fusion JSON rounding gaps cleanly.
     - Filter duplicate/overlapping zero-area back-and-forth slit segments (generalizing the 2-circle annular slit handler at `L1172-1205` to **arbitrary-curve slit bridges**: any pair of identical-reversed `Line3D` segments `A->B` and `B->A` within `1e-4 mm` inside a single `is_outer: true` loop splits into an outer CCW loop + inner CW hole loop!).
     - Handle `outerLoops.length > 1` (`L1510-1516`): Fusion occasionally emits a single profile key containing `2` disjoint `is_outer: true` loops; emit `k` separate `SketchProfileRegion` entries (assigning each hole loop to its containing outer loop via 2D point-in-loop test) instead of rejecting with `expected 1`.
     - Handle `Arc3D` reversed-normal ambiguity (`L791-845`): when `evalTol` fails because `coordMode` auto-detection (`L347-374`) misclassified a sketch plane near `z = 0`, re-test `'world'` vs `'local'` using **all** curves in the sketch rather than one profile.
   - **Honest Feasibility Verdict (`F-02`):**
     - Out of `148` remaining failures (`1,577 / 1,725 = 91.42%`), **`~115–138` are mathematically fixable translator/execution bugs** (Buckets 1–4 above), lifting `F-02` to **`~1,692–1,715 / 1,725` (`98.09%–99.42%`)** (`Unverified — needs spike` for exact post-fix count on the full `1,725` corpus!).
     - A small residual (~`10–25` designs) may contain genuine upstream Autodesk `r1.0.1` export defects (e.g., corrupted JSON loops missing curves, self-intersecting splines, or STEP vs JSON parameter mismatches). If post-remediation `F-02` lands `>= 99.0%` (`>= 1,708 / 1,725`), **`F-02` flips to full Scorecard `PASS`**. If honest empirical verification proves a strict dataset defect ceiling `< 99.0%` after all 4 fixes, every remaining design is cataloged individually with its upstream root cause for an explicit Owner ADR review — **never weakening `>= 99%` or `volRel <= 1e-5`**.

---

### 4.2 `X-05` Remediation (`966 / 1,000 = 96.6%`, `34` Remaining Models, `8` Crashes/Timeouts)

#### Key Discovery: `occt-wasm@5.18.6-sjcad.1` ALREADY Exposes Full OCCT Shape Healing!

Direct inspection of `main:wasm/upstream.json`, `node_modules/occt-wasm/dist/raw-types.d.ts:413-423`, `node_modules/occt-wasm/dist/index.d.ts:718-731`, and `node_modules/occt-wasm/dist/index.js` proves that **SJ Cad's custom WASM binary (`5.18.6-sjcad.1`, `4,620,162 B / 5,000,000 B`) ALREADY compiles and exports**:
- `occt.fixShape(shape)` -> OCCT `ShapeFix_Shape` (`raw-types.d.ts:415`)
- `occt.healSolid(shape, tolerance)` -> `ShapeFix_Solid` / `ShapeFix_Shape` tolerance pass (`raw-types.d.ts:418`, already called in `occt-wasm-kernel.ts:3261,3611,3998,4587`)
- `occt.healFace(shape, tolerance)` & `occt.healWire(shape, tolerance)` (`raw-types.d.ts:420-421`)
- `occt.fixFaceOrientations(shape)` (`raw-types.d.ts:422`)
- `occt.removeDegenerateEdges(shape)` (`raw-types.d.ts:423`)
- `occt.sew(shapes, tolerance)` (`raw-types.d.ts:271`)
- `occt.tessellateRelative(id, linDefl, angDefl)` (`raw-types.d.ts:312`, wired via `occt.tessellate(shape, { relative: true, ... })` in `index.js`)

**Zero custom Emscripten WASM rebuild is required for Phase 1 of `X-05` remediation** (`+0 B` WASM, preserving `379,838 B` headroom below the `5,000,000 B` WASM limit)!

#### Root-Cause Remediation Across All 3 `X-05` Failure Classes (`34` Models)

1. **Class 1 — `22` Upstream Onshape STEP Files Failing Strict `BRepCheck_Analyzer` (`valid=false`):**
   - **Root Cause:** `OcctWasmBRepKernel.importStep()` (`packages/kernel/src/adapter/occt-wasm-kernel.ts:5507-5514`) returns raw `STEPControl_Reader` output with zero healing pass. Onshape Parasolid->STEP exports frequently carry minor seam-pcurve tolerance mismatches, unoriented shell normals, tiny degenerate edges (`< 1e-7 mm`), or unclosed wire bounds that fail strict `BRepCheck_Analyzer` (`isValid === false`) even though geometry is geometrically sound (tessellating cleanly up to `332,996` triangles!).
   - **Exact Fix:** Add opt-in `healImportedShape(shapeId: ShapeId, options?: { toleranceMm?: number }): { readonly shapeId: ShapeId; readonly healed: boolean; readonly isValid: boolean }` on `BRepKernel` & `OcctWasmBRepKernel` (never mutating caller handles; strictly releasing intermediates on every path for `P-13 = 0`):
     1. Fast path: if `this.#occt.isValid(handle)` is already `true`, return unchanged (`0 ms` overhead on valid models!).
     2. Stage 1: `s1 = this.#occt.fixShape(handle)` -> check `isValid(s1)`.
     3. Stage 2 (if `!isValid(s1)`): `s2 = this.#occt.removeDegenerateEdges(s1)` -> `s3 = this.#occt.fixFaceOrientations(s2)` -> `s4 = this.#occt.fixShape(s3)` -> check `isValid(s4)`.
     4. Stage 3 (if still invalid): `s5 = this.#occt.healSolid(s4, toleranceMm)` (`1e-4 mm` then `1e-3 mm`) -> check `isValid(s5)`.
     5. Keep `importStep()` strict by default for `K-08`/`X-03`, and invoke `healImportedShape()` inside `evaluateSingleAbcModel()` (and expose an explicit `"Heal Imported STEP"` action for users importing noisy vendor/Onshape STEPs!).
   - **Honest Status:** Exact healing yield across the `22` Onshape ABC models is **`Unverified — needs spike`** (Node runtime is unavailable in the read-only research sandbox; a `~2 min` Track 12A-3 spike against the `22` cached files will measure exact yield immediately).

2. **Class 2 — `6` `60 s` Per-Model Timeouts & `2` OCCT `BRepMesh` `memory access out of bounds` Aborts (`8` Crashes):**
   - **Root Cause:** Look at `replay-corpora-worker.mjs:701`:
     ```js
     const mesh = kernel.tessellate(shapeId, { linearDeflection: 0.05 });
     ```
     **Fixed absolute `linearDeflection: 0.05 mm`** on arbitrary-scale ABC models is a classic `BRepMesh_IncrementalMesh` bomb:
     - On a `2,000 mm`–`10,000 mm` Onshape assembly or high-face-count model (`> 2,000` curved NURBS faces), fixed `0.05 mm` absolute deflection forces `BRepMesh` to generate **millions of triangles** (`10^7+` vertices), exhausting either the `60 s` watchdog (**the `6` timeouts**) or the `wasm32` `2 GiB` linear heap / `2 MiB` Emscripten stack inside `BRepMesh_Delaun` (**the `2` `memory access out of bounds` aborts**!).
     - Additionally, meshing an unhealed shape with degenerate zero-length edges or self-intersecting pcurves triggers known OCCT `BRepMesh` null-pointer / stack-overflow OOB traps before `ShapeFix_Shape` cleans them.
   - **Exact 3-Step Mitigation (Pure TS first — Zero WASM Rebuild):**
     1. **Heal BEFORE Tessellating:** Run `healImportedShape()` (including `removeDegenerateEdges` + `fixShape`) *before* calling `tessellate()`, eliminating malformed pcurve/edge triggers into `BRepMesh`.
     2. **Scale-Aware Adaptive Deflection (`BBox` + Face-Count Guard):** Query `getBoundingBox(shapeId)` (exact analytical/loose bounds) and `subShapeCount(shapeId, 'face')` *before* meshing:
        - If `maxDiagMm <= 500 && faceCount <= 500`: keep strict `linearDeflection: 0.05, angularDeflection: 0.5`.
        - Otherwise use `relative: true` (`tessellateRelative`, `linearDeflection: 0.002` relative to edge/face size, `angularDeflection: 0.5`) or scale `linearDeflection = Math.max(0.05, maxDiagMm * 5e-4)` — mathematically identical visual fidelity on large assemblies while bounding triangle count and memory to `< 500k` tris and `< 5 s`!
     3. **Optional Custom WASM `BRepMesh` Guard (Stage 2 Fallback — ONLY if Track 12A-3 Spike Confirms Any OOB Survives Steps 1–2):** If either of the `2` `BRepMesh` OOB models still aborts after pre-mesh healing + `tessellateRelative`, inspect the exact 2 ABC model filenames in Track 12A-3 and evaluate a targeted `wasm/patches/occt/006-brepmesh-oob-guard.patch` (plus raising `stackSizeBytes` from `2 MiB -> 4 MiB` in `wasm/upstream.json` if stack overflow in recursive `BRepMesh_Delaun`, `+0 B` WASM size!). Tag as **`Unverified — needs spike`** until Track 12A-3 identifies the exact 2 crashing ABC filenames.

3. **Class 3 — `1` `0`-Face Wireframe STEP + `3` Residual Invalid Models:**
   - A `0`-face wireframe STEP (`subShapeCount(id, 'face') === 0`) has no surfaces to triangulate (`triangleCount === 0`) and MUST honestly remain `valid: false` (never fabricate triangles or skip it from the `1,000`-model denominator!).
   - **Honest Feasibility Verdict (`X-05`):**
     - To cross **`>= 99.0%` (`>= 990 / 1,000`)** with **`0` crashes**, Wave 12 needs **`>= 24`** of the `33` non-wireframe failures to heal/complete (`+24` on `966` = `990 / 1,000 = 99.0%`, `0` crashes).
     - That is **architecturally plausible** if `fixShape`/`healSolid` heals `>= 16/22` of the invalid Onshape STEPs AND adaptive `tessellateRelative` + pre-mesh healing clears `8/8` of the timeouts/OOB aborts.
     - If Track 12A-3's live spike proves `0` crashes (`crashes === 0`) and lifts `X-05` to `>= 99.0%`, **`X-05` flips to full Scorecard `PASS`**. If `crashes === 0` is achieved but unhealable upstream Onshape B-Rep defects cap strict `BRepCheck_Analyzer` below `99.0%` (e.g., `98.2%–98.8%`), document the exact per-model `BRepCheck_Status` failure table honestly under `ADR 021` §7 without weakening `>= 99%`.

---

## §5 — Golden Verification Strategy, Risks & Wave 12 Stage/Track Decomposition

### 5.1 Golden Verification Strategy (Exact Quantitative Gates)

| Domain | Verification Target | Exact Pass Criterion |
| :--- | :--- | :--- |
| **Product Realism (`43eafd7`)** | `belt-and-buckle-3d.test.ts` + `watch-case-and-movement-3d.test.ts` + `product-realism-belt-buckle-watch.spec.ts` | All `4` buckle styles (`heel-bar`/`center-bar`/`roller`/`watch-tang`), both belt modes (`buckled-loop` & `flat-pattern`), `Ø40 mm` watch case (`Ø36.65 mm` movement bore, `Ø0.85 mm` spring-bar bores), & 17-jewel `HG-3` curved bridges: `allValid === true`, analytical volume bounds within `<= 1%`, `P-13 = 0` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`). |
| **Knowledge & DFM (`OR-17`)** | 8 `@sjcad/leather` suites + new `@sjcad/interchange` CAM/DST tests + catalog JSON parity test | Exact integer mating-seam parity `N_A === N_B`; exact `gcd(L, B) === 1` Turk's Head; `<= 1e-9` sizing & neutral-axis parity; `DFM-L04` hard throw (`0` bytes emitted) on banned CO₂ laser materials (`Kydex`/`PVC`/`FKM`/`ePTFE`/`G10`/`Poron`); clicker tonnage bridge exact to `1e-12` (`(tonsPerInch * 2000) / 25.4`); Tajima `.DST` round-trip error `<= 0.05 mm` (`0.5` unit) & `512 B` header check; `100%` ID parity between `@sjcad/leather` & `packages/app/public/knowledge/*.json`. |
| **Corpus Remediation (`F-02` / `X-05`)** | Unit regression suites (`fusion-gallery-translator.test.ts`, `step-healing.test.ts`) + live out-of-git `.corpus-cache/` replay | Exact OCCT ellipse/NURBS extrusion `volRel <= 1e-8` (vs `1e-5` gate); signed `TwoSides` `[+12.7, +38.1]` exact volume `25.4 * A`; multi-body `extrude_bodies` selective `Cut` preserves untouched sibling body; `P-13 = 0` after every model; `0` CAD files in Git; `0` PR CI network calls; live `F-02` & `X-05` summaries honestly ingested without tolerance weakening. |
| **Bundle, Perf & 3-Layer QA** | `npm run verify`, `test:coverage`, `check-bundle-size.mjs`, Layer 2 (`01`–`15`), `@jay` + `@hamilton` Brief `H8` | `P-18 <= 495,000 B` (`<= 500,000 B` immutable, `3` `.js` assets), `dist/sw.js < 5,000 B`, `WASM <= 5,000,000 B`, `Q-04 = 0` lint warnings, `Q-02` coverage floors intact, `P-17 = 0` long tasks, `maxDiff <= 0.5%` Layer 2 visual parity. |

### 5.2 Risks, Unknowns & Spike Items

| Risk / Unknown | Impact | Mitigation / Spike Gate |
| :--- | :---: | :--- |
| **`P-18` Budget Squeeze** (`491,492 B` baseline + `~8.7 KB` realism + `~10–14 KB` trimmed knowledge core + UI) | High (blocks merge if `> 500,000 B`) | **Mandatory Stage 0 Reclamation** (`>= 20–25 KB` reclaimed per `@hamilton` `A8`) + `/knowledge/*.json` prose externalization + `cad.worker.ts` selective symbol imports. |
| **`X-05` Exact `fixShape`/`healSolid` Yield & `2` `BRepMesh` OOB Aborts** (`Unverified — needs spike`) | Medium | Run `2 min` Track 12A-3 diagnostic spike on the `34` cached failing ABC models first; only build `occt-wasm-5.18.6-sjcad.2` if an OOB abort survives `fixShape` + `removeDegenerateEdges` + `tessellateRelative`. |
| **`F-02` Residual Upstream Dataset Defects** (`Unverified — needs spike`) | Medium | Measure exact pass rate after all 4 translator/executor fixes; never weaken `>= 99%` or `volRel <= 1e-5`; publish per-model failure audit for any irreducible upstream JSON defects. |
| **OCCT `gp_Elips` `majorR < minorR` & Periodic BSpline Knot Multiplicity** | Low–Medium | Enforce `majorR >= minorR` axis swap in `#buildWireFromLoop` and add dedicated unit tests for elliptical arcs (`majorR < minorR`, CW/CCW, full closed) and rational/periodic NURBS loops. |
| **`pwa-sw-plugin.ts` Merge Conflict** between PR #94 (`/manual.html`) and Stage 0 (`/knowledge/*.json`) | Low | Merge PR #94 (renumbered `ADR 024`/`OR-18`) either right before Stage 0 or absorb both precache rules cleanly in Stage 0. |

### 5.3 Recommended Wave 12 Stage/Track Decomposition & Disjoint File Ownership Preview (`A ∩ B ∩ C = ∅`)

Designed for `@adams` to lock directly into **`docs/decisions/022-wave-12-v1-1-architecture.md`** and **`docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md`**:

```
Pre-Wave Hygiene PRs (+0 B JS):
  PR-H1: Rebase PR #90 (OR-14) + PR #91 (OR-15/16) -> main
  PR-H2: Reconcile PR #96 + PR #97 (.agents/rules/05..06) + Madison Monitor (ADR 023) -> main
  PR-H3: Rebase PR #94 Platform Science Manual (renumbered ADR 024 / OR-18) -> main
        │
        ▼
Stage 0 — W12-STAGE0-P18-RECLAMATION (Sequential, off main):
  - Reclaim >= 20–25 KB Brotli JS per @hamilton A8 (P-18 <= ~470,000 B)
  - Add `/knowledge/*.json` offline SW precaching in `packages/app/pwa-sw-plugin.ts`
  - Add `packages/app/tests/pwa-sw.test.ts` coverage for `/knowledge/*.json`
        │
        ▼
Phase 12A — 3 Parallel Pairwise-Disjoint Headless Tracks (A ∩ B ∩ C = ∅, +0 B App JS):
  ├── Track A (`W12-PRODUCT-REALISM-CORE`):
  │     Owned: `docs/research/R14b-product-realism-belts-buckles-straps-watches.md`,
  │            `packages/leather/src/hide-library.ts`,
  │            `packages/leather/src/patterns/{brep-3d-helpers,belt-3d-builder,buckle-3d-builder}.ts`,
  │            `packages/leather/tests/patterns/belt-and-buckle-3d.test.ts`,
  │            `packages/horology/src/horology-parts/watch-case-builder.ts`,
  │            `packages/horology/src/kinematics/hg3-movement.ts`,
  │            `packages/horology/src/index.ts`,
  │            `packages/horology/tests/watch-case-and-movement-3d.test.ts`
  │     (Note: NO edit to `packages/leather/src/patterns/index.ts` or `packages/leather/src/index.ts` —
  │      coordinator-wired in Phase 12B or owned exclusively by Track B -> zero barrel collisions!)
  │
  ├── Track B (`W12-LEATHER-KNOWLEDGE-AND-CAM`):
  │     Owned: `docs/knowledge/**` (17 files from b8b171f),
  │            `packages/leather/src/{materials,dfm,stitching}/**`,
  │            `packages/leather/src/patterns/{belt-sizing-engine,multi-layer-physics}.ts`,
  │            `packages/leather/tests/{materials,dfm,stitching}/**`,
  │            `packages/leather/tests/patterns/{belt-sizing-engine,multi-layer-physics}.test.ts`,
  │            `packages/app/public/knowledge/{leather-materials-meta,stitch-lace-catalog-meta,leather-dfm-remedies}.json`,
  │            `packages/interchange/src/2d/{leather-cam-layers,tajima-dst-exporter}.ts`,
  │            `packages/interchange/src/2d/index.ts`,
  │            `packages/interchange/tests/{leather-cam-layers,tajima-dst-exporter}.test.ts`
  │
  └── Track C (`W12-CORPUS-REMEDIATION`):
        Owned: `packages/kernel/src/sketch/profile-extractor.ts` (`ellipse`/`bspline` segment union),
               `packages/kernel/src/port/brep-kernel.ts` (`healImportedShape`),
               `packages/kernel/src/adapter/occt-wasm-kernel.ts` (`makeEllipseArc`/`makeBSplineEdge`/`healImportedShape`),
               `packages/kernel/src/bench/fusion-gallery-translator.ts`,
               `packages/kernel/scripts/{replay-corpora-worker,replay-corpora}.mjs`,
               `packages/kernel/tests/{bench-fusion-remediation,step-healing}.test.ts`
        │
        ▼
Phase 12B — W12-APP-INTEGRATION (Single Integrator Track after 12A merges):
  - Wire unified `packages/leather/src/{index,patterns/index}.ts` barrel exports (combining Track A + Track B cleanly)
  - Wire `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts` (with zero-copy `Transferable` fix on belt `preview3D`)
  - Wire `packages/app/src/viewport/{assembly-renderer,stitch-lace-renderer,viewport}.ts`
  - Wire `packages/app/src/ui/{studio-drawer,horology-panel,leather-dfm-panel}.ts` & `packages/app/src/main.ts`
  - Add `packages/app/e2e/product-realism-belt-buckle-watch.spec.ts` + `packages/app/e2e/leather-knowledge-dfm.spec.ts`
  - Add Layer 2 script `15-realism-and-leather-dfm.ts` (`64 -> 68+` Layer 2 checks)
        │
        ▼
Stage Close (`chore/wave-12-close` -> `v1.1.0` tag):
  - Re-run out-of-git `F-02` & `X-05` corpora replay + `docs/benchmarks/corpora/*.json`
  - Run `npm run verify`, `test:coverage`, `bench`, `test:handson`, `P-18 <= 495,000 B`
  - Mandatory Dual Sign-Off (`@jay` CERTIFIED PASS + `@hamilton` Brief H8 METROLOGY & CONVERSION CERTIFIED PASS)
  - Update `CURRENT-STATE.md`, `SCORECARD.md`, `INBOX.md`, `NEXT-CHAT.md`, bump `1.0.0 -> 1.1.0`, cut tag `v1.1.0`
```

### 5.4 Proposed `ADR 022` Outline for John Adams (`@adams`)

1. **Decision 1 — Canonical ADR / Research / OR Registry Lock:** Codify §1.3 table (`ADR 022` Wave 12 master superseding `38647de` draft, `ADR 023` Madison Monitor, `ADR 024` Platform Science Manual, `R14b`, `OR-14`..`OR-18`) and pre-wave hygiene PR sequence.
2. **Decision 2 — Mandatory Stage 0 `P-18` Reclamation & Offline `/knowledge/*.json` Externalization:** Bind `@hamilton` `A8` reclamation levers (`>= 20–25 KB`), SW precaching of `/knowledge/*.json` (`+0 B` `P-18` JS), and Single-Side Worker Guard.
3. **Decision 3 — Unified Product Realism (`R14b`) & Leather Knowledge Engine (`OR-17`) Architecture:** Lock `hide-library.ts` `physicsProfileId` FK bridge, 8-layer CAM & Tajima `.DST` exporters, exact clicker tonnage unit bridge (`(tonsPerInch * 2000) / 25.4`), `DFM-L01` (`2.0 mm`) / `DFM-ST-04` (`3.0 mm`) harmonization, and hard `DFM-L04` CO₂ laser safety block + chrome-tan HEPA advisory.
4. **Decision 4 — Post-`v1.0.0` Corpus Remediation (`F-02` & `X-05`) with Zero Tolerance Weakening:** Lock exact native OCCT `makeEllipseArc`/`makeBSplineEdge`, `extrude_bodies` UUID scoping, signed `TwoSides` interval, and `occt-wasm@5.18.6-sjcad.1` `fixShape`/`healSolid`/`tessellateRelative` pipeline (custom WASM rebuild gated strictly on spike proof).
5. **Decision 5 — 4-Stage Disjoint Execution & Dual Sign-Off (`@jay` + `@hamilton` Brief `H8`):** Lock pairwise-disjoint ownership matrix (`A ∩ B ∩ C = ∅`), Coordinator-Only Shared State Rule, and `v1.1.0` release gate.
