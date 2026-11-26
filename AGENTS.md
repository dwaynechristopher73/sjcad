# SJ Cad — Autonomous Engineering Context

## Mission
Local-first, browser-based parametric 3D CAD/CAM platform (SolidWorks / Fusion 360 class) built, tested, and iteratively architected by autonomous Gemini sessions for **Leathercraft (Rhino-style surfacing & unrolling)**, **Horology (mechanical watch & perpetual movements)**, and **Industrial Machinery**, with shop-ready output for **laser cutters/plotters** and **multi-axis CNC** machines.

## Canonical Memory Layout (Read First Every Session)
- `docs/architecture/NORTH-STAR.md` — **Immutable** product vision, precision profiles (`horology`/`machining`/`leather`), manufacturing tiers, and invariants
- `docs/roadmap/MASTER-ROADMAP.md` — End-to-end research & milestone vertical-slice roadmap
- `docs/decisions/` — Architecture Decision Records (ADRs) for every major technical choice (including ADR `012` Multi-Team Wave Architecture)
- `docs/research/` — Durable deep-dive technical specifications authored by `@researcher`
- `docs/handoffs/CURRENT-STATE.md` — Active milestone, last green commit, test counts, and next chunk
- `docs/handoffs/sessions/` — Per-session handoff reports reviewed by `@planner`
- `docs/prompts/` — Master role prompts, **`NEXT-CHAT.md` (Single Canonical Next-Chat Pointer)**, **`INBOX.md` (Side-Track Injection Inbox)**, `active-session.md` (Single-Slice Mode), and `waves/wave-N/` (Multi-Team Wave Mode manifests & track briefs)

## Modular Workspace Topology (ADR 012)
- **6 Headless Domain Packages** (100% DOM/Three.js/WebGL-free; audited by `packages/kernel/tests/boundaries.test.ts`; only `packages/kernel/src/adapter/occt-wasm-kernel.ts` may import `occt-wasm`):
  - `packages/kernel` (`@sjcad/kernel`) — Core B-Rep port & `occt-wasm` adapter, `DocumentSession`, `FeatureExtensionRegistry`, precision profiles, 2D sketcher & solver, persistent topology, benchmark harness
  - `packages/interchange` (`@sjcad/interchange`) — Tier-1 2D/3D production interchange (SVG, DXF, HPGL, CAx-IF STEP, STL/3MF, setup sheets)
  - `packages/leather` (`@sjcad/leather`) — Unrolling/flattening, stitch lines, belts/wallets/straps, hide library, 2D nesting
  - `packages/horology` (`@sjcad/horology`) — Epicycloidal/involute watch gears, ISO 286 limits/fits, tolerance stack-up, escapements
  - `packages/assembly` (`@sjcad/assembly`) — Multi-body instance DAG, `SE(3)` mate solver, BOM, interference math
  - `packages/cam` (`@sjcad/cam`) — Tier-2 2.5D/3/4/5-axis toolpaths, stock/collision sim, post-processors
- **1 Browser Workbench App:** `packages/app` (`@sjcad/app`) — UI, Web Worker bridge, Three.js viewport, PropertyManagers, SVG sketch overlay, autosave/PWA.

## Autonomous Cycle, Swarm Roster & Multi-Team Wave Mode (ADR 012)
- **Project Subagents (`.agents/agents/`):**
  - `@researcher` (`researcher.md`) — Deep-dive kernel/algorithm/CAM research specs in `docs/research/`.
  - `@planner` (`planner.md`) — **Lead Architect & Planner**: audits completed slices, maintains ADRs (`docs/decisions/`) and roadmap, and authors bounded briefs in `docs/prompts/active-session.md` (Single-Slice Mode) or `docs/prompts/waves/wave-N/` (Multi-Team Wave Mode).
  - `@builder` (`builder.md`) — **Coder / Builder**: implements bounded vertical slices or wave tracks with strict disjoint file ownership and invariants.
  - `@verifier` (`verifier.md`) — Independent ADR 009 3-layer QA auditor certifying PR readiness.
- **Swarm-First Convention (`.agents/rules/05-swarm-preference.md`):** Default to native Swarm execution whenever work decomposes into 2+ parallel roles or disjoint tracks (Wave Mode Mode A Mega-Swarm, parallel research/planning, or build + independent `@verifier`). Spawn named role workers directly onto the Swarm board (`architect-planner`, parallel disjoint-file `builder-*` coders in `workspace: "share"` worktrees, and `verifier`) and populate `.system_generated/swarm/plan.json` so every active role and thread is visible in the Swarm UI alongside the Coordinator.
- **Multi-Team Wave Mode (`docs/prompts/waves/`):** Execute 2–5 pairwise-disjoint tracks concurrently via either a single Mega-Swarm (`workspace: "share"`) or parallel Antigravity chats isolated with `npm run wave:worktrees`.
  - Every wave MUST publish a `WAVE-N-MANIFEST.md` Disjoint File Ownership Matrix before builders start.
  - **Coordinator-Only Shared State Rule:** During parallel waves, builder tracks **NEVER** edit `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/*`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`, or shared package root barrels (`src/index.ts`) unless explicitly assigned; only the Merge/Release Coordinator updates them after PRs pass GitHub Actions CI. Each track writes its own handoff to `docs/handoffs/sessions/<YYYY-MM-DD>-<wave>-<track>.md`.
1. **Session Startup:** Read `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, and either `docs/prompts/active-session.md` (Single-Slice Mode) or the assigned `docs/prompts/waves/wave-N/WAVE-N-MANIFEST.md` + `track-*.md` (Wave Mode).
2. **Research Before Architecture:** Delegate technical deep dives to `@researcher` and persist specs in `docs/research/`. Log every major decision as an ADR in `docs/decisions/` before implementing.
3. **Planner-Gated Prompts:** `@planner` reviews `docs/research/` and session reports in `docs/handoffs/sessions/`, then generates Gemini-optimized briefs following `.agents/skills/prompt-optimization/SKILL.md`.
4. **Strict Headless Kernel Separation:** Keep all 6 headless domain packages 100% free of DOM/Three.js/browser-storage imports with off-thread Web Worker execution in `@sjcad/app`.
5. **Zero-Compaction Context Ceiling:** Target 40–65% context per coding session or wave track; trigger a clean checkpoint handoff at **70% max context** (`docs/handoffs/SESSION-REPORT-TEMPLATE.md`) instead of compacting.
6. **Branch-per-Slice / Track & Verification Gate:** Implement each slice on `feat/<milestone>-<slice>` (or `feat/<wave>-<track>`). No slice or track is done until `@verifier` confirms `npm run verify` (TypeScript typecheck across all 7 packages, Vitest across all 6 headless packages, Vite production build, bundle gate, Playwright E2E) and GitHub Actions CI pass with zero regressions, zero skipped tests, and zero weakened tolerances.
