# ADR 011: Competitive Benchmark Registry, Parity Tiers & Milestone Metric Gates

- **Status:** Accepted
- **Date:** 2026-11-23
- **Milestone:** Cross-Cutting Verification & Competitive Parity Infrastructure (`INFRA-BENCH-1a`, `INFRA-BENCH-1b`, `INFRA-BENCH-2`, `INFRA-BENCH-3`, plus milestone exit gates for `M3.2`–`M7.3` & `INFRA-PERSIST-1`)
- **Depends On:**
  - [ADR 004: Autonomous Build Workflow, Precision Profiles & Multi-Domain Architecture](./004-autonomous-workflow-and-domain-architecture.md)
  - [ADR 005: 2D Parametric Constraint Solver, Unified Precision Profiles & Sketch-to-BRep Architecture](./005-sketch-solver.md)
  - [ADR 007: Horology Micron Precision, Gear Math & Industrial Assembly Architecture](./007-horology-and-assemblies.md)
  - [ADR 008: Two-Tier Manufacturing Interchange (SVG/DXF/HPGL/XCAF STEP) & Headless Multi-Axis CAM](./008-manufacturing-and-cam.md)
  - [ADR 009: 3-Layer Verification, Live Visual Browser QA & GitHub Actions CI Contract](./009-live-browser-and-ci-verification.md)
  - [ADR 010: Interactive 2D Sketcher Viewport/Worker Architecture, M3.1 Persistent Topology & `Polygon2DKernel` Selection](./010-sketcher-ui-and-m3-topology.md)
- **Grounded In:** [R6-competitive-benchmarks-and-parity-targets.md](../research/R6-competitive-benchmarks-and-parity-targets.md), [R6-AUDIT.md](../benchmarks/R6-AUDIT.md) (audited against merged `main` `94209cb`), and settled owner decisions `Q1`–`Q8` (2026-11-23).

---

## Context

SJ Cad aims to match or surpass **SolidWorks** and **Fusion 360** plus their strongest vertical add-ons/rivals (**Rhino / ExactFlat**, **Mastercam / hyperMILL / SolidCAM / CAMWorks**, **GearTrax / KISSsoft-class**, and **Simulation / Motion**) across Leathercraft, Horology, and Industrial Machinery. Because no public benchmark publishes direct SolidWorks-vs-Fusion geometric accuracy or speed scores and SJ Cad runs without commercial CAD seats, competitive parity must be proven through an objective, versioned metric registry grounded in published kernel constants (`[A]`), closed-form analytical math, public conformance corpora (NIST MBE PMI, CAx-IF, VDA 4955 / ISO 10303-59, Fusion 360 Gallery, ABC, ESICUP, ISO 10791-7 / NAS 979), and reproducible hardware-fingerprinted timing budgets.

This ADR locks the **107-metric registry** (corrected against actual code on `main` `94209cb`), tier definitions, gate/host/ratchet rules, corpus license hygiene, and milestone ownership so every slice from `INFRA-BENCH-1a` onward publishes hard, non-fabricated competitive numbers. `docs/architecture/NORTH-STAR.md` remains **byte-identical**.

---

## Decisions

### 1. Parity Tiers & Published Scorecard Metrics
Every metric in the registry carries exactly one primary tier (`MetricTier` enum in `packages/kernel/src/bench/metric-registry.ts`). *(Amended per ADR `013` Group `Q`, ADR `020` `S-06` promotion, Wave 17 `ADR 029` `D-02` promotion, and **Wave 18 `ADR 030` `H-07` promotion**: **112 Metrics** = **`82 MUST-MATCH` | `25 BEAT` | `5 DECLARED-GAP`**)*:
- **`MUST-MATCH` (`MUST_MATCH` — 82 metrics; originally 75):** SJ Cad must equal the competitor baseline to claim parity. A failed `MUST-MATCH` metric blocks its owning milestone.
- **`BEAT` (`BEAT` — 25 metrics; originally 24):** SJ Cad exceeds the competitor baseline (e.g., local-first zero-account execution, byte-deterministic outputs, native NIHS 20-02 horology, native leathercraft/LightBurn/HPGL workflows, minimal-conflict diagnostics, zero silent wrong-face rebinds). Counted in the **Lead Score**; failures are reported explicitly without silently hiding regressions.
- **`DECLARED-GAP` (`DECLARED_GAP` — 5 primary metrics; originally 8 + 5 scoped sub-facets + `G-11` [now `4/4` closed]):** SJ Cad explicitly will not match for a documented engineering, licensing, or product-scope reason (`gapReason` mandatory). Listed publicly in every scorecard and reviewed at every milestone close.

Every generated scorecard (`docs/benchmarks/SCORECARD.md`) reports two headline scores plus full gap & unmeasured accounting:
- **Parity Score:** `MUST-MATCH passed / 82` (never counting `notYetMeasured` as passed).
- **Lead Score:** `BEAT passed / 25` (never counting `notYetMeasured` as passed).
- **Declared Gaps:** explicit list of all `DECLARED-GAP` IDs and scoped sub-facets.
- **Not Yet Measured:** explicit list of all registered metrics without a real recorded run.

