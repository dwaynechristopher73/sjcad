# ADR 012: Multi-Team Parallel Wave Architecture & Modular Domain Workspace Topology

- **Status:** Accepted
- **Date:** 2026-11-24
- **Milestone:** `INFRA-MODULAR-1` (Multi-Team Parallel Execution Foundation — Active for Wave 1+)
- **Depends On:**
  - [NORTH-STAR.md](../architecture/NORTH-STAR.md) *(Immutable Charter — byte-identical)*
  - [ADR 002: Monorepo Tooling, App Stack, Worker Seam & Test Gates](./002-app-stack.md)
  - [ADR 004: Autonomous Build Workflow, Precision Profiles & Multi-Domain Architecture](./004-autonomous-workflow-and-domain-architecture.md)
  - [ADR 008: Two-Tier Manufacturing Interchange & Headless Multi-Axis CAM](./008-manufacturing-and-cam.md)
  - [ADR 009: 3-Layer Verification, Live Visual Browser QA & GitHub Actions CI Contract](./009-live-browser-and-ci-verification.md)
  - [ADR 011: Competitive Benchmark Registry, Parity Tiers & Milestone Metric Gates](./011-competitive-benchmarks-and-parity-gates.md)

---

## Context

Through Milestone 2 and early Milestone 3 (`M3.1a`–`M3.1c-1`, `INFRA-BENCH-1a`/`1b`, `INFRA-PERSIST-1`), SJ Cad operated in **Single-Slice Mode**: one active prompt pointer (`docs/prompts/active-session.md`), one active feature branch, and two workspace packages (`packages/kernel` and `packages/app`). That loop proved reliable and zero-regression, but creates three scaling bottlenecks as SJ Cad enters `M3.2`–`M7.3`:

