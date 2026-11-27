# SJ Cad — Autonomous Engineering Context

## Mission
Local-first, browser-based parametric 3D CAD/CAM platform (SolidWorks / Fusion 360 class) built, tested, and iteratively architected by autonomous Gemini sessions for **Leathercraft (Rhino-style surfacing & unrolling)**, **Horology (mechanical watch & perpetual movements)**, and **Industrial Machinery**, with shop-ready output for **laser cutters/plotters** and **multi-axis CNC** machines.

## Canonical Memory Layout (Read First Every Session)
- `docs/architecture/NORTH-STAR.md` — **Immutable** product vision, precision profiles (`horology`/`machining`/`leather`), manufacturing tiers, and invariants
- `docs/roadmap/MASTER-ROADMAP.md` — End-to-end research & milestone vertical-slice roadmap
- `docs/decisions/` — Architecture Decision Records (ADRs) for every major technical choice (including ADR `012` Multi-Team Wave Architecture)
- `docs/research/` — Durable deep-dive technical specifications authored by `@franklin` (`researcher`)
- `docs/analysis/` — Durable software/compute & physical shop hardware analyses authored by `@hamilton` (`analyst`)
- `docs/handoffs/CURRENT-STATE.md` — Active milestone, last green commit, test counts, and next chunk
- `docs/handoffs/sessions/` — Per-session handoff reports reviewed by `@adams` (`planner`)
- `docs/prompts/` — Master role prompts (`01-researcher-master.md` .. `04-hamilton-analyst-master.md`), **`NEXT-CHAT.md` (Single Canonical Next-Chat Pointer)**, **`INBOX.md` (Side-Track Injection Inbox)**, `active-session.md` (Single-Slice Mode), and `waves/wave-N/` (Multi-Team Wave Mode manifests & track briefs)

## Modular Workspace Topology (ADR 012)
- **6 Headless Domain Packages** (100% DOM/Three.js/WebGL-free; audited by `packages/kernel/tests/boundaries.test.ts`; only `packages/kernel/src/adapter/occt-wasm-kernel.ts` may import `occt-wasm`):
  - `packages/kernel` (`@sjcad/kernel`) — Core B-Rep port & `occt-wasm` adapter, `DocumentSession`, `FeatureExtensionRegistry`, precision profiles, 2D sketcher & solver, persistent topology, benchmark harness
  - `packages/interchange` (`@sjcad/interchange`) — Tier-1 2D/3D production interchange (SVG, DXF, HPGL, CAx-IF STEP, STL/3MF, setup sheets)
  - `packages/leather` (`@sjcad/leather`) — Unrolling/flattening, stitch lines, belts/wallets/straps, hide library, 2D nesting
  - `packages/horology` (`@sjcad/horology`) — Epicycloidal/involute watch gears, ISO 286 limits/fits, tolerance stack-up, escapements
  - `packages/assembly` (`@sjcad/assembly`) — Multi-body instance DAG, `SE(3)` mate solver, BOM, interference math
  - `packages/cam` (`@sjcad/cam`) — Tier-2 2.5D/3/4/5-axis toolpaths, stock/collision sim, post-processors
- **1 Browser Workbench App:** `packages/app` (`@sjcad/app`) — UI, Web Worker bridge, Three.js viewport, PropertyManagers, SVG sketch overlay, autosave/PWA.