### 2. Gate Types, Timing Methodology & CI Regression Rule
*(Amended per ADR `013`, ADR `020`, Wave 17 `ADR 029`, and Wave 18 `ADR 030`: **`76 verify` | `26 bench` | `10 report_only`** = **112 metrics**)*:
- **`verify` (`V` — 76 metrics; originally 71):** Deterministic accuracy, validity, conformance, handle-leak (`P-13`), bundle-size (`P-18`), dimensioned 2D technical drawings (`D-02`), 2-axis turning & Swiss-type lathe CAM (`H-07`), and E2E zero-error (`E-05`) gates that execute inside `npm run verify`. Every Vitest `verify` metric test name starts with its metric ID (e.g. `K-03 chained known-answer volume`, `D-02 dimensioned 2D drawing sheet`, `H-07 turning Swiss arbor`) so `SCORECARD.md` is generated strictly from real test output.
- **`bench` (`B` — 26 metrics; originally 24):** Timed throughput, latency, FPS, memory, large-corpus replay, `Q-01` mutation (`91`-shard `104`-module `100%` live 2-vCPU CI closure in Wave 18), and `Q-05` Layer 2 hands-on benchmarks executing inside `npm run bench` so wall-clock jitter never makes `npm run verify` flaky. Timed metrics execute **1 warm-up run + `>= 5` measured runs**, reporting the **median** and storing all samples.
- **`report_only` (`R` — 10 metrics; originally 12):** Capability coverage matrices, cross-OS parity reports, and declared-gap audits recorded in reports without blocking automated gates.
- **CI Regression Gate:** On host class `ci` (GitHub Actions Ubuntu runner, no GPU), any `bench` metric whose 5-run median is **`> 25%` slower** than the stored `ci` baseline fails the regression check. FPS metrics (`A-03`, `P-09`, `P-10`) run in headed Chromium on `desktop` only; `ci` records `N/A (no GPU)`.
- **Leak Invariant:** Every benchmark suite ends with `getActiveShapeCount() === 0` verifying **both** the JS handle map (`#handles.size === 0`) **and** native WASM arena count (`occt.shapeCount === 0`, `P-13` audit hardening).

### 3. Ratchet Rule & Horology Precision Gate (`Q1`)
- **Strict Ratchet Rule:** Existing test tolerances and `PrecisionProfile` constants are never loosened. A registry target may only move **tighter**. Whenever a first measurement beats its provisional target, the target tightens to the measured value rounded to one significant figure.
- **Audit Ratchets Locked Immediately:**
  - `K-02` elementary solid volume tightened to `<= 1e-10` planar / `<= 1e-9` curved at `>= 50 mm` (preserving `box-kernel.test.ts` `|V - exp| < 1e-6` relative `4.2e-11`–`2.4e-10`), and `<= 1e-8` planar / `<= 1e-7` curved across the full `0.05–5,000 mm` & cone/torus sweep.
  - `S-01` `machining` residual tightened to `<= 1e-6 mm` (matching `sketch-solver.test.ts:266`), while `PRECISION_PROFILES.machining.solverToleranceMm` remains `1e-5 mm`.
  - **`P-01` Desktop Ratchet (`2026-11-26`, post-`INFRA-BENCH-3`):** First recorded desktop measurement (`76c757a`, Ubuntu 24.04.5 LTS / RTX 3060 / Chromium 159) achieved **`162.8 ms` med (`p95 = 167.92 ms`)** against the provisional `<= 2,500 ms` target (`15.3×` faster). Under §3, tighten the desktop target conservatively to **`<= 1,000 ms`** (`2.5×` tighter than `2,500 ms` while preserving honest headroom for upcoming `M3.4a-UI` / `M4`–`M7` workbench bundles; apply code threshold update in `metric-registry.ts` and `packages/app/perf/run-browser-perf.ts` during `chore/wave-2-close`; `docs/architecture/NORTH-STAR.md` remains byte-identical).