1. **Monolithic Kernel Merge Magnets:** Placing 2D/3D interchange, leathercraft unrolling/stitching, horology gear/tolerance engines, assembly mates, and multi-axis CAM inside a single `packages/kernel` tree forces parallel teams to collide on central barrel exports, `feature-schema.ts`, and `document-session.ts`.
2. **Single-Pointer Scheduling Bottleneck:** A single `docs/prompts/active-session.md` file prevents 3–5 independent teams (whether launched as a Mega-Swarm or parallel Antigravity chats) from executing disjoint tracks concurrently.
3. **Shared-State Merge Conflicts:** Having every builder session edit `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, and `docs/prompts/active-session.md` guarantees merge conflicts whenever multiple PRs land in parallel.

SJ Cad requires a **Multi-Team Parallel Wave Architecture** that enables 3–5 parallel tracks to build, test, and verify simultaneously with zero merge conflicts while preserving every North Star invariant (strict headless separation, zero-compaction 40–65% / 70% hard context ceiling per track, and full ADR 009 3-layer QA).

---

## Decisions

### 1. Seven-Package Domain Workspace Topology & Enforced Headless Boundaries
Expand the npm workspace from 2 packages to **6 headless domain packages + 1 browser workbench app**:

| Workspace Package | Directory | Responsibility | Allowed Dependencies |
| :--- | :--- | :--- | :--- |
| `@sjcad/kernel` | `packages/kernel` | Core B-Rep port & sole `occt-wasm` adapter, `DocumentSession`, `FeatureExtensionRegistry`, precision profiles, 2D sketcher & constraint solver, persistent topology, benchmark harness | `occt-wasm` (strictly isolated in `src/adapter/occt-wasm-kernel.ts`) |
| `@sjcad/interchange` | `packages/interchange` | Tier-1 2D/3D manufacturing interchange (`Polygon2DKernel`, LightBurn SVG, R12/R2000 DXF, kerf library, clicker-die & tiled export, DXF import, CAx-IF STEP AP242, shrink STL/3MF, Bridgeport DRO / CNC setup sheets, HPGL/PLT) | `@sjcad/kernel` (+ `clipper2-ts` behind `Polygon2DKernel`) |
| `@sjcad/leather` | `packages/leather` | Rhino-style 3D-to-2D unrolling/flattening (`UnrollSrf`/`Squish`), machine SPI & hand pricking-iron stitch lines, laminated belts/wallets/straps, hide tannage/clearance library, 2D hide nesting | `@sjcad/kernel`, `@sjcad/interchange` *(shared headless `Polygon2DKernel` per ADR 006 §3)* |
| `@sjcad/horology` | `packages/horology` | Watch epicycloidal/ogival & ISO 53 involute gears, ISO 286 limits/fits, worst-case/RSS/`Cp`/`Cpk` tolerance stack-up, jewel press-fit seats, escapement layouts | `@sjcad/kernel` |
| `@sjcad/assembly` | `packages/assembly` | Multi-body instance DAG, `SE(3)` Lie-algebra mate & kinematic solver, BOM extraction, parallel-axis inertia rollups, exact interference math | `@sjcad/kernel` |
| `@sjcad/cam` | `packages/cam` | Tier-2 2.5D/3/4/5-axis toolpaths, Z-Map/Tri-Dexel stock & collision simulation, modular CNC/laser/plotter post-processors | `@sjcad/kernel` |
| `@sjcad/app` | `packages/app` | Browser UI workbench, Web Worker bridge, Three.js viewport, PropertyManagers, SVG sketch overlay, autosave/PWA | Headless packages + `three` |

**Automated Boundary Enforcement (`packages/kernel/tests/boundaries.test.ts`):**
Every CI and `npm run verify` run audits **all 6 headless packages** (`kernel`, `interchange`, `leather`, `horology`, `assembly`, `cam`) and fails if any non-adapter source file contains:
- `occt-wasm` in `package.json` or `src/` (permitted exclusively in `packages/kernel/src/adapter/occt-wasm-kernel.ts`);
- `three`, DOM/WebGL globals (`window.`, `document.`, `HTMLElement`, `HTMLCanvasElement`, `WebGL*`), or browser storage (`localStorage`, `sessionStorage`, `indexedDB`) in `src/`;
- Any import from `@sjcad/app` or `packages/app`.

Root `package.json` `typecheck` checks all 7 packages (`packages/*`) and `test:unit` runs Vitest across all 6 headless packages.

### 2. Extensible Headless `FeatureExtensionRegistry` Pattern
To eliminate central-file merge magnets (`feature-schema.ts` and monolithic `switch` blocks in `document-session.ts`), `@sjcad/kernel` exposes an immutable-friendly, pure-TS **`FeatureExtensionRegistry`** (`packages/kernel/src/document/feature-registry.ts`):
- Domain packages define namespaced extension descriptors (`FeatureExtensionDescriptor`) with dot-namespaced kinds validated at registration time (e.g., `leather.stitchLine`, `horology.gear`, `assembly.instance`, `cam.pocket2d`).
- Registration enforces duplicate-kind guards and deterministic lookup (`register`, `lookup`, `list`, `has`, `unregister`).
- Domain teams build and unit-test their pure evaluators/validators inside their own domain package first, then attach them through the registry during targeted integration waves without editing core kernel switch tables in parallel.

### 3. Wave Mode vs. Single-Slice Mode
SJ Cad supports two complementary operating modes governed by Git-tracked briefs:
- **Single-Slice Mode** (`docs/prompts/active-session.md`): Used for tightly coupled full-stack or UI-heavy vertical slices (e.g., `M3.1c-2`, `INFRA-BENCH-3`) where one Swarm or single session owns the full vertical path from kernel to viewport and E2E tests.
- **Multi-Team Wave Mode** (`docs/prompts/waves/wave-N/`): Used whenever 2–5 bounded tracks can execute in parallel with zero overlapping file ownership. Each wave directory contains:
  - `WAVE-N-MANIFEST.md` — Mandatory **Disjoint File Ownership Matrix**, forbidden shared files, exit gates (ADR 011 metrics + `OR-*` requirements), recommended merge order, and copy-ready launch commands.
  - `track-<letter>-<slug>.md` — Self-contained, Gemini-calibrated Track Briefs adhering to `.agents/skills/prompt-optimization/SKILL.md` (Context-first, explicit File Ownership allowlist + Forbidden Shared Files, Technical Spec, Non-Goals, Verification Protocol, and exactly 3 binary Pass/Fail DoD checks).
- **Zero-Compaction Budget Preserved:** Every individual track in a wave MUST stay within **40–65% target / 70% hard handoff ceiling** of its own context window. If a track reaches 70%, it commits clean compiling WIP on its own track branch, writes its track handoff report (`docs/handoffs/sessions/<YYYY-MM-DD>-<wave>-<track>.md`), and exits cleanly.

### 4. Mandatory Disjoint File Ownership Matrix & Coordinator-Only Shared State Rule
No wave may launch until `WAVE-N-MANIFEST.md` proves **pairwise disjoint file ownership** across all active tracks:
- **Zero Overlap Between Parallel Tracks:** No file path (including barrel `index.ts` files and `package-lock.json`) may be owned by more than one active track in the same wave. When two tracks work inside the same workspace package (e.g., `packages/interchange/src/2d/**` vs `packages/interchange/src/3d/**`), each track owns its own subpath barrel (`src/2d/index.ts`, `src/3d/index.ts`), and the package root barrel (`src/index.ts`) is updated exclusively by the Merge/Release Coordinator during wave close.
- **Coordinator-Only Shared State Rule:** During a parallel wave, builder tracks **NEVER** modify:
  - `docs/architecture/NORTH-STAR.md` *(immutable)*
  - `docs/handoffs/CURRENT-STATE.md`
  - `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/*`
  - `docs/prompts/active-session.md`
  - `docs/roadmap/MASTER-ROADMAP.md`
  Only the **Merge / Release Coordinator** updates shared state files and regenerates `SCORECARD.md` after track PRs pass GitHub Actions CI and merge into `main`.
- **Per-Track Handoff Reports:** Each track writes exclusively to its own collision-free file path: `docs/handoffs/sessions/<YYYY-MM-DD>-<wave-id>-<track-id>.md`.

### 5. Git Worktree Isolation for Mega-Swarm & Multi-Chat Workflows
Parallel tracks never share a working tree:
- **Mode A — Mega-Swarm (`/teamwork` / native Swarm):** The Coordinator spawns one `builder-*` worker per track using `workspace: "share"` (automatic isolated Git worktree per worker) plus an independent `verifier` worker.
- **Mode B — Parallel Antigravity Chats:** The operator runs the zero-dependency CLI `npm run wave:worktrees` (`scripts/wave-worktrees.mjs`) to create sibling worktrees `../sjcad-<wave-id>-<track-id>` on branch `feat/<wave-id>-<track-id>` branched cleanly off verified green `main`:
  - `npm run wave:worktrees create <wave-id> <track-id> [--branch <name>] [--base <ref>]`
  - `npm run wave:worktrees list`
  - `npm run wave:worktrees status`
  - `npm run wave:worktrees remove <wave-id> <track-id>` (safe removal; requires explicit `--force` for dirty trees)
  Each chat opens its own sibling worktree directory, executes its single Track Brief, runs local verification, pushes its branch, and opens a PR.

### 6. Pipelined Wave Cadence & `run_workflow` Fan-Out Recipes
- **Pipelined Planning:** While Builder teams execute **Wave `N`** in isolated worktrees, `@researcher` and `@planner` may concurrently author research specs (`docs/research/`) and draft **Wave `N+1`** (`docs/prompts/waves/wave-(N+1)/`) against the verified `main` baseline, eliminating idle gaps between waves.
- **Programmatic Fan-Out (`run_workflow`):** Repetitive multi-file or multi-corpus verification workloads (torture-corpus replay, multi-metric PDQ audits, cross-package boundary & tolerance sweeps, and multi-angle PR reviews) may be executed via Python `run_workflow` scripts (`parallel` / `pipeline` / `phase`) when orchestration is data-driven rather than conversational.

---

## Consequences

- **Positive:**
  - Unlocks 3–5× throughput across `M3.2`–`M7.3` with mathematically zero merge conflicts between parallel tracks and zero interference with in-flight `packages/app` UI slices (such as `M3.1c-2`).
  - Preserves every ADR 004, ADR 009, and ADR 011 invariant: strict headless separation across all 6 domain packages, 40–65% / 70% context budget per track, and full CI verification on every merged PR.
  - Eliminates shared-file merge-conflict churn on `CURRENT-STATE.md`, `SCORECARD.md`, `active-session.md`, and barrel `index.ts` files.
- **Trade-offs & Discipline Required:**
  - Every wave requires an upfront `WAVE-N-MANIFEST.md` ownership audit before launching builders.
  - Post-wave barrel re-exports (`src/index.ts`), `CURRENT-STATE.md`, and `SCORECARD.md` refreshes are consolidated into a short Coordinator merge-close pass rather than bundled inside individual builder PRs.