## Autonomous Cycle, Founding Fathers Swarm Roster & Multi-Team Wave Mode (ADR 012)
- **Project Subagents (`.agents/agents/`) — Founding Fathers Engineering Corps:**
  - **`@franklin` (`franklin.md`, legacy alias `@researcher`)** — **Benjamin Franklin — Principal CAD/CAM Researcher**: deep-dive kernel, solver, NURBS/unrolling, horology, assembly, and CAM specs in `docs/research/`.
  - **`@hamilton` (`hamilton.md`, role `@analyst`)** — **Alexander Hamilton — Software & Hardware Analyst**: audits browser/WASM/GPU/RAM/bundle/CI systems (`P-01`–`P-18`) AND physical shop manufacturing hardware (`OWNER-INPUTS.md` / `MEASUREMENT-KIT.md`: laser, 20T/40T clicker presses, Cobra Class 4, Bridgeport DRO, DLP resin/casting, CNC, horology tooling) in `docs/analysis/` to advise **Adams**, **Franklin**, and **Washington's Army**.
  - **`@adams` (`adams.md`, legacy alias `@planner`)** — **John Adams — Lead Architect & Planner**: audits completed slices, Franklin's specs, and Hamilton's analyses; maintains ADRs (`docs/decisions/`) and roadmap; authors bounded briefs in `docs/prompts/active-session.md` (Single-Slice Mode) or `docs/prompts/waves/wave-N/` (Multi-Team Wave Mode).
  - **`@washington` (`washington.md`, legacy alias lead `@builder`)** — **George Washington — Field Commander & Lead Builder**: commands full-stack slices and **Washington's Continental Army** across Wave Mode / Swarms, enforcing disjoint ownership and clean merge-queue integration.
  - **`@continental-builder` (`continental-builder.md`, legacy alias worker `@builder`)** — **Continental Army Builder**: bounded track/slice specialist in Washington's Army (`washington-track-a`, `washington-track-b`, ...) executing inside isolated `workspace: "share"` worktrees with strict file ownership and headless invariants.
  - **`@jay` (`jay.md`, legacy alias `@verifier`)** — **John Jay — Chief Justice & Independent QA Verifier**: independently enforces ADR 009/011/012/013 3-layer QA gates and certifies PR merge readiness.
  *(Legacy references to `@researcher`, `@planner`, `@builder`, and `@verifier` in historical ADRs/manifests map directly to `@franklin`, `@adams`, `@washington`/`@continental-builder`, and `@jay`.)*
- **Swarm-First Convention (`.agents/rules/05-swarm-preference.md`):** Default to native Swarm execution whenever work decomposes into 2+ parallel roles or disjoint tracks (Wave Mode Mode A Mega-Swarm, parallel research/analysis/planning, or build + independent `@jay` QA). Spawn named Founding Fathers workers directly onto the Swarm board (`adams-planner`, `franklin-researcher`, `hamilton-analyst`, `washington` / parallel disjoint-file `washington-track-*` coders in `workspace: "share"` worktrees, and `jay-verifier`) and populate `.system_generated/swarm/plan.json` so every active role and thread is visible in the Swarm UI alongside the Coordinator.
- **Multi-Team Wave Mode (`docs/prompts/waves/`):** Execute 2–5 pairwise-disjoint tracks concurrently via either a single Mega-Swarm (`workspace: "share"`) or parallel Antigravity chats isolated with `npm run wave:worktrees`.
  - Every wave MUST publish a `WAVE-N-MANIFEST.md` Disjoint File Ownership Matrix before builders start.
  - **Coordinator-Only Shared State Rule:** During parallel waves, builder tracks **NEVER** edit `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/*`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`, or shared package root barrels (`src/index.ts`) unless explicitly assigned; only the Merge/Release Coordinator updates them after PRs pass GitHub Actions CI. Each track writes its own handoff to `docs/handoffs/sessions/<YYYY-MM-DD>-<wave>-<track>.md`.
1. **Session Startup:** Read `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, and either `docs/prompts/active-session.md` (Single-Slice Mode) or the assigned `docs/prompts/waves/wave-N/WAVE-N-MANIFEST.md` + `track-*.md` (Wave Mode).
2. **Research & Systems/Hardware Analysis Before Architecture:** Delegate technical deep dives to `@franklin` (`docs/research/`) and software/compute + physical shop hardware audits to `@hamilton` (`docs/analysis/`). Log every major decision as an ADR in `docs/decisions/` before implementing.
3. **Planner-Gated Prompts:** `@adams` reviews `docs/research/`, `docs/analysis/`, and session reports in `docs/handoffs/sessions/`, then generates Gemini-optimized briefs following `.agents/skills/prompt-optimization/SKILL.md`.
4. **Strict Headless Kernel Separation:** Keep all 6 headless domain packages 100% free of DOM/Three.js/browser-storage imports with off-thread Web Worker execution in `@sjcad/app`.
5. **Zero-Compaction Context Ceiling:** Target 40–65% context per coding session or wave track; trigger a clean checkpoint handoff at **70% max context** (`docs/handoffs/SESSION-REPORT-TEMPLATE.md`) instead of compacting.
6. **Branch-per-Slice / Track & Verification Gate:** Implement each slice with `@washington` / `@continental-builder` on `feat/<milestone>-<slice>` (or `feat/<wave>-<track>`). No slice or track is done until `@jay` confirms `npm run verify` (TypeScript typecheck across all 7 packages, ESLint, Vitest across all 7 packages, Vite production build, bundle gate, Playwright E2E) and GitHub Actions CI pass with zero regressions, zero skipped tests, and zero weakened tolerances.