- **Owner Decision `Q1` (Horology Gate):** Horology known-answer and tolerance-growth tests (`K-01`, `K-03`, `K-04`) gate at **`<= 1e-5 mm`** (matching Parasolid's `1e-8 m` linear resolution `[A]`), implemented purely as test gates while leaving `NORTH-STAR.md` (`1e-4 mm` charter promise) **byte-identical**.

### 4. Host Classes & Mandatory `HostFingerprint`
- **`any`:** Deterministic accuracy/validity/determinism/size checks whose pass/fail result is host-independent.
- **`desktop`:** Owner's Omarchy desktop workstation (GPU-accelerated Chromium + native CPU) — authoritative source for headline performance and FPS numbers (`500 parts >= 30 FPS` `MUST-MATCH`).
- **`ci`:** GitHub Actions Ubuntu runner (headless CPU, no GPU) — regression-only gate (`> 25%` median slowdown).
- Every benchmark report (`docs/benchmarks/results/<YYYY-MM-DD>-<commit>-<hostClass>.json`, `schemaVersion: '1.0.0'`) must embed a populated `HostFingerprint` (`hostClass`, `os`, `cpuModel`, `logicalCores`, `memoryGb`, `gpuRenderer`, `browser`, `nodeVersion`).

### 5. Evidence Policy & Zero-Fabrication Contract
- Evidence tags from R6 are retained permanently:
  - **`[A]`:** Verified against a vendor or standards document (cited in `R6` §7.2) — may be quoted as verified fact.
  - **`[B]`:** Reviewer knowledge not re-verified — **must** retain `[B] Unverified — needs spike` until empirically or vendor-verified.
  - **`[C]`:** No public competitor figure exists; target is SJ Cad-set — **must** retain `[C] Unverified — needs spike` (provisional SJ Cad budget; ratchet on first run).
- **No Hand-Written Results:** Every number in `docs/benchmarks/SCORECARD.md` must come from a recorded automated run. Unmeasured metrics must appear explicitly as `not yet measured`.

### 6. Third-Party Corpus & License Hygiene Policy
- External datasets (Fusion 360 Gallery 1,725-design test split, ABC 1,000-model pinned subset, ESICUP irregular nesting instances, NIST MBE PMI CTC/FTC/STC) are **never committed to Git** (except optional US-government public-domain NIST fixtures only after explicit terms verification).
- Every corpus downloader (`INFRA-BENCH-2`+) fetches by pinned file IDs/hashes into an ignored local cache after an automated/documented license check.

### 7. Audit-Driven Technical Decisions Locked (`Q2`–`Q8`)
- **`Q2` (`G-01`–`G-03` -> Milestone `M3.4`):** Add Milestone **`M3.4`** before `M4`, split into 3 bounded slices (`M3.4a` sketch tools/constraints; `M3.4b` user parameters/equations + feature reorder; `M3.4c` hole/thread, draft, rib, advanced extrude extents, split/scale/move-copy, loft/sweep guide curves & twist).
- **`Q5` & `Q8` (`G-04` + `G-12` -> `INFRA-PERSIST-1`):** Schedule **`INFRA-PERSIST-1`** immediately after `INFRA-BENCH-1b` and before `M3.1c-2`, delivering document JSON save/open, `schemaVersion` & migration (`E-03`, `E-04`), autosave/crash recovery, plus feature `suppress` and timeline `rollback` bar (`G-12` part 1; feature `reorder` lands in `M3.4b`).
- **`Q7` (`INFRA-BENCH-1a`/`1b` Kernel & Build Contract):**
  - Split `INFRA-BENCH-1` into **`INFRA-BENCH-1a`** (harness core, `BRepKernel` port additions, STEP canonicalization, `toBREP()` tolerance parser, `P-13` WASM `shapeCount` hardening, Group `K`) and **`INFRA-BENCH-1b`** (Groups `S`, `F`, `P`, plus post-`build` `P-18` Brotli `q=11` gate) to stay strictly inside the 40–65% context budget.
  - Expose `createCone`, `createTorus`, `getCenterOfMass`, `getInertia`, `importStep`, `getShapeMaxTolerances`, and native WASM `shapeCount` / heap query methods on `BRepKernel` so `packages/kernel/src/bench/` never imports `occt-wasm` directly (`boundaries.test.ts`).
  - Canonicalize `FILE_NAME` timestamp and `PRODUCT` monotonic counter inside `OcctWasmBRepKernel.exportStep()` in `INFRA-BENCH-1a` so `K-08` STEP determinism passes immediately; SVG/DXF determinism attaches to `M3.2`.
  - Lock `P-18` to a post-`build` check in `npm run verify` using **static Brotli `q=11`** (`<= 0.5 MB` app JS + `<= 5 MB` kernel WASM; verified on `main` at `0.228 MB` JS + `4.592–4.739 MB` WASM).
- **`Q8` (`X-02` & `E-01`):**
  - `X-02` (`M3.3`): Implement a deterministic headless TypeScript STEP AP242 post-processor injecting CAx-IF geometric validation properties (volume, surface area, centroid) since `occt-wasm@5.18.1` omits them.
  - `E-01` (pre-`INFRA-BENCH-3` / `INFRA-BENCH-3`): Add a lightweight PWA Service Worker (`manifest.json` + precache SW) so true offline reload works without an account or network.

---

## 8. Master Corrected Metric Registry (Original: 107 Metrics -> Amended per ADR `013` Group `Q` + ADR `020` `S-06` Promotion + Wave 17 ADR `029` `D-02` Promotion + **Wave 18 ADR `030` `H-07` Promotion**: **112 Metrics** — **`82 MUST-MATCH` | `25 BEAT` | `5 DECLARED-GAP`**; **`76 verify` | `26 bench` | `10 report_only`**)

> **Legend:** `Gate`: `verify` (`V`), `bench` (`B`), `report_only` (`R`). `Host`: `any`, `desktop`, `ci`. Profile targets are `horology / machining / leather`. Every `[B]` and `[C]` competitor reference is tagged `Unverified — needs spike`; only `[A]` values are verified fact.

### Group K — Kernel Precision & Geometric Accuracy (11 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `K-01` | Smallest feature surviving extrude -> cut -> fillet -> STEP round trip | Step `1e-3 / 1e-2 / 5e-2 mm` survives; dim error `<= 1e-5 / 1e-4 / 1e-3 mm` (`Q1`) | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[A]` Parasolid `1e-5 mm` |
| `K-02` | Volume, area, centroid of box, cylinder, cone, sphere, torus at `0.05 / 50 / 5,000 mm` vs closed form | **Ratcheted:** `<= 1e-10` planar / `<= 1e-9` curved (`>= 50 mm` elementary); `<= 1e-8 / 1e-7` full sweep | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[C]` Unverified — needs spike |
| `K-03` | 20-op known-answer part (extrudes, cuts, patterns, fillets) vs closed-form volume & dims | Vol rel `<= 1e-7`; dims `<= 1e-5 / 1e-4 / 1e-3 mm` (`Q1`) | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[C]` Unverified — needs spike |
| `K-04` | Tolerance growth: max vertex/edge/face tolerance (`toBREP()` parser) after 50 chained booleans | `<= 1e-5 / 1e-4 / 1e-3 mm` (`Q1`) | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[A]` Parasolid `1e-5 mm` |
| `K-05` | Angular closure of 360-instance circular pattern; datum axis direction error | `<= 1e-11 rad` | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[A]` Parasolid `1e-11 rad` |
| `K-06` | Modeling envelope: repeat `K-03` translated `0`, `1 m`, `10 m` from origin (`>10 m` declared gap) | Same pass limits as `K-03` out to `10 m` | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[A]` Parasolid `1 km`; ASM `±100 m` |
| `K-07` | Mixed scale: `m = 0.05 mm` watch gear & `2,000 mm` panel in one doc, both valid, exact interference | Both valid; `K-01` limits hold | `MUST-MATCH` | `verify` | `any` | `M6.1` | `[B]` Unverified — needs spike |
| `K-08` | Export determinism: canonical STEP (`IB1a`) & SVG/DXF (`M3.2`) bytes identical across 3 runs & hosts | `100%` byte-identical | `BEAT` | `verify` | `any` | `INFRA-BENCH-1a` (STEP) / `M3.2` (SVG/DXF) | `[C]` Unverified — needs spike |
| `K-09` | Tessellation chordal deviation on sphere, torus, B-spline loft face | Measured max chord error `<=` profile `linearDeflectionMm` (`5e-4 / 1e-2 / 5e-2 mm`) | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[A]` SW Deviation setting |
| `K-10` | Mass properties: center of mass & inertia tensor vs closed form | Rel error `<= 1e-6` (ratchet toward `1e-8`) | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[B/C]` Unverified — needs spike |
| `K-11` | Solid validity: every feature output across all solid `FeatureKind`s passes `isValidShape` | `100%` valid | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[B]` Unverified — needs spike |

### Group S — Sketcher (8 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `S-01` | Solver residual on fully constrained sketches across all 3 profiles | **Ratcheted:** `<= 1e-6 / 1e-6 / 1e-4 mm` | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1b` | `[A]` D-Cubed machine-bounded |
| `S-02` | Constraint types supported vs R6 §2.2 | Existing 18 + `symmetric`, `collinear` (`M3.4a`), `G2` (`M4.1`) | `MUST-MATCH` | `verify` | `any` | `M3.4a` / `M4.1` | `[B]` Unverified — needs spike |
| `S-03` | Sketch entity & modify tool coverage vs R6 §2.2 | Ellipse, slot, polygon, offset, trim, extend, mirror, pattern, fillet, project, text (`M3.4a`); splines (`M4.1`) | `MUST-MATCH` | `verify` | `any` | `M3.4a` / `M4.1` | `[B]` Unverified — needs spike |
| `S-04` | Diagnostics: exact redundant & minimal conflicting constraint IDs on 30 seeded faults | `100%` exact IDs | `BEAT` | `verify` | `any` | `INFRA-BENCH-1b` | `[B]` Unverified — needs spike |
| `S-05` | Drag-solve latency (p95) on 150 and 400 coupled variables | `<= 4 ms` at 150; `<= 16 ms` at 400 | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |
| `S-06` | Large sketch: 1,000 coupled variables *(Promoted from `DECLARED-GAP` -> `MUST-MATCH` in Wave 10 `ADR 020` on pure-TS sparse `LDL^T` + `DENSE_DIAGNOSTIC_MAX_VARS = 256` Phase 3 guardrail)* | `<= 50 ms` (p95) at `1,000` coupled vars, residual `<= 1e-6 mm`, `0` branch flips | `MUST-MATCH` | `bench` | `desktop` | `Wave 10` | `[B]` Unverified — needs spike |
| `S-07` | Convergence from perturbed starts on 200-sketch corpus (incl. Gallery) & 0 drag branch flips | `>= 99.5%` converge; `0` branch flips | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-2` | `[C]` Unverified — needs spike |
| `S-08` | DCEL profile detection on 100 nested/intersecting sketches vs Green's theorem area | `100%` regions; area error `<= 1e-9 mm²` | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |

### Group F — Features & Robustness (10 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `F-01` | Feature coverage: all `MUST-MATCH` rows of R6 §2.2 "Solid" & "Param" (incl. `G-12` timeline controls) | `100%` of `MUST-MATCH` rows | `MUST-MATCH` | `report_only` | `any` | `M3.4c` | `[B]` Unverified — needs spike |
| `F-02` | Fusion 360 Gallery test-split replay (1,725 designs): body count & volume vs Fusion STEP | `>= 99%` valid; vol rel `<= 1e-5` | `MUST-MATCH` | `bench` | `desktop` | `INFRA-BENCH-2` | `[A]` Fusion 360 Gallery dataset |
| `F-03` | Fillet/chamfer 40-case torture corpus (blend overflow/setback sub-facet declared gap) | `>= 90%` succeed; `100%` failures return `FAULTY_EDGES`, `0` crashes/invalid solids | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-2` | `[A/B]` OCCT vs Parasolid (`[B]` Unverified) |
| `F-04` | Boolean robustness on 500 coplanar/tangent/near-coincident/sliver pairs | `>= 99%` valid; `0` silent invalid solids | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-2` | `[C]` Unverified — needs spike |
| `F-05` | Shell/offset 30-case corpus approaching minimum concave radius | `>= 95%` succeed; structured error otherwise | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-2` | `[C]` Unverified — needs spike |
| `F-06` | Persistent naming stability across 100 scripted upstream edits under downstream fillet | `0` silent wrong-face rebinds; rebind or `MISSING_TOPOLOGY_REF` | `BEAT` | `verify` | `any` | `INFRA-BENCH-1b` | `[B]` Unverified — needs spike |
| `F-07` | Undo/redo determinism: 1,000 random command sequences, state hash after undo-all + redo-all | `100%` equal state hashes | `BEAT` | `verify` | `any` | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |
| `F-08` | Rebuild equivalence: fresh rebuild from scratch equals cached incremental state hash | `100%` equal state hashes | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |
| `F-09` | User parameters & equations drive features; cyclic reference detected structurally | Implemented; structured cycle error | `MUST-MATCH` | `verify` | `any` | `M3.4b` | `[B]` Unverified — needs spike |
| `F-10` | Loft/sweep validity on 20 cases incl. guide curves (`SweepMode.Auxiliary`) & twist | `>= 95%` valid; closed-form vol rel `<= 1e-6` | `MUST-MATCH` | `verify` | `any` | `M3.4c` | `[B]` Unverified — needs spike |

### Group U — Surfacing & Flattening (7 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `U-01` | Patch continuity at joins (`G3`/Class-A sub-facet declared gap) | `G0 <=` brep tol; `G1 <= 0.05 deg`; `G2 <= 1%` | `MUST-MATCH` | `verify` | `any` | `M4.1` | `[B]` Unverified — needs spike |
| `U-02` | Surface analysis tools present: zebra, curvature map, comb, draft, deviation | All 5 tools shipped | `MUST-MATCH` | `report_only` | `any` | `M4.1` | `[B]` Unverified — needs spike |
| `U-03` | Developable unroll (`UnrollSrf` class) of cylinder, cone, ruled strip vs closed form | Area rel `<= 1e-6`; edge error `<= 5e-3 / 2e-2 / 5e-2 mm`; per-edge report | `BEAT` | `verify` | `any` | `M4.2` | `[A]` Rhino `UnrollSrf` (~0.01% area) |
| `U-04` | Double-curved flatten (`Squish` class): spherical cap & symmetric saddle | `0` inverted tris; symmetry `<= 1e-6`; per-tri strain map | `MUST-MATCH` | `verify` | `any` | `M4.2` | `[A]` Rhino `Squish`; `[B]` SW Unverified |
| `U-05` | Material stretch/compress bias controls | 5 presets (ADR 006) | `MUST-MATCH` | `verify` | `any` | `M4.2` | `[A]` Rhino `Squish` 4 weights |
| `U-06` | Flat-to-3D curve round trip (`SquishBack` class) | Position error `<= 0.05 mm` | `MUST-MATCH` | `verify` | `any` | `M4.2` | `[A]` Rhino `SquishBack` |
| `U-07` | Sheet-metal flat length vs bend-allowance closed form (K-factor/BA/BD) | `<= 1e-6 mm` | `MUST-MATCH` | `verify` | `any` | `M5.3` | `[B]` Unverified — needs spike |

### Group L — Leathercraft (5 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `L-01` | Stitch spacing along arc length, exact hole count & corner anchoring | Spacing error `<= 0.01 mm`; exact count | `BEAT` | `verify` | `any` | `M4.3` | `[B]` Unverified — needs spike |
| `L-02` | Seam-allowance offset accuracy & zero self-intersections on 50 cases | `<= 1e-3 mm`; `100%` clean | `BEAT` | `verify` | `any` | `M4.3` | `[B]` Unverified — needs spike |
| `L-03` | 2D irregular nesting utilization on ESICUP instances (`60 s` budget, seeded) | `>= 95%` best-known; bit-identical per seed | `MUST-MATCH` | `bench` | `desktop` | `M4.3` | `[C]` Unverified — needs spike |
| `L-04` | Hide nesting with defect-zone avoidance & grain-angle lock | `0` defect overlaps; grain within `±1 deg` | `BEAT` | `verify` | `any` | `M4.3` | `[B]` Unverified — needs spike |
| `L-05` | Gusset perimeter match & 1:1 stitch-hole pairing | Perimeter `<= 0.05 mm`; equal hole counts | `BEAT` | `verify` | `any` | `M4.3` | `[C]` Unverified — needs spike |

### Group A — Assemblies (9 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `A-01` | Mate coverage vs R6 §2.2 (11 core + tangent, rigid, planar, ball, slot, limits, rack-pinion, screw) | All 19 `MUST-MATCH` mate types (`G-07`) | `MUST-MATCH` | `report_only` | `any` | `M5.2` | `[B]` Unverified — needs spike |
| `A-02` | 3D `SE(3)` mate solver linear & angular residual | `<= 1e-6 mm`, `<= 1e-6 rad` (`horology`) | `MUST-MATCH` | `verify` | `any` | `M5.2` | `[B]` Unverified — needs spike |
| `A-03` | Capacity: 500 instanced parts orbit frame rate (synthetic proxy in `IB3`; real instanced in `M5.1`) | `>= 30 FPS` on `desktop` | `MUST-MATCH` | `bench` | `desktop` | `M5.1` (proxy `INFRA-BENCH-3`) | `[A/B]` SW LDR (`[B]` Unverified) |
| `A-04` | Capacity: 2,000 and 10,000 parts | Report only (browser wasm32 4 GB cap) | `DECLARED-GAP` | `report_only` | `desktop` | `M5.1` | `[A]` wasm32 4 GB cap; `[B]` Unverified |
| `A-05` | Exact B-Rep interference overlap volume vs closed form; zero false clashes at tangent contact | `<= 1e-5 mm³`; `0` false clashes | `MUST-MATCH` | `verify` | `any` | `M5.2` | `[B]` Unverified — needs spike |
| `A-06` | Parallel-axis assembly mass/CoM/inertia rollup vs closed form | Rel `<= 1e-6` (ratchet to `1e-8`) | `MUST-MATCH` | `verify` | `any` | `M5.1` | `[B]` Unverified — needs spike |
| `A-07` | BOM quantities & XCAF STEP AP242 hierarchy round trip (names, colors, placements) | Exact BOM; placement `<= 1e-6 mm` | `MUST-MATCH` | `verify` | `any` | `M5.1` | `[B]` Unverified — needs spike |
| `A-08` | Kinematic sweep: gear-train ratio end to end & cam follower vs lift table | Ratio `<= 1e-9`; lift `<= 1e-6 mm` | `MUST-MATCH` | `verify` | `any` | `M6.3` | `[B]` Unverified — needs spike |
| `A-09` | Rigid-body dynamics (forces, contact, friction, springs) | None (outside `NORTH-STAR.md`) | `DECLARED-GAP` | `report_only` | `any` | `—` | `[B]` Unverified — needs spike |

### Group H — Horology (7 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `H-01` | True involute flank deviation from analytic curve at 50 radii (`m = 0.05–10 mm`) | `<= 1e-5 mm` (beats native SW/Fusion; matches GearTrax) | `BEAT` | `verify` | `any` | `M6.1` | `[B]` Unverified — needs spike |
| `H-02` | NIHS 20-02 epicycloidal watch wheel & pinion coverage | Full verified table after licensed cross-check (ADR 007 spike) | `BEAT` | `verify` | `any` | `M6.1` | `[B]` Unverified — needs spike |
| `H-03` | `m = 0.05 mm` watch gear pair: valid solids, `0` interference across mesh cycle, STEP round trip | Valid; overlap `0`; vol delta `<= 1e-5 mm³` | `BEAT` | `verify` | `any` | `M6.1` | `[C]` Unverified — needs spike |
| `H-04` | Tolerance stack-up (worst-case, RSS, Cp, Cpk) vs closed form | Error `<= 1e-9` | `BEAT` | `verify` | `any` | `M6.2` | `[B]` Unverified — needs spike |
| `H-05` | ISO 286 limits/fits (`H7`, `g6`, `f7`, `p6`) against normative tables (`1–500 mm`) | `100%` exact table match | `MUST-MATCH` | `verify` | `any` | `M6.2` | `[B]` Unverified — needs spike |
| `H-06` | Sub-threshold feature export warning report (`< 0.020 mm` VDA 4955 threshold) | Report emitted; exact count matches fixture | `BEAT` | `verify` | `any` | `M6.1` | `[A]` VDA 4955 `0.020 mm` default |
| `H-07` | 2-axis turning & Swiss-type guide-bushing lathe CAM for watch arbors, pinions & machined shafts (OD/ID rough `G71`, finish `G70`, groove/part `G75`, single-point threading `G76`/`G32`, `X=2R` diameter mode, `G50`/`G96`/`G97`, 3 dialects Haas NGC / Fanuc 0i-TF / LinuxCNC PathPilot 15L + independent FK back-plot; `G-09` **CLOSED** per ADR `030`) | `<= 1e-4 mm` horology / `<= 1e-3 mm` machining (`0` gouges, `6/6` chuck safety, `K-08` identical; verified `4.5e-5 mm` / `4.83e-5 mm`) | `MUST-MATCH` | `verify` | `any` | `Wave 18` | `[A/B]` Verified (`ADR 030` / `v1.7.0`) |

### Group X — Interchange (14 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `X-01` | STEP (`AP203`/`AP214`/`AP242`) syntax, schema header & independent reader re-import | `0` errors on 30 exports | `MUST-MATCH` | `verify` | `any` | `M3.3` | `[B]` Unverified — needs spike |
| `X-02` | STEP AP242 CAx-IF geometric validation properties (volume, area, centroid via TS post-processor, `Q8`) | Written & self-consistent `<= 1e-6` rel | `MUST-MATCH` | `verify` | `any` | `M3.3` | `[A]` CAx-IF GVP v4.6 |
| `X-03` | Import NIST MBE PMI CTC/FTC/STC geometry & compare to embedded validation properties | `100%` valid import; vol rel `<= 1e-6` | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-2` | `[A]` NIST MBE PMI test set |
| `X-04` | Semantic PMI / GD&T embedded in STEP AP242 | Companion setup sheet only (`occt-wasm` lacks `XCAFDoc_DimTolTool`) | `DECLARED-GAP` | `report_only` | `any` | `M3.3` | `[A/B]` Fusion PMI `[A]`; SW MBD `[B]` Unverified |
| `X-05` | ABC dataset sample (1,000 pinned STEP models): import, validity, tessellation, 0 leaks | `>= 99%` pass; `0` crashes; `0` leaked handles | `MUST-MATCH` | `bench` | `desktop` | `INFRA-BENCH-2` | `[C]` Unverified — needs spike |
| `X-06` | DXF R12/R2000 structure, units header, true arcs, third-party audit (`biarc` BEAT facet) | `0` audit errors; biarc deviation `<=` profile chord tol | `MUST-MATCH` | `verify` | `any` | `M3.2` | `[B]` Unverified — needs spike |
| `X-07` | SVG 1:1 true scale: `mm` viewBox, closed paths, LightBurn semantic layer palette | Bounds `<= 1e-4 mm`; `100%` closed | `BEAT` | `verify` | `any` | `M3.2` | `[B]` Unverified — needs spike |
| `X-08` | Laser kerf compensation (`50 × 30 mm` plate + `10 mm` hole at `0.20 mm` kerf + collapse check) | `±1e-4 mm`; `KERF_FEATURE_COLLAPSED` fires | `MUST-MATCH` | `verify` | `any` | `M3.2` | `[B]` Unverified — needs spike |
| `X-09` | STEP export -> import -> export idempotence | Geometric equality `<= 1e-6 mm`; bytes stable on 2nd pass | `BEAT` | `verify` | `any` | `M3.3` | `[C]` Unverified — needs spike |
| `X-10` | STL / 3MF export honors chord tolerance & watertightness (`G-05`) | Chord error `<=` setting; `0` open edges | `MUST-MATCH` | `verify` | `any` | `M3.3` | `[B]` Unverified — needs spike |
| `X-11` | DXF import to sketch (`G-06`) & STEP import as editable body (`G-05`) | 20-file corpus geometry error `<= 1e-6 mm` | `MUST-MATCH` | `verify` | `any` | `M3.2` (DXF) / `M3.3` (STEP) | `[B]` Unverified — needs spike |
| `X-12` | Proprietary formats (Parasolid, SLDPRT, F3D, CATIA, DWG) & legacy IGES | None (proprietary licensing) | `DECLARED-GAP` | `report_only` | `any` | `—` | `[B]` Unverified — needs spike |
| `X-13` | Profile-scaled PDQ check (tiny edges, gaps, slivers, self-intersection) on every export | `0` violations at `0.020 mm` (`machining`/`leather`), `minFeatureSizeMm` (`horology`) | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-2` | `[A]` VDA 4955 `0.020 mm` |
| `X-14` | HPGL/PLT `40 plu/mm` scaling & drag-knife tip path reconstruction | Exact scale; corner error `<= 0.05 mm` | `BEAT` | `verify` | `any` | `M4.4` | `[B]` Unverified — needs spike |

### Group C — CAM (11 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `C-01` | CAM strategy coverage vs R6 §2.2 `MUST-MATCH` rows (incl. `G-10` rest, pencil, thread-mill) | `100%` of `MUST-MATCH` rows | `MUST-MATCH` | `report_only` | `any` | `M7.1`–`M7.2` | `[A/B]` Fusion 5-axis `[A]`; rest `[B]` Unverified |
| `C-02` | Toolpath deviation from true surface on sphere, torus, freeform | `<=` op `toleranceMm` (`1e-3 / 5e-3 mm`) | `MUST-MATCH` | `verify` | `any` | `M7.1` | `[B]` Unverified — needs spike |
| `C-03` | True circular arcs preserved as G2/G3 on circular geometry | `100%` of analytic arcs | `MUST-MATCH` | `verify` | `any` | `M7.1` | `[B]` Unverified — needs spike |
| `C-04` | Virtual cut of NAS 979 cone frustum & ISO 10791-7 Annex A S-piece vs model | Deviation `<=` tolerance; axis step `<= 1 deg` | `MUST-MATCH` | `bench` | `desktop` | `M7.2` | `[A]` ISO 10791-7:2020 & NAS 979 |
| `C-05` | Stock simulation gouge check across 10 test parts | `0` gouges beyond tolerance | `MUST-MATCH` | `verify` | `any` | `M7.1` | `[B]` Unverified — needs spike |
| `C-06` | Adaptive clearing maximum tool engagement angle on test pocket | `<=` set angle `+ 2 deg` | `MUST-MATCH` | `verify` | `any` | `M7.1` | `[B]` Unverified — needs spike |
| `C-07` | Post-processor golden files & forward-kinematic back-plot across 8 dialects (breadth declared gap) | Tip error `<= 1e-4 / 1e-3 mm` | `MUST-MATCH` | `verify` | `any` | `M7.3` | `[B]` Unverified — needs spike |
| `C-08` | 5-axis holder & fixture collision detection (G-code Vericut sub-facet declared gap) | `100%` of seeded collisions caught | `MUST-MATCH` | `verify` | `any` | `M7.2` | `[B]` Unverified — needs spike |
| `C-09` | Compute time: 3-axis parallel finish, `100 × 100 mm`, `0.1 mm` stepover | `<= 10 s` on `desktop` (provisional) | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `M7.1` | `[C]` Unverified — needs spike |
| `C-10` | Drag-knife & tangential-knife CAM toolpaths | Per `X-14` (`<= 0.05 mm`) | `BEAT` | `verify` | `any` | `M4.4` / `M7.1` | `[B]` Unverified — needs spike |
| `C-11` | Physical cut accuracy on a real CNC/laser machine | Owner shop test (not CI-testable) | `DECLARED-GAP` | `report_only` | `any` | `—` | `[C]` Unverified — needs spike |

### Group P — Performance & Capacity (18 metrics)

| ID | Metric | Target (`horology / machining / leather` — `desktop` headline; `ci` `<= +25%` regression) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `P-01` | Cached app load to first interactive ready frame | **Ratcheted (`2026-11-26`):** `<= 1.0 s` desktop (provisional was `<= 2.5 s`; `INFRA-BENCH-3` measured `162.8 ms` med) | `BEAT` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-3` | `[C]` Desktop-verified (`76c757a`) |
| `P-02` | Kernel WASM init (`Node` in `IB1b`; browser `Web Worker` in `IB3`) | `<= 800 ms` | `BEAT` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-1b` (Node) / `INFRA-BENCH-3` (Worker) | `[C]` Unverified — needs spike |
| `P-03` | Single feature rebuild (extrude + cut on 100-face body), p95 | `<= 50 ms` | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |
| `P-04` | Full rebuild of 100-feature parametric part | `<= 3 s` | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |
| `P-05` | Edit last feature with warm evaluation cache | `<= 100 ms` | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |
| `P-06` | Fillet 50 edges on 200-face solid body | `<= 1 s` | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |
| `P-07` | Boolean operation between two ~500-face bodies | `<= 500 ms` *(ADR `013` §7.1 stock `occt-wasm@5.18.1` waiver **LIFTED** in Wave 4 `INFRA-WASM-1` PR #55 via custom `occt-wasm@5.18.6-sjcad.1`; desktop verified `<= 465 ms <= 500 ms` PASS)* | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-1b` / `INFRA-WASM-1` | `[C]` Desktop-verified (`occt-wasm@5.18.6-sjcad.1`) |
| `P-08` | Tessellation throughput (triangles/sec) | Record baseline on first run, then ratchet | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |
| `P-09` | Viewport orbit frame rate at 1 M triangles | `>= 60 FPS` | `MUST-MATCH` | `bench` | `desktop` | `INFRA-BENCH-3` | `[C]` Unverified — needs spike |
| `P-10` | Viewport orbit frame rate at 500 parts / 5 M triangles (synthetic proxy in `IB3`; real in `M5.1`) | `>= 30 FPS` | `MUST-MATCH` | `bench` | `desktop` | `M5.1` (proxy `INFRA-BENCH-3`) | `[C]` Unverified — needs spike |
| `P-11` | Viewport hover pick latency (face & edge pickers) | `<= 16 ms` | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-3` | `[C]` Unverified — needs spike |
| `P-12` | Peak WASM linear heap on 500-part assembly | `<= 2.5 GB` (4 GB wasm32 cap) | `MUST-MATCH` | `bench` | `desktop` | `M5.1` | `[A]` wasm32 4 GB cap |
| `P-13` | Leaked WASM & JS shape handles after any test/bench suite (`#handles` & `occt.shapeCount`) | `0` | `MUST-MATCH` | `verify` | `any` | `INFRA-BENCH-1a` | `[C]` Unverified — needs spike |
| `P-14` | STEP export (500 parts) & STEP import (50 MB) latency | `<= 20 s` export; `<= 60 s` import | `MUST-MATCH` | `bench` | `desktop` | `M5.1` | `[C]` Unverified — needs spike |
| `P-15` | Exact B-Rep interference check across 500-part assembly | `<= 10 s` | `MUST-MATCH` | `bench` | `desktop` | `M5.2` | `[C]` Unverified — needs spike |
| `P-16` | Undo / redo latency with warm cache | `<= 50 ms` | `MUST-MATCH` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |
| `P-17` | Main-thread long tasks (`> 50 ms`) during any Worker operation | `0` | `BEAT` | `bench` | `desktop` (reg `ci`) | `INFRA-BENCH-3` | `[C]` Unverified — needs spike |
| `P-18` | Initial download size (post-`build`, static Brotli `q=11`, `Q7`): app JS + kernel WASM | `<= 0.5 MB` JS + `<= 5 MB` WASM | `BEAT` | `verify` | `any` | `INFRA-BENCH-1b` | `[C]` Unverified — needs spike |

### Group D — Drawings (2 metrics) & Group E — Platform (5 metrics)

| ID | Metric | Target (`horology / machining / leather`) | Tier | Gate | Host | Owner milestone | Evidence |
| :--- | :--- | :--- | :--- | :---: | :---: | :--- | :--- |
| `D-01` | Orthographic HLR projection edge positions vs 3D model | `<= 1e-4 mm` | `MUST-MATCH` | `verify` | `any` | `M5.3` | `[B]` Unverified — needs spike |
| `D-02` | Full dimensioned 2D technical drawings (multi-view orthographic, planar sections, magnified detail views, title blocks, ISO 286 callouts, `A-07` BOM tables, zero-dep 1:1 PDF 1.4 / SVG / DXF; `G-08` **CLOSED** per ADR `029`) | `<= 1e-4 mm` (verified `1e-5 mm` across `PDF 1.4`, `SVG`, `DXF`) | `MUST-MATCH` | `verify` | `any` | `Wave 17` | `[A/B]` Verified (`ADR 029` / `v1.6.0`) |
| `E-01` | Full offline reload & zero-account execution after first load (PWA Service Worker, `Q8`) | `100%` functional offline after reload | `BEAT` | `verify` | `any` | `INFRA-BENCH-3` | `[B]` Unverified — needs spike |
| `E-02` | Identical deterministic outputs (`K-08`) on Linux, macOS, and Windows Chromium | `K-08` holds on all 3 OSes | `BEAT` | `report_only` | `any` | `INFRA-BENCH-3` | `[B]` Unverified — needs spike |
| `E-03` | Save/open round trip, autosave & crash recovery across 50 killed-tab tests (`Q5` / `G-04`) | `0` data loss in 50 kill tests | `MUST-MATCH` | `verify` | `any` | `INFRA-PERSIST-1` | `[B]` Unverified — needs spike |
| `E-04` | Document `schemaVersion` versioning & forward migration (`Q5` / `G-04`) | All older fixture versions open cleanly | `MUST-MATCH` | `verify` | `any` | `INFRA-PERSIST-1` | `[B]` Unverified — needs spike |
| `E-05` | Playwright E2E runs with `0` console, page & WebGL errors | `0` errors on every slice | `MUST-MATCH` | `verify` | `any` | Every slice (baseline `M0`) | `[C]` Unverified — needs spike |

---

## 9. Declared Gaps Register (Reviewed at Every Milestone Close)

| ID / Scope | Declared-Gap Reason | Review Trigger |
| :--- | :--- | :--- |
| ~~`S-06` (`1,000` coupled sketch vars)~~ | **PROMOTED TO `MUST-MATCH` (`Wave 10`, ADR `020`):** Pure-TS sparse `LDL^T` + `DENSE_DIAGNOSTIC_MAX_VARS = 256` sparse Phase 3 fallback achieves `<= 8 ms` p95 (`<= 50 ms` target), residual `<= 1e-6 mm`, `0` branch flips (`80 MUST-MATCH | 25 BEAT | 7 DECLARED-GAP`). | Closed in Wave 10 |
| `A-04` (`>= 2,000` parts capacity) | Browser wasm32 `4 GB` memory ceiling `[A]` and incomplete Safari Memory64 support; owner settled `500 parts >= 30 FPS` as `MUST-MATCH`. | `M5.1` assembly load |
| `A-09` (Rigid-body dynamics: forces, contact, friction) | Outside `NORTH-STAR.md` mission (kinematic motion + collision covered in `M6.3`). | Post-`M7` |
| ~~`H-07` (Turning / Swiss-type CAM, `G-09` / `Q4`)~~ | **PROMOTED TO `MUST-MATCH` (`Wave 18`, ADR `030`, `v1.7.0`):** Pure-TS 2-axis turning & Swiss-type guide-bushing CAM engine (`EQ-CAM-008`/`EQ-CAM-009`, OD/ID `G71`/`G70`, groove/part `G75`, constant-chip-area threading `G76`/`G32`, `X=2R` diameter mode, `G50`/`G96`/`G97`, Haas NGC / Fanuc 0i-TF / LinuxCNC PathPilot 15L posts + independent FK back-plot `<= 1e-4 mm` horology / `0` gouges / `6/6` chuck safety / `K-08` `3×` SHA-256 parity; `82 MUST-MATCH | 25 BEAT | 5 DECLARED-GAP`). | Closed in Wave 18 (`v1.7.0`) |
| `X-04` (Semantic PMI / GD&T in STEP AP242) | `occt-wasm@5.18.1` does not bind `XCAFDoc_DimTolTool`; mitigated via companion `setup-sheet.json`/`.md` (`M3.3`). | `occt-wasm` upgrade |
| `X-12` (Proprietary CAD formats & IGES) | Parasolid, SLDPRT, F3D, CATIA, NX, and DWG are proprietary/licensed formats; IGES is legacy superseded by STEP AP242. | Never (licensing) |
| `C-11` (Physical shop-floor cut accuracy) | Machine/spindle/fixturing dependent; verified manually by owner in shop, not CI-testable. | Shop validation |
| ~~`D-02` (Full dimensioned 2D drawings, `G-08` / `Q3`)~~ | **PROMOTED TO `MUST-MATCH` (`Wave 17`, ADR `029`, `v1.6.0`):** Zero-dep 1:1 PDF 1.4 / SVG / DXF dimensioned technical drawing engine (`EQ-INT-010`/`EQ-INT-011`, multi-view orthographic, planar section `A-A`, magnified detail `B` with 1:1 true-dim callouts, ISO 286 `H7` tolerances, title block, `A-07` BOM) achieves `<= 1e-4 mm` (`1e-5 mm` verified), closing `G-08` and shifting registry to **`81 MUST-MATCH | 25 BEAT | 6 DECLARED-GAP`** (`75 verify | 26 bench | 11 report_only`). Wave 17 also closed **`87`-shard `100%` live 2-vCPU CI `Q-01`** (`0` timeouts, `0` desktop fallbacks, `81,324` mutants, `@sjcad/kernel 60.71%`, `@sjcad/interchange 47.28%`, combined `47.04%`) and lifted external corpora **`F-02 = 97.57%` (`1,683/1,725`, `0` crashes)** & **`X-05 = 97.60%` (`976/1,000`, `0` WASM crashes)** at `+0 B` WASM. | Closed in Wave 17 (`v1.6.0`) |
| *Scoped sub-facets (`G-11` 100% CLOSED)* | `K-06` (`> 10 m` envelope), `F-03` (Parasolid-class blend overflow/setback), `U-01` (G3/Class-A), `C-07` (post-processor library breadth beyond 8 dialects), and `C-08` (Vericut G-code-level machine sim). All **`4/4` (`100%`) of `G-11`** are now **SHIPPED**: #1 Configurations & Design Tables (Wave 10 `ADR 020`), #2 Non-Destructive Exploded Views (Wave 14 `ADR 026`), #3 3D Sketch & Spatial Guide Curves (Wave 15 `ADR 027`), and #4 Direct Face Edit (Wave 16 `ADR 028` / `occt-wasm@5.18.6-sjcad.2`). | Every milestone close |

---

## Consequences
- **Positive:** Every slice from `INFRA-BENCH-1a` onward produces machine-generated, non-fabricated competitive scores (`Parity` & `Lead`), closes the `P-13` WASM arena leak blind spot, makes STEP exports byte-deterministic, and closes critical real-world gaps (`INFRA-PERSIST-1`, `M3.4a`–`M3.4c`, `G-12`).
- **Trade-offs:** Sequencing `INFRA-BENCH-1a` -> `INFRA-BENCH-1b` -> `INFRA-PERSIST-1` ahead of `M3.1c-2` defers `M3.1c-2` by three focused infrastructure slices so all subsequent UI/feature work is measured and crash-safe.
