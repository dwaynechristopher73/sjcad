# SJ Cad — Master Roadmap

> Aligned strictly with [NORTH-STAR.md](../architecture/NORTH-STAR.md), [OWNER-INPUTS.md](../architecture/OWNER-INPUTS.md), and [ADR 011](../decisions/011-competitive-benchmarks-and-parity-gates.md). Every milestone decomposes into vertical slices sized for a single bounded Gemini coding session (40–65% context, 70% hard handoff ceiling), and every slice from `INFRA-BENCH-1a` onward carries explicit ADR `011` metric exit gates (`E-05` & `P-13` apply to every slice).

## Completed Foundations & Research
- **Milestone 0 (`f8b2ef0`):** Monorepo (`packages/kernel`, `packages/app`), `occt-wasm` headless adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright verification harness (ADRs `001`, `002`).
- **Milestone 1 (`4318b88`):** Fusion 360 + SolidWorks hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, multi-primitive feature tree (`Box`, `Cylinder`, `Sphere`), PropertyManager draft/preview/commit, deterministic undo/redo, single/compound STEP export (ADR `003`).
- **Autonomous Workflow Charter (`0e6f76a`, ADR `004`):** Immutable `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction 40–65% / 70% hard handoff ceiling, GitHub Actions CI (`.github/workflows/ci.yml`).
- **Phase 0 — Upfront Cross-Domain Research Sprint (`c29ad7f`, merged into `main`):**
  - `R1` (`docs/research/R1-sketch-solver-and-brep.md`) -> ADR `005` (`005-sketch-solver.md`)
  - `R2` (`docs/research/R2-leathercraft-and-surfacing.md`) -> ADR `006` (`006-surfacing-and-leathercraft.md`)
  - `R3` (`docs/research/R3-horology-and-assemblies.md`) -> ADR `007` (`007-horology-and-assemblies.md`)
  - `R4` (`docs/research/R4-manufacturing-and-cam.md`) -> ADR `008` (`008-manufacturing-and-cam.md`)
- **Infrastructure Slice — Live Visual QA, Watchable Playwright & GitHub CI (`1315abe` / `c7ef2aa`, ADR `009`) — COMPLETED:**
  - Opt-in headed/slowMo Playwright (`SJCAD_PW_HEADED`, `SJCAD_PW_SLOWMO`, Wayland-safe `--ozone-platform-hint=auto`) + `test:e2e:watch` / `test:e2e:ui` scripts; headless `npm run verify` unchanged.
  - `workflow_dispatch:` added to `.github/workflows/ci.yml`; 3-layer QA gate embedded in `.agents/agents/verifier.md`, `03-builder-session-template.md`, `SESSION-REPORT-TEMPLATE.md`, and `docs/handoffs/LIVE-TESTING-GUIDE.md`.
- **Research Deep Dive `R5` (`d86ddf6`, `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`) -> ADR `010` (`010-sketcher-ui-and-m3-topology.md`) — COMPLETED & LOCKED:**
  - Verified `occt.meshShape` `faceGroups`, `M2.3a`/`M2.3b` Sketcher SVG overlay + orthographic normal-to-sketch camera + latest-wins 60 FPS Worker drag protocol, `M3.1` `occt-wasm@5.18.1` `EvolutionData.*Indexed` persistent naming & solid modeling safety rules, and `M3.2` `clipper2-ts` (`1e6` centroid-shifted scaling & `94.9 mm` cross-product overflow guard).
- **Research Deep Dive `R6` (PR #7 `94209cb`, `docs/research/R6-competitive-benchmarks-and-parity-targets.md`) -> Audit (`docs/benchmarks/R6-AUDIT.md`) -> ADR `011` (`011-competitive-benchmarks-and-parity-gates.md`) — COMPLETED & LOCKED:**
  - Audited all 107 competitive metrics and 11 roadmap gaps (plus audit-discovered `G-12`) against merged `main` (`94209cb`), applied ratchet tightenings (`K-02`, `S-01`), and locked the 107-metric Parity/Lead registry (`75 MUST-MATCH`, `24 BEAT`, `8 DECLARED-GAP`), `Q1` horology `<= 1e-5 mm` test gate, `INFRA-BENCH-1a`/`1b`/`2`/`3`, `INFRA-PERSIST-1`, and `M3.4a`–`M3.4c`.
- **Owner Inputs, Reference Specs, 34-Gap Register & Shop Measurement Kit (PR #8 `5b607bd` & PR #9 `64c61a4`, `docs/architecture/OWNER-INPUTS.md`, `REFERENCE-SPECS.md`, `OWNER-INPUTS-GAPS.md`, `MEASUREMENT-KIT.md`) — COMPLETED & MAPPED:**
  - Locked owner vertical ranking (`1. Leather`, `2. Industrial Machinery`, `3. Horology` — watch case & single gear pair before full movement), benchmark desktop spec (`Ryzen 9 3950X` 16C/32T, `32 GB` RAM, `RTX 3060 12 GB`, `Chromium 155`), confirmed shop equipment (`Cobra Class 4`, Bridgeport Series I class w/ DRO, `20-ton` + `40-ton` Herman Schwabe clicker presses, investment flasks), all 13 confirmed golden projects (`LG-1`–`5`, `MG-1`–`5`, `HG-1`–`3`), 4 shop test protocols (`MEASUREMENT-KIT.md`), and owner requirements `OR-01`–`OR-13` (mapped below).

---

## Milestone 2 — 2D Parametric Sketcher, Constraint Solver & Profile Extrusion (100% Complete on `main`)
1. **M2.1 — Precision Profiles & Headless Sketch/Solver Core (`packages/kernel`) — COMPLETED (`be858e8` / `d0137e3`).**
2. **M2.2 — Closed Profile Detection & Extrude / Revolve Features (`packages/kernel`) — COMPLETED (`0163672`, Merged PR #1 `4087943`, CI `45142687537`).**
3. **M2.3a — Interactive 2D Sketcher Workbench UI (`packages/app`) — COMPLETED (`7fadf26`, Merged PR #2 `eb76dd5`, CI `45153517868`).**
4. **M2.3b — Inline Dimension Editing, Extrude/Revolve PropertyManagers, 3D Sketch Wireframes & Golden E2E (`packages/app`) — COMPLETED (`9492599`, Merged PR #3 `35cb4b1`, CI `45206444974`).**

---

## Milestone 3 — Solid Modeling Suite, Competitive Parity Infrastructure & Tier-1 Interchange
1. **M3.1 — Core Parametric 3D Features & Persistent Topology (ADR `010` §5):**
   - **M3.1a — Persistent Topological Naming, Compound Unwrapping & Solid Dressing (`Fillet`, `Chamfer`, `Shell`, `Boolean`) — COMPLETED (`f3f7db1`, Merged PR #4 `4e27da0`, CI `45258264881`).**
   - **M3.1b — Datum Planes/Axes, Patterns, Mirror, Loft & Sweep — COMPLETED (`85b05b6`, Merged PR #5 `fd724f5`, CI `45277956136`).**
   - **M3.1c-1 — 3D Edge/Face Topology Picking & Solid Dressing Workbench UI (`Fillet`, `Chamfer`, `Shell`, `Boolean`) — COMPLETED (`499e713`, Merged PR #6 `ac037be`, CI [`45292118310`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45292118310) `2m16s`, Layer 2 PASS, `@verifier` PASS):**
     - Opt-in read-only `EdgeDescriptor.samplePoints`, `shellShape` silent-noop rejection (`INVALID_SOLID_OPERATION`), Worker `INSPECT_EDGES`/`INSPECT_FACES` & structured `CadWorkerError`, modular 3D edge/multi-face `TopologyPickerController`, `SOLID → MODIFY` ribbon & full create/edit PropertyManagers, narrow-width ribbon scroll polish, and golden `solid-dressing.spec.ts`.
   - **INFRA-BENCH-1a — Competitive Benchmark Harness Core, `BRepKernel` Port Extensions & Group K Gates (`kernel-only`, ADR `011`) — COMPLETED (`c7d561e`/`c6a4099`, Merged PR #10 `1b135f0` & PR #12 `e235be9`, CI [`45303775734`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45303775734) & [`45305004524`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45305004524), `@verifier` PASS):**
     - Headless 107-metric registry (`metric-registry.ts`), `BenchmarkReport` & `HostFingerprint` schema, real-run `SCORECARD.md` generator (`not yet measured` honest accounting), `npm run bench` script, `vitest bench` verification, `BRepKernel` extensions (`createCone`, `createTorus`, `getCenterOfMass`, `getInertia`, `importStep`, `toBREP()` `getShapeMaxTolerances`, canonical deterministic `exportStep`, selective `#hasSphericalFace` `0.4×` chord-bound tessellation, `P-13` native `occt.shapeCount` arena leak hardening).
     - **Exit Gates:** `K-01`, `K-02`, `K-03`, `K-04`, `K-05`, `K-06`, `K-08` (STEP), `K-09`, `K-10`, `K-11`, `P-13`.
   - **INFRA-BENCH-1b — Groups S, F, P Benchmarks & Post-Build Bundle Size Gate (`kernel-only` + root `package.json` post-build check, ADR `011`) — COMPLETED (`c259653`/`563c340`, Merged PR #13 `a94ee9d`, CI [`45310541285`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45310541285), `@verifier` PASS; 3 open `MUST-MATCH` FAILs `S-05`/`P-03`/`P-07` remediated in `PERF-1a`/`PERF-1b` per ADR `013` §7):**
     - Sketch/feature accuracy & determinism corpora (`S-01` 3-profile tag, `S-04` 30 seeded faults, `S-08` 100 profiles, `F-06` 100 naming edits, `F-07` 1,000 undo/redo sequences, `F-08` incremental vs clean rebuild), timed `npm run bench` 5-run median benchmarks (`S-05`, `P-02` Node, `P-03`–`P-08`, `P-16`), and post-`build` Brotli `q=11` `P-18` gate (`<= 0.5 MB` JS + `<= 5 MB` WASM) in `npm run verify`.
     - **Exit Gates:** `S-01`, `S-04`, `S-05` *(FAIL -> `PERF-1a`)*, `S-08`, `F-06`, `F-07`, `F-08`, `P-02` (Node), `P-03` *(FAIL -> `PERF-1b`)*, `P-04`, `P-05`, `P-06`, `P-07` *(FAIL -> `PERF-1b`)*, `P-08`, `P-16`, `P-18`.
   - **INFRA-PERSIST-1 — Document Persistence, Autosave, Crash Recovery, Schema Versioning & Timeline Suppress/Rollback (`UI-touching`, `G-04` + `G-12` part 1, Owner Q5/Q8) — COMPLETED (`6a07041`/`d48829d`/`febd5d5`/`fbe7a1e`, Merged PR #14 `f0d7739`, CI [`45317702293`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45317702293), Layer 2 `PASS`, `@verifier` PASS):**
     - `DocumentState.schemaVersion` + deterministic JSON `serialize`/`deserialize` & forward-migration registry (`packages/kernel`), file Save/Open (`.sjcad.json`), IndexedDB/localStorage autosave & 50 killed-tab crash recovery, plus `SET_FEATURE_SUPPRESSED` command and interactive timeline rollback bar (`timeline.ts`).
     - **Exit Gates:** `E-03`, `E-04`, `E-05`, `P-13`, `P-18`.
   - **M3.1c-2 — 3D Datum Visualization & Patterns / Mirror / Loft / Sweep Workbench UI (`UI-touching`) — COMPLETED (`8c075af`/`a546be1`/`a8c1383`/`ea63549`/`6b42abf`, Merged PR #15 `083ed2c`, CI [`45369216775`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45369216775) `4m35s`, Layer 2 `PASS`, `@verifier` PASS):**
     - 3D translucent `DatumPlane` & `DatumAxis` renderer (`datum-renderer.ts`) wired into Sketch Plane Pick Mode (`Sketch on DatumPlane`) & `Revolve` axis selection (`DatumAxis`), `SOLID → CONSTRUCT / PATTERN & MIRROR / SWEEP & LOFT` ribbon groups, create/edit PropertyManagers for `DatumPlane`, `DatumAxis`, `Mirror`, `LinearPattern`, `CircularPattern`, `Loft`, and `Sweep` (reusing `M3.1c-1`'s picker), folded `M3.1b` `sweepShape` hardening, golden E2E (`datums-patterns-loft-sweep.spec.ts`), and mandatory ADR `009` Layer 2 live visual QA.
     - **Exit Gates:** `K-11`, `E-05`, `P-13`, `P-18`.
   - **INFRA-MODULAR-1 — Multi-Team Wave Architecture, 5 Headless Domain Packages & Worktree CLI (ADR `012`) — COMPLETED (Merged PR #16 `f8308ad`):**
     - Scaffolded `@sjcad/interchange`, `@sjcad/leather`, `@sjcad/horology`, `@sjcad/assembly`, `@sjcad/cam`, added `FeatureExtensionRegistry`, hardened `boundaries.test.ts` across all 6 headless packages, added `npm run wave:worktrees`, and locked ADR `012` + `docs/prompts/waves/wave-1/`.
   - **INFRA-BENCH-2 — External Corpus Downloaders & Robustness/PDQ Torture Suites (`kernel-only`, ADR `011`) — ACTIVE NEXT (`feat/infra-bench-2-corpora-pdq-and-robustness`, measurement work — continues during feature hold):**
     - Out-of-git pinned-ID corpus fetcher with license hygiene checks (Fusion 360 Gallery test split, NIST CTC/FTC/STC, ABC 1,000-model sample), profile-scaled PDQ checker (`X-13`), and full fillet/boolean/shell torture suites.
     - **Exit Gates:** `S-07`, `F-02`, `F-03`, `F-04`, `F-05`, `X-03`, `X-05`, `X-13`.
   - **INFRA-BENCH-3 — Lightweight PWA Offline Service Worker & Desktop Viewport/Worker Perf Suite (`UI-touching`, ADR `011` + Owner Q8) — QUEUED (measurement work — continues during feature hold):**
     - Lightweight `manifest.json` + precaching Service Worker for true offline reload (`E-01`), Playwright desktop FPS/latency/long-task harness (`P-01`, `P-02` Worker, `P-09`, `P-10`/`A-03` synthetic 500-mesh proxy, `P-11`, `P-17`), and cross-OS Chromium determinism report (`E-02`).
     - **Exit Gates:** `P-01`, `P-02` (Worker), `P-09`, `P-10` (proxy), `A-03` (proxy), `P-11`, `P-17`, `E-01`, `E-02`.
2. **Test-Hardening & Performance Remediation Hold (ADR `013`, Blocking `M3.2` & Wave 1 Feature Tracks `A`/`B`/`D`/`E` Until All 9 Merge):**
   - **HARDEN-0 — Vitest 4 Workspace Upgrade (`kernel-only`, `docs/prompts/queued-harden-0.md`) — COMPLETED (`1046fae`, Merged PR #18 `82d322f`, CI [`45380739469`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45380739469) `7m41s`, `@verifier` PASS):** Upgraded EOL `vitest@3.2.7` -> `vitest@4.1.12` across all 6 headless packages aligned with deduped `vite@6.4.6` & Node `>=22.12`.
   - **HARDEN-1 — Headless V8 Coverage & Kernel Mutation Testing (`kernel-only`, `docs/prompts/queued-harden-1.md`) — COMPLETED (`f99b0ec`, Merged PR #20 `a4fa5de`, CI [`45404815125`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45404815125) `coverage` `1m36s` + `verify` `4m55s`, Swarm `verifier` PASS):** Installed `@vitest/coverage-v8@4.1.12` + `@stryker-mutator/{core,vitest-runner,typescript-checker}@10.1.1`, enabled V8 coverage across all 6 headless packages (`88.94%` lines / `80.88%` branches / `98.25%` funcs) + parallel CI `coverage` job, configured Phase 1 StrykerJS across 12 pure-TS non-`occt-wasm` kernel modules (`58.50%` score / `64.11%` covered, `thresholds.break: 58`, nightly `.github/workflows/mutation.yml`), registered `Group Q` (`Q-01`–`Q-05`, `112` metrics) in `metric-registry.ts`, recorded real baselines in `docs/benchmarks/{coverage,mutation}/`, and logged real Defect #1 in `topology-naming.ts` per ADR `013` Defect-Discovery Rule. **Exit Gates:** `Q-01`, `Q-02` (headless).
   - **HARDEN-2 — `packages/app` Vitest Unit-Test Tier (`no UI behavior change`, `docs/prompts/queued-harden-2.md`):** Add Vitest `^4` + V8 coverage to `@sjcad/app`, wire into root `npm run test:unit`, and unit-test all 9 Tier-A pure/mockable modules (`state`, `sketch-session`, `sketch-snapping`, `protocol`, `cad-client`, `autosave-store`, `camera-views`, `m3-construct-drafts`, `m3-dressing-drafts`). **Exit Gates:** `Q-02` (app).
   - **HARDEN-4 — Workspace ESLint + `typescript-eslint` Gate in `verify` (`kernel-only`, `docs/prompts/queued-harden-4.md`):** Reordered before `HARDEN-3`/`HANDSON-1a`/`PERF-1` so all new test/solver code is linted immediately; flat config `eslint.config.mjs`, existing violations baselined with zero runtime behavior change. **Exit Gates:** `Q-04`.
   - **HARDEN-3 — Fresh-Seed Property-Based Tests (`kernel-only`, strictly after `INFRA-BENCH-2` + `HARDEN-4`, `docs/prompts/queued-harden-3.md`):** `fast-check@^4.10.2` fresh-seed suites reusing `INFRA-BENCH-2` sketch/boolean generators with invariants `S-07`/`F-04` omit, seed printing on failure, and permanent `regressions.test.ts`. **Exit Gates:** `Q-03`, `P-13`.
   - **HANDSON-1a — Hands-On Real-Input Harness + `M1`/`M2` Visual Scripts (`UI-touching`, `docs/prompts/queued-handson-1a.md`):** Headed-Chromium real pointer/keyboard runner (0 `window.__` hooks), blank-draw negative-control proof (`--prove-failure`), scripts `01-workbench-m1` & `02-sketcher-m2`, primary-model full-size golden approval (`docs/handson/`), and ADR `009`/`013` Layer 2 wiring. **Exit Gates:** `Q-05` (`01`–`02`), `E-05`.
   - **HANDSON-1b — `M3.1c-1`/`INFRA-PERSIST-1`/`M3.1c-2` Visual Scripts & Full Regression (`UI-touching`, `docs/prompts/queued-handson-1b.md`):** Scripts `03-dressing-m3-1c1`, `04-persistence-timeline`, `05-construct-patterns-loft-sweep-m3-1c2`, blank-draw proofs, primary-model golden approval, and full `01`–`05` regression rerun proving 100% PASS. **Exit Gates:** `Q-05` (`01`–`05`), `E-05`.
   - **PERF-1a — `S-05` Sparse/WASM Sketch Linear Solver (`kernel-only`, after `HARDEN-3`, `docs/prompts/queued-perf-1a.md`):** Replace dense Jacobi SVD drag solve path in `packages/kernel/src/sketch/solver/` with sparse/WASM linear solve passing `S-05` (`<= 4 ms` @ 150 vars, `<= 16 ms` @ 400 vars) with zero tolerance weakening. **Exit Gates:** `S-05`, `S-01`, `S-04`, `S-07`, `Q-03`.
   - **PERF-1b — `P-03` Rebuild & `P-07` 500-Face Boolean Remediation (`kernel-only`, after `HARDEN-4`, parallelizable with `PERF-1a`, `docs/prompts/queued-perf-1b.md`):** Profile and optimize single-feature rebuild (`P-03 <= 50 ms` p95) and 500-face boolean fuse (`P-07 <= 500 ms` median) with zero tolerance weakening and `P-13` leak checks (or stop with honest empirical profile if `occt-wasm` single-threaded ceiling requires owner ADR disposition). **Exit Gates:** `P-03`, `P-07`, `P-13`.
3. **M3.2 — Tier-1 Production SVG & DXF Exporters + DXF Sketch Import *(ON HOLD until ADR `013` slices `HARDEN-0`..`PERF-1b` merge)* (`packages/interchange`, ADR `008`, ADR `010` §6, ADR `012`, `G-06`, `OR-02`, `OR-07`, `OR-10`, `OR-11`):**
   - `Polygon2DKernel` (`clipper2-ts` `BSL-1.0` with centroid-shifted `1e6` scaling + 15-min install spike), 1:1 true-scale SVG and R12/R2000 DXF exporters with named operation layers (`cut`, `score`, `engrave`, `stitch`, `pen`, `knife`, `construction`), `(machine, material, thickness, power/speed)` kerf library (`OR-07`, defaulting to `0.14 mm` CO2 laser leather until `MEASUREMENT-KIT.md` Test 1), clicker-die zero-kerf closed-contour DXF profile (`OR-02`) with cutting-rule total length report (`OR-11`), bed-exceeding split-and-register tiled SVG/DXF export (`OR-10`, `> 1016 mm` default bed), closed-contour winding verification, LightBurn/RDWorks/plotter validation tests, and DXF-to-sketch importer (`G-06`).
   - **Exit Gates:** `K-08` (SVG/DXF), `X-06`, `X-07`, `X-08`, `X-11` (DXF).
4. **M3.3 — Enhanced XCAF STEP AP214/AP242 Export, CAx-IF Properties, STL/3MF & Editable STEP Import *(ON HOLD until ADR `013` slices merge)* (`packages/interchange`, ADR `008`, `G-05`, Owner Q8, `OR-03`, `OR-04`):**
   - Named solids, multi-body assemblies, unit metadata, companion manufacturing setup sheet JSON/Markdown (`X-04`) extended with manual knee-mill DRO hole-coordinate table from a chosen datum, depths, and tool list (`OR-04`), TypeScript STEP AP242 CAx-IF geometric validation property post-processor (`X-02`), watertight STL & 3MF export (`X-10`) with per-alloy casting shrink-scale presets (`OR-03`, `REFERENCE-SPECS.md` §6 defaults until `MEASUREMENT-KIT.md` Test 2), editable STEP body import (`X-11`), and round-trip idempotence tests.
   - **Exit Gates:** `X-01`, `X-02`, `X-04` (setup sheet), `X-09`, `X-10`, `X-11` (STEP).
5. **M3.4 — Competitive Core CAD Parity Suite *(ON HOLD until ADR `013` slices merge; Owner Q2 & Q8, before `M4`)*:**
   - **M3.4a — Advanced Sketch Entities, Modify Tools & Constraints (`G-01`):** Ellipse, slot, polygon, sketch offset, trim, extend, mirror, sketch pattern, sketch fillet, project/convert model edges, sketch text (for laser/engraving), plus `symmetric` and `collinear` constraints.
     - **Exit Gates:** `S-02` (`symmetric`, `collinear`), `S-03` (all non-spline tools/entities).
   - **M3.4b — User Parameters, Equations & Timeline Feature Reorder (`G-02`, `G-12` part 2, `OR-05`):** Global variables, expression evaluator with cyclic-reference diagnostics driving sketch/feature dimensions and parameter-driven product-family sizing (`OR-05` foundation for `LG-1`), and dependency-safe timeline feature reorder.
     - **Exit Gates:** `F-09`.
   - **M3.4c — Hole/Thread Wizard, Draft, Rib, Advanced Extents & Guide Curves (`G-03`, `OR-03` draft, `OR-04` holes):** Hole wizard (simple/counterbore/countersink + cosmetic/modeled threads), draft (cast-pattern draft for `OR-03`), rib, extrude `up-to-face`/`up-to-next`/`offset-from-face`/`taper`/`thin`, split/scale/move-copy body, and loft/sweep guide curves (`SweepMode.Auxiliary`) & twist. Unblocks first golden projects **`MG-3`** (knee-mill fixture plate), **`MG-4`** (cast belt buckle pattern), and **`HG-1`** (watch case cast pattern).
     - **Exit Gates:** `F-01`, `F-10`.

---

## Milestone 4 — Leathercraft & Rhino-Style Surfacing Workbench *(Vertical Priority #1 — Flagship)*
1. **M4.1 — NURBS & Freeform Surfacing Core (`OR-03` draft analysis):** Sketch splines (fit-point & control-point) + `G2` curvature constraint, ruled/lofted/swept/boundary/fill/network surfaces, surface offset, trim/untrim/extend/knit/thicken, and all 5 surface analysis tools (zebra, curvature map, comb, draft — serving `OR-03`/`MG-4`/`HG-1`, deviation). Review `S-06` (`planegcs` sparse adapter).
   - **Exit Gates:** `S-02` (`G2`), `S-03` (splines), `U-01`, `U-02`.
2. **M4.2 — 3D-to-2D Unrolling & Flattening Engine (`OR-13`):** Exact developable unrolling (`UnrollSrf`), double-curved surface flattening (`Squish` class) with 5 material presets (ADR `006`) calibrated to owner hide library stretch & wet-molding limits (`OR-13` + `MEASUREMENT-KIT.md` Tests 3–4), distortion/strain heatmaps, edge-length error verification (`<= 0.05 mm`), and `SquishBack` curve round-trip. Unblocks **`LG-4`** (molded holster/sheath flattening).
   - **Exit Gates:** `U-03`, `U-04`, `U-05`, `U-06`.
3. **M4.3 — Parametric Leathercraft Addon Tools (`OR-01`, `OR-05`, `OR-06`, `OR-09`, `OR-10`, `OR-12`, `OR-13`):** Stitch-line generator supporting both hand pricking-iron pitches (`2.7–5.0 mm`, French/diamond/round, corner anchoring) and machine-sewing SPI (`OR-01`, Cobra Class 4 `3–22 spi` & owner stepped/baseline presets), laminated multi-layer construction with optional thin stainless/spring-steel core & per-layer offsets (`OR-06`), configurable belt feature library (`OR-09` — dual dress/heavy-gun presets, 3 hole shapes, 3+custom tip profiles, 3+custom keeper layouts), belt split-and-register preset (`OR-10`), multi-style parameterized wallet & watch-strap templates (`OR-12`), hide material/tannage library with `±0.2 mm` split / `±0.4 mm` unsplit clearance bands (`OR-13`), parametric seam allowances, gusset builder, skiving zone markers, hardware hole libraries, and seeded 2D hide/sheet pattern nesting with defect zones & backbone grain lock. Unblocks **`LG-1`** (belt family), **`LG-2`** (bifold/card wallet), **`LG-3`** (gusseted bag/dopp kit), **`LG-5`** (watch strap), and completes **`LG-4`** finishing.
   - **Exit Gates:** `L-01`, `L-02`, `L-03`, `L-04`, `L-05`.
4. **M4.4 — Laser & Knife/Pen Plotter Production Handoff (`OR-02`, `OR-11`):** Layer-mapped SVG/DXF/HPGL/PLT (`40 plu/mm`) profiles with drag-knife & tangential-knife swivel kinematics tested against LightBurn and plotter geometry invariants, die-maker-specific clicker-die DXF presets (`OR-02`, once named die-maker spike closes), and press-tonnage validation against owner's `20-ton` and `40-ton` Herman Schwabe clicker presses (`OR-11`).
   - **Exit Gates:** `X-14`, `C-10`.

---

## Milestone 5 — Multi-Body Assemblies, Industrial Machinery & CNC Handoff *(Vertical Priority #2)*
1. **M5.1 — Assembly Document, `THREE.InstancedMesh` Viewport & Instance Graph:** Reusable subassemblies, part instances with rigid transforms (`located()`), `THREE.InstancedMesh` rendering for 500-part assemblies, BOM extraction, parallel-axis mass/CoM/inertia rollups, and XCAF STEP AP242 hierarchy round-trip. Unblocks **`MG-5`** (Voron 2.4 import & 500-part assembly benchmark).
   - **Exit Gates:** `A-03`, `A-04` (`DECLARED-GAP` report), `A-06`, `A-07`, `P-10`, `P-12`, `P-14`.
2. **M5.2 — 3D Mates, Joints & Exact B-Rep Interference Detection (incl. `G-07`):** Core 11 mates (`coincident`, `concentric`, `distance`, `angle`, `parallel`, `perpendicular`, `revolute`, `slider`, `cylindrical`, `gear_ratio`, `cam_follower`) + `G-07` (`tangent`, `rigid`/`lock`, `planar`, `ball`, `pin-slot`, `limits`, `rack-pinion`, `screw`) via `SE(3)` Lie-algebra solver (`<= 1e-6 mm` / `1e-6 rad`) and exact arena-scoped B-Rep clearance/interference checker. Unblocks **`MG-2`** core two-stage gear reducer assembly (ISO 286 `H7/g6` fit check completes in `M6.2`).
   - **Exit Gates:** `A-01`, `A-02`, `A-05`, `P-15`.
3. **M5.3 — Industrial Machinery Toolkits, Sheet Metal & Tier-1 CNC Handoff (`OR-04`):** Fastener/bearing/profile libraries, sheet-metal flanges/hems/bend-allowance/K-factor flat patterns, exact orthographic HLR 2D projections (DXF/SVG), and AP242 STEP + WCS/datum/stock/manual-mill DRO setup package (`OR-04`) export for shop & external multi-axis CAM. Unblocks **`MG-1`** (sheet-metal hopper) and completes **`MG-3`** full printable setup package.
   - **Exit Gates:** `U-07`, `D-01` (`D-02` `DECLARED-GAP`).

---

## Milestone 6 — Horology & Mechanical Watch Movement Workbench *(Vertical Priority #3 — Case & Single Gear Pair First)*
1. **M6.1 — Parametric Horological Gear & Escapement Kernels:** Epicycloidal/ogival watch wheels & pinions (target standard gated by Pre-`M6.1` FH Spike below — currently `NIHS-20-02` per `NORTH-STAR.md` §1, pending owner's FH reply on `NIHS 20-02` vs `NIHSG 20-30` / `SNG 282030` or AFNOR `NF S80-525`/`526`), ISO 53 / DIN 867 involute gear trains (`m = 0.05–10 mm`), center-distance/depthing calculators, barrel/arbor/bridge/mainplate generators, mixed-scale document support, and `< 0.020 mm` VDA 4955 export warning report. Unblocks **`HG-2`** (single wheel-and-pinion pair with arbors & jewel seats).
   - **Pre-`M6.1` Standards Gate (`Unverified — needs spike`):** On `2026-11-23`, `fhs.swiss/file/34/normes_disponibles.pdf` returned HTTP 404 while FH's catalog lists **`NIHSG 20-30`** (*Engrenages – Dimensions des dentures à profils ogivaux*, 2022, 5 pp., CHF 42 ex-VAT; SNV `SNG 282030`) and AFNOR lists current **`NF S80-525 / S80-526 / S80-541`**. Once the owner receives FH's reply to the draft email in `OWNER-INPUTS.md` §4: if `NIHS 20-02` (`SN 282 002`) is confirmed withdrawn/superseded, `@planner` MUST (a) re-point the `M6.1` R3 gear-table spike (`docs/research/R3-horology-and-assemblies.md` & ADR `007`) to **`NIHSG 20-30` / `SNG 282030`** (or AFNOR `NF S80-525`/`526`), and (b) request an **owner-approved ADR amendment** before altering `NORTH-STAR.md` §1.
   - **Exit Gates:** `K-07`, `H-01`, `H-02`, `H-03`, `H-06`.
2. **M6.2 — Jewel Bearings, Tolerances & Stack-Up Engine:** Press-fit/endshake/sideshake tolerance annotations (`0.01 mm` friction-jewel default until per-diameter table / `NIHS 04-04` spike closes), worst-case/RSS/`Cp`/`Cpk` tolerance-stack analyzer, normative ISO 286 limits/fits (`H7`, `g6`, `f7`, `p6`), and micro-fastener/steady-pin patterns. Completes **`MG-2`** (`H7/g6` fit gate `H-05`) and **`HG-2`** jewel-seat tolerance verification.
   - **Exit Gates:** `H-04`, `H-05`.
3. **M6.3 — Movement Kinematics & Gear-Train Verification:** Driven gear-train kinematic simulation, perpetual calendar cam/lever lift verification, and micron-level collision/clearance sweeps across full motion cycles. Unblocks **`HG-3`** (full hand-wound movement in the ETA 6497-1 `36.60 × 4.50 mm` class; public STEP verification via openmovement OM10 `CC BY-SA 3.0` out-of-git & Marco Lang local test).
   - **Exit Gates:** `A-08`.

---

## Milestone 7 — Tier-2 Native In-Browser Multi-Axis CAM & Post-Processors
1. **M7.1 — Tool Library, Stock, WCS & 2.5D/3-Axis Toolpaths (incl. `G-10`):** Contour, pocket, adaptive clearing (engagement-bounded), drilling/tapping/boring/thread-milling, parallel/waterline/scallop/pencil/rest finishing, laser/knife offset paths, and Z-Map stock gouge simulation in Web Workers.
   - **Exit Gates:** `C-01` (2.5D/3-axis), `C-02`, `C-03`, `C-05`, `C-06`, `C-09`, `C-10`.
2. **M7.2 — 4-Axis Indexed & 5-Axis Simultaneous CAM Core:** Rotary `3+1` / `3+2` indexing, swarf & multi-axis simultaneous surfacing, tool-axis tilt/avoidance, Tri-Dexel + BVH holder/fixture collision simulation, and virtual cut validation of NAS 979 cone frustum & ISO 10791-7 Annex A S-piece.
   - **Exit Gates:** `C-01` (4/5-axis), `C-04`, `C-08`.
3. **M7.3 — Modular Post-Processor Engine & Machine Verification (`OR-08`):** Deterministic G-code & machine-code generation across 8 controller dialects with golden files and forward-kinematic back-plot verification, **sequenced per `OR-08`**: implement and shop-verify the **owner's actual purchased CNC controller first** (targeting Haas NGC / PathPilot LinuxCNC class defaults until purchase finalized), then ship the remaining dialects (GRBL, LinuxCNC, Mach3/4, Haas NGC, Fanuc, Siemens Sinumerik, Heidenhain TNC, HPGL/PLT).
   - **Exit Gates:** `C-07`.

---

## Roadmap Gap Mapping (`G-01`–`G-12`, Locked per ADR `011` & Owner Q2–Q8)

| Gap | Capability | Disposition & Target Slot | Metric IDs |
| :--- | :--- | :--- | :--- |
| `G-01` | Sketch ellipse, slot, polygon, spline, offset, trim, mirror, project, text, symmetric/collinear/G2 | `MUST-MATCH` -> **`M3.4a`** (splines & G2 in **`M4.1`**) | `S-02`, `S-03` |
| `G-02` | User parameters, global variables & equations | `MUST-MATCH` -> **`M3.4b`** | `F-09` |
| `G-03` | Hole/thread, draft, rib, advanced extrude extents, split/scale/move-copy, guide curves & twist | `MUST-MATCH` -> **`M3.4c`** | `F-01`, `F-10` |
| `G-04` | Document save/open, autosave, crash recovery, `schemaVersion` & migration | `MUST-MATCH` -> **`INFRA-PERSIST-1`** (immediately after `INFRA-BENCH-1b`) | `E-03`, `E-04` |
| `G-05` | STL / 3MF export & editable STEP body import | `MUST-MATCH` -> **`M3.3`** (`importStep` port wrapped early in `INFRA-BENCH-1a`) | `X-10`, `X-11` |
| `G-06` | DXF import into 2D sketch | `MUST-MATCH` -> **`M3.2`** | `X-11` |
| `G-07` | Extra assembly mates (tangent, rigid, planar, ball, slot, limits, rack-pinion, screw) | `MUST-MATCH` -> **`M5.2`** | `A-01` |
| `G-08` | Full dimensioned 2D drawings (sections, details, title blocks, BOM tables) | **`DECLARED-GAP`** (Owner Q3; `M5.3` ships HLR DXF/SVG `D-01`) | `D-02` |
| `G-09` | Turning / Swiss-type CAM for watch arbors, pinions & screws | **`DECLARED-GAP`** (Owner Q4; Tier-1 STEP AP242 + setup sheet handoff) | `H-07` |
| `G-10` | Rest machining, pencil finishing & thread milling | `MUST-MATCH` -> **`M7.1`** | `C-01` |
| `G-11` | Exploded views, configurations/design tables, 3D sketch, direct face edit | **`DECLARED-GAP`** (Owner Q6; reviewed at every milestone close) | — |
| `G-12` | Timeline feature suppress, interactive rollback bar & feature reorder (audit discovery) | `MUST-MATCH` -> **`INFRA-PERSIST-1`** (suppress + rollback) & **`M3.4b`** (reorder) | `F-01` |

---

## Owner Requirements Mapping (`OR-01`–`OR-13`, `OWNER-INPUTS.md` §7)

| ID | Requirement Summary | Target Slot(s) | ADR / Spec Impact & Open Inputs | Golden Projects / Metrics |
| :--- | :--- | :--- | :--- | :--- |
| `OR-01` | Machine-sewing stitch lines by SPI (`Cobra Class 4` `3–22 spi`, owner stepped/baseline presets) alongside hand pricking-iron pitches | **`M4.3`** | Extends ADR `006` stitch-line generator | `LG-1`, `LG-2`, `LG-5`; `L-01`, `L-02` |
| `OR-02` | Clicker-die DXF: closed contours, `0.00 mm` kerf, `1:1` `R12/AC1015` + die-maker layer rules | **`M3.2`** (core profile) + **`M4.4`** (die-maker presets) | Extends ADR `008`; named die-maker rules `Unverified — needs spike` | `LG-1`, `LG-2`; `X-06`, `X-07` |
| `OR-03` | Per-alloy shrink-scaled STL/3MF export + draft feature & draft-angle analysis for cast resin patterns | **`M3.3`** (shrink STL/3MF) + **`M3.4c`** (draft) + **`M4.1`** (draft analysis) | `REFERENCE-SPECS.md` §6 defaults until `MEASUREMENT-KIT.md` Test 2 | `MG-4`, `HG-1`; `X-10`, `U-02` |
| `OR-04` | Manual knee-mill DRO operation sheet (Bridgeport Series I class): datum-referenced hole-coordinate table, depths, tool list (no G-code) | **`M3.3`** (setup sheet schema) + **`M5.3`** (machining setup package) | Extends ADR `008` companion setup sheet (`X-04`) | `MG-3`; `X-04`, `F-01` |
| `OR-05` | Parameter-driven product families (single parametric model driving full belt/product size & width runs) | **`M3.4b`** (global parameters/equations) -> **`M4.3`** (belt/SLG family presets) | Uses `G-02`; full design tables stay `G-11` `DECLARED-GAP` | `LG-1`, `LG-2`, `LG-5`; `F-09` |
| `OR-06` | Laminated construction: two leather layers + optional thin stainless/spring-steel core with per-layer offsets | **`M4.3`** | Extends ADR `006` leather panel/belt builders | `LG-1`; `L-01`, `L-05` |
| `OR-07` | Kerf library keyed by `(machine, material, thickness, power/speed)` replacing single per-export scalar | **`M3.2`** | Extends ADR `008`; `0.14 mm` CO2 default until `MEASUREMENT-KIT.md` Test 1 | `LG-1`, `LG-2`; `X-08` |
| `OR-08` | Prioritize owner's actual purchased CNC controller as first `M7.3` post-processor, then remaining 7 dialects | **`M7.3`** (ordering rule) | Haas NGC / PathPilot LinuxCNC class defaults until CNC purchase finalized | CNC handoffs; `C-07` |
| `OR-09` | Configurable belt feature library: dual dress/heavy-gun presets, 3 hole shapes, 3+custom tip profiles, 3+custom keeper layouts | **`M4.3`** | Extends ADR `006` / `M4.3` spec; per-buckle SKU fold table optional `TODO-OWNER` | `LG-1`; `L-01`, `L-03` |
| `OR-10` | Split-and-register / pass-through tiled SVG & DXF export for straps exceeding laser bed length (`> 1016 mm` default, sizes `34–60` up to `1714.5 mm`) | **`M3.2`** (tiled exporter) + **`M4.3`** (belt split-and-register preset) | Extends ADR `008` 2D exporters | `LG-1`; `X-06`, `X-07`, `L-03` |
| `OR-11` | Clicker-die DXF cutting-rule total length report (`mm`/`in`) + press-tonnage check vs `20-ton` & `40-ton` Herman Schwabe presses | **`M3.2`** (rule-length report) + **`M4.4`** (press-tonnage validation) | Extends ADR `008`; rule-tonnage factor `TODO-OWNER` (die maker) | `LG-1`, `LG-2`; `X-06`, `X-07` |
| `OR-12` | Multi-style parameterized wallet (turned-edge bifold, minimalist raw-edge slim, custom) & watch-strap (dress `115/75 mm` & heavy/tool `4–5 mm`) templates | **`M4.3`** | Grounded in `OWNER-INPUTS.md` §3.1a & `REFERENCE-SPECS.md` §3.1–§3.3 | `LG-2`, `LG-5`; `L-01`, `L-02`, `L-05` |
| `OR-13` | Hide material & tannage library (Horween, Wickett & Craig, Tasman, WYNY; veg-tan & veg-retan; `±0.2 mm` split / `±0.4 mm` unsplit bands) | **`M4.2`** (`Squish` presets) + **`M4.3`** (seam/gusset clearances) | Extends ADR `006`; stretch & wet-molding limits via `MEASUREMENT-KIT.md` Tests 3–4 | `LG-1`–`LG-5`; `U-04`, `U-05`, `L-04`, `L-05` |

---

## Confirmed Golden Projects Acceptance Matrix (`OWNER`, Confirmed `2026-11-23`)

> Ordered by owner vertical priority (`OWNER-INPUTS.md` §1 & §5). A vertical is not "world-class" until its golden projects pass from blank document to fabricated, measured shop parts.

| Priority / Vertical | ID | Golden Project | First Unblocked At | Full Acceptance At | Key Prerequisites (`G-*` / `OR-*`) | R6 Metrics |
| :--- | :---: | :--- | :---: | :---: | :--- | :--- |
| **1. Leather** *(Flagship)* | `LG-1` | Belt family (1 parametric model -> all owner widths & US `26–60 in` / EU `70–130 cm` sizes) | **`M4.3`** | **`M4.4`** *(die tonnage)* | `M3.2`, `G-01`, `G-02`, `OR-01`, `OR-02`, `OR-05`, `OR-06`, `OR-07`, `OR-09`, `OR-10`, `OR-11`, `OR-13` | `L-01`, `L-03`, `X-06`, `X-07`, `X-08` |
| **1. Leather** | `LG-2` | Bifold or card wallet (4–6 panels, ID-1 card & US banknote) | **`M4.3`** | **`M4.3`** | `M3.2`, `G-01`, `OR-01`, `OR-02`, `OR-07`, `OR-12`, `OR-13` | `L-01`, `L-02`, `L-05` |
| **1. Leather** | `LG-3` | Gusseted bag or dopp kit (3D-to-2D unroll, gusset, hardware) | **`M4.3`** | **`M4.3`** | `M4.1`, `M4.2`, `M4.3`, `OR-13` | `U-03`, `L-05` |
| **1. Leather** | `LG-4` | Molded holster or sheath over a blank (double-curved flatten w/ stretch bias) | **`M4.2`** | **`M4.3`** *(stitch/cut)* | `M4.1`, `M4.2`, `OR-13` (`MEASUREMENT-KIT.md` Test 4) | `U-04`, `U-05`, `U-06` |
| **1. Leather** | `LG-5` | Watch strap (`20 / 22 mm` lug, small radii, skive zones; pairs with `HG-1`) | **`M4.3`** | **`M4.3`** | `M4.3`, `OR-01`, `OR-12`, `OR-13` | `L-01`, `L-02` |
| **2. Machinery** | `MG-1` | Sheet-metal hopper (4 trapezoid walls, flanges, bolt pattern) | **`M5.3`** | **`M5.3`** | `M3.2`, `M5.3` | `U-07`, `X-06` |
| **2. Machinery** | `MG-2` | Two-stage gear reducer (shafts, keys, bearings, fasteners, `H7/g6`) | **`M5.2`** *(assembly)* | **`M6.2`** *(ISO 286 `H-05`)* | `M3.3` (`G-05`), `M5.1`, `M5.2` (`G-07`), `M6.2` | `A-01`, `A-05`, `A-07`, `H-05` |
| **2. Machinery** | `MG-3` | Fixture plate for manual knee mill (Bridgeport Series I w/ DRO) | **`M3.4c`** | **`M5.3`** *(setup pkg)* | `M3.3` (`OR-04`), `M3.4c` (`G-03`), `M5.3` | `F-01`, `X-04` |
| **2. Machinery** | `MG-4` | Cast hardware: belt buckle from model to resin cast pattern | **`M3.4c`** | **`M4.1`** *(draft map)* | `M3.3` (`G-05`, `OR-03`), `M3.4c` (`G-03`), `M4.1` | `X-10`, `U-02` |
| **2. Machinery** | `MG-5` | Large-assembly import benchmark: Voron 2.4 printer (`GPLv3`, out-of-git) | **`M5.1`** | **`M5.1`** | `M5.1` (`THREE.InstancedMesh` 500-part target) | `A-03`, `P-10`, `P-12`, `X-05` |
| **3. Horology** *(Case & Pair First)* | `HG-1` | Watch case (middle, bezel, caseback, lugs -> cast pattern; pairs with `LG-5`) | **`M3.4c`** | **`M4.1`** *(draft map)* | `M3.3` (`G-05`, `OR-03`), `M3.4c` (`G-03`), `M4.1` | `K-01`, `X-10` |
| **3. Horology** | `HG-2` | Single wheel-and-pinion pair with arbors and jewel seats | **`M6.1`** | **`M6.2`** *(jewel fits)* | `M6.1` (Pre-`M6.1` FH Standards Gate), `M6.2` | `H-01`, `H-03`, `H-06` |
| **3. Horology** *(Later)* | `HG-3` | Full hand-wound movement (ETA 6497-1 `36.60 × 4.50 mm` class; OM10 `CC BY-SA 3.0` / Marco Lang import checks) | **`M6.3`** | **`M6.3`** | `M6.1`, `M6.2`, `M6.3` | `A-08`, `H-04` |
