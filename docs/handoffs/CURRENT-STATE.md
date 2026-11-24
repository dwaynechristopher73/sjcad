# SJ Cad — Current State

- **Active Milestone:** Milestone 3 — Competitive Benchmark Harness Slice **`INFRA-BENCH-1a`** (`Benchmark Harness Core, 107-Metric Registry, BRepKernel Port Extensions & Group K Gates`, `kernel-only`) — **ACTIVE NEXT**
- **Status:** `M3.1c-1` merged into `main` (PR #6 `ac037be`, Layer 3 CI [`45292118310`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45292118310) **PASS** `2m16s`); R6 Competitive Benchmarks merged (PR #7 `94209cb`, Layer 3 CI **PASS** `2m56s`); full codebase audit saved (`docs/benchmarks/R6-AUDIT.md`); Owner decisions `Q1`–`Q8` settled; **ADR `011` LOCKED** (`docs/decisions/011-competitive-benchmarks-and-parity-gates.md`); `INFRA-BENCH-1a` Builder prompt promoted to `docs/prompts/active-session.md`.
- **Last Green Code Commit (`main`):** `ac037be` (Merge PR #6 `M3.1c-1` -> `main`; R6 research PR #7 `94209cb`; ADR `011` planning commit on `main`)
- **Layer 3 GitHub Actions CI:** `main` `PASS` — PR #6 (`M3.1c-1`) Run [`45292118310`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45292118310) (`2m16s`) & PR #7 (`docs/r6-competitive-benchmarks`) `PASS` (`2m56s`)
- **Active Target Branch:** `feat/infra-bench-1a-harness-and-group-k` (branch from latest `main`)
- **Test Counts (Verified on merged `main` `ac037be` / CI `45292118310`):** Vitest: 62 passed (13 files, 0 skipped) | Playwright: 5 passed (5 files: `solid-dressing.spec.ts`, `sketch-to-solid.spec.ts`, `sketcher.spec.ts`, `viewport.spec.ts`, `workbench.spec.ts`, 0 console/page/WebGL errors) | Typecheck: 5/5 tsconfigs green | Vite Production Build: green | WASM Handle Leak Check: `getActiveShapeCount() === 0` | Layer 2 Live Browser Playtest (`M3.1c-1`): `PASS` | `@verifier`: `PASS`
- **Latest Session Handoff Report:** `docs/handoffs/sessions/2026-11-23-m3-1c-1.md`
- **Active Next Session Prompt:** `docs/prompts/active-session.md` (**`INFRA-BENCH-1a`** — `kernel-only`, split from `INFRA-BENCH-1` per ADR `011` for 40–65% context budget)
- **Queued Next After `INFRA-BENCH-1a`:**
  1. **`INFRA-BENCH-1b`** (`kernel-only` + post-build check): Groups `S` (`S-01`, `S-04`, `S-05`, `S-08`), `F` (`F-06`–`F-08`), `P` (`P-02` Node, `P-03`–`P-08`, `P-16`, `P-18` post-build Brotli `q=11` gate).
  2. **`INFRA-PERSIST-1`** (`UI-touching`, `G-04` + `G-12` part 1): Document JSON save/open, `schemaVersion` & migration (`E-03`, `E-04`), autosave/crash recovery, plus feature `suppress` & interactive timeline `rollback` bar.
  3. **`M3.1c-2`** (`UI-touching`): 3D DatumPlane/DatumAxis Visualization, Sketch-on-DatumPlane & Revolve-on-DatumAxis, `Mirror`/`LinearPattern`/`CircularPattern`/`Loft`/`Sweep` Workbench UI + Golden E2E & Layer 2 QA.
  4. **`INFRA-BENCH-2`** (`kernel-only`): Out-of-git pinned corpus downloaders & `F-02`–`F-05`, `S-07`, `X-03`, `X-05`, `X-13`.
  5. **`INFRA-BENCH-3`** (`UI-touching`): Lightweight PWA Service Worker (`E-01`) + Playwright desktop FPS/latency/long-task suite (`P-01`, `P-02` Worker, `P-09`, `P-10`/`A-03` proxy, `P-11`, `P-17`, `E-01`, `E-02`).
  6. **`M3.2`** (`clipper2-ts` Tier-1 SVG/DXF Exporters + `G-06` DXF import) -> **`M3.3`** (XCAF STEP + CAx-IF properties + `G-05` STL/3MF & STEP import) -> **`M3.4a`–`M3.4c`** (`G-01`–`G-03`, `G-12` reorder).

## Completed in Milestone 3
- **R6 Competitive Benchmarks Audit & ADR `011` Lock (PR #7 `94209cb` + Planning Cycle):**
  - Audited all 107 metrics & 11 gaps (plus discovered `G-12`) against merged `main` (`docs/benchmarks/R6-AUDIT.md`), resolved `K-04` (`occt.toBREP()` tolerance parsing) & `vitest bench` (`vitest@3.2.7` / `tinybench@2.9.0`) spikes empirically, caught `K-08` STEP non-determinism, `P-13` JS-map vs WASM `shapeCount` blind spot, and `P-18` Brotli `q=11` (`4.59–4.74 MB`) vs `q=4..9` (`5.36–6.14 MB`) sensitivity, and locked ADR `011` (`docs/decisions/011-competitive-benchmarks-and-parity-gates.md`).
- **Slice `M3.1c-1` (`499e713`, Merged PR #6 `ac037be`, CI [`45292118310`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45292118310), Layer 2 `PASS`, `@verifier` `PASS`):**
  1. Opt-in read-only `EdgeDescriptorOptions` (`includeSamples?: boolean`) in `packages/kernel` returning orientation-respecting 2-pt straight / 17-pt curved edge polylines inside `checkpoint()`/`releaseSince(mark)`, plus `shellShape` silent-noop detection throwing `TopologyOperationError('INVALID_SOLID_OPERATION', ...)`.
  2. Extended Worker RPCs (`INSPECT_EDGES`, `INSPECT_FACES`) and structured `TopologyOperationError` forwarding (`WorkerTopologyErrorDetails` -> `CadWorkerError`), built modular 3D edge & multi-face picker (`packages/app/src/viewport/topology-picker.ts`) with hover/selected/faulty-edge highlights, per-`(featureId, revision)` `.catch`-evicting caches, and read-only `window.__sjcadProject3D`.
  3. Built `SOLID → MODIFY` ribbon (`Fillet`, `Chamfer`, `Shell`, `Boolean`), `.ribbon-panel` narrow-width `overflow-x: auto` polish, immutable `m3-dressing-drafts.ts`, full create/edit PropertyManagers with `pm-error[data-error-code]` & red faulty-edge highlights, and golden Playwright E2E (`solid-dressing.spec.ts`) + ADR 009 Layer 2 live visual browser QA.
- **Slice `M3.1b` (`85b05b6`, Merged PR #5 `fd724f5`, CI `45277956136`, `@verifier` PASS):**
  - Zero-handle analytical `DatumPlane` & `DatumAxis`, `Mirror`, `LinearPattern`, `CircularPattern`, `Loft`, `Sweep` (with healed wires, holed-profile boolean subtraction, `SweepMode`, `TransitionMode`, and `law`), plus all 3 `M3.1a` `@verifier` hardening fixes.
- **Slice `M3.1a` (`f3f7db1`, Merged PR #4 `4e27da0`, CI `45258264881`, `@verifier` PASS):**
  - Registered `m3-1-spike.test.ts`, pure-TS persistent topological naming (`TopologyTagTable`, `EvolutionData.*Indexed`), mandatory `TopoDS_Compound` unwrapping, read-only arena discipline, and full `DocumentSession` parametric `Fillet`, `Chamfer`, `Shell`, and `Boolean`.

## Completed in Milestone 2 (100% Complete on `main` `35cb4b1`)
- **Slice `M2.3b` (`9492599`, Merged PR #3 `35cb4b1`, CI `45206444974`):** Inline dimension editing, persistent 3D sketch wireframes & profile picking, Extrude/Revolve PropertyManagers + ghost previews, golden `sketch-to-solid.spec.ts`.
- **Slice `M2.3a` (`7fadf26`, Merged PR #2 `eb76dd5`, CI `45153517868`):** `faceGroups` zero-copy Worker transfer, 60 FPS latest-wins `SOLVE_SKETCH_PREVIEW`, dual-camera orthographic sketch viewport, pooled SVG 2D sketcher overlay, Precision Profile & Display Unit switcher.
- **Slice `M2.2` (`0163672`, Merged PR #1 `4087943`, CI `45142687537`):** DCEL closed-loop profile extractor, `occt-wasm` Wire/Face/Extrude/Revolve/Boolean adapter, normalized `tessellateWithFaces`.
- **Slice `M2.1` (`be858e8` / `d0137e3`):** Unified `PrecisionProfile` & `DisplayUnit` plumbing + pure-TS Hybrid Dogleg/LM 2D constraint solver.

## Completed Foundations & Infrastructure (Phase 0, Milestones 0–1, Wave 1)
- **Wave 1 (`infra/live-qa-and-ci` `1315abe`/`c7ef2aa` + Research `R5` `d86ddf6` + ADR `010` `e4ea445`):** 3-layer QA & GitHub CI harness (ADR `009`), R5 deep dive & ADR `010`.
- **Phase 0 Research Sprint (`c29ad7f`):** Specs `R1`–`R4` (`docs/research/`) and ADRs `005`–`008` (`docs/decisions/`).
- **Milestone 1 (`4318b88`):** Hybrid dark workbench UI, Z-up coordinate system, ViewCube, Origin planes, `Box`/`Cylinder`/`Sphere`, PropertyManager, deterministic undo/redo, STEP export (ADR `003`).
- **Milestone 0 (`f8b2ef0`):** Monorepo, `occt-wasm` adapter, Web Worker bridge, Three.js viewport, Vitest + Playwright harness (ADRs `001`, `002`).
- **Autonomous Workflow Charter (`0e6f76a`, ADR `004`):** `NORTH-STAR.md`, `MASTER-ROADMAP.md`, zero-compaction handoff ceiling, GitHub Actions CI.
