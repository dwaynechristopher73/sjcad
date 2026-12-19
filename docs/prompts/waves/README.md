# SJ Cad — Multi-Team Wave Mode Operator Playbook (ADR 012)

> **Purpose:** Run 2–5 bounded, pairwise-disjoint engineering tracks in parallel with zero merge conflicts, strict headless boundaries, and full ADR `009` / `011` verification — while keeping every track strictly inside the **40–65% target / 70% hard context ceiling**.

---

## Pre-Launch Checklist (Before Any Wave Starts)
1. Confirm `main` is green on GitHub Actions CI (`git fetch origin && git status`).
2. Confirm `docs/prompts/waves/wave-N/WAVE-N-MANIFEST.md` exists and proves **zero overlapping file paths** across all tracks (including `package-lock.json`, shared barrel `src/index.ts` files, and `packages/app/**`).
3. Confirm every track brief follows `.agents/skills/prompt-optimization/SKILL.md` (context-first, explicit File Ownership allowlist + Forbidden Shared Files list, concrete spec, non-goals, verification commands, and 3 binary pass/fail DoD checks).

---

## Mode A: One Mega-Swarm (`/teamwork` + `/goal`)

Use **Mode A** when you want a single Antigravity Coordinator chat to orchestrate all wave tracks autonomously on the Swarm board (ideal for overnight or hands-free runs with `/goal`).

### How It Runs
1. Open one fresh chat on verified green `main` and activate `/teamwork` (optionally `/goal` for uninterrupted completion).
2. Paste a Coordinator prompt pointing to `docs/prompts/waves/wave-N/WAVE-N-MANIFEST.md`:
   - Coordinator reads `NORTH-STAR.md`, `CURRENT-STATE.md`, and `WAVE-N-MANIFEST.md`.
   - Coordinator spawns **Washington's Continental Army** — one named builder worker per track with **`workspace: "share"`** (e.g., `washington-track-a`, `washington-track-b`, ..., `washington-track-e`, trained per `.agents/agents/continental-builder.md`) so each worker gets an isolated Git worktree and branch (`feat/wave-N-track-a`, etc.).
   - **Mandatory:** Attach **`hamilton-analyst`** (`@hamilton`, `workspace: "inherit"`) alongside **`jay-verifier`** (`@jay`, `workspace: "inherit"`) on every geometry, export, CAM, and UI Wave to enforce Pillar 3 **End-User Metrology, Sub-Unit Accuracy & 3D-Print/CNC/Laser Conversion Sign-Off** (`METROLOGY & CONVERSION CERTIFIED PASS`), in addition to monitoring `P-18` bundle budgets, WASM/GPU profiling, and shop-hardware DFM constraints.
   - Each worker executes only its `track-*.md` brief, runs local verification (`npm run typecheck && npm run lint && npm run test:unit`), commits cleanly, writes `docs/handoffs/sessions/<YYYY-MM-DD>-wave-N-track-<letter>.md`, and reports branch + SHA + measured dimensional/conversion deltas to **`@jay`**, **`@hamilton`**, and `@coordinator`.
   - Coordinator runs independent **`jay-verifier`** (boundary tests, file-ownership compliance `git diff --name-only main..HEAD`, test counts, ADR `009`/`011`/`013` 3-layer QA) **AND** **`hamilton-analyst`** (sub-unit accuracy down to the active profile floor, UI-to-kernel-to-export parity, and 1:1 physical conversion fidelity across `STL`/`3MF`, `STEP`/DRO/G-code, and `SVG`/`DXF`/`HPGL`).
   - Coordinator runs the **Merge-Queue & Coordinator Protocol** below only after both `@jay` (`CERTIFIED PASS`) and `@hamilton` (`METROLOGY & CONVERSION CERTIFIED PASS`) clear each geometry, export, CAM, or UI track.

### Sample Mega-Swarm Launch Prompt
```markdown
Read `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, and `docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`.
Act as the Wave 1 Mega-Swarm Coordinator (ADR 012) off verified green `main` (`<BASE_MAIN_SHA>`):
1. Spawn 5 disjoint Continental Army builder workers (`washington-track-a` through `washington-track-e`), each in `workspace: "share"`, assigned verbatim to its corresponding brief in `docs/prompts/waves/wave-1/track-*.md`, alongside mandatory `hamilton-analyst` (`@hamilton`) and `jay-verifier` (`@jay`) on `workspace: "inherit"`.
2. Enforce the Disjoint File Ownership Matrix and Coordinator-Only Shared State Rule (no builder edits `CURRENT-STATE.md`, `SCORECARD.md`, `active-session.md`, `NORTH-STAR.md`, or unassigned root `src/index.ts` files).
3. Keep every worker at <= 70% context; if any worker nears 70%, commit clean compiling WIP + track handoff report and stop cleanly.
4. Require dual sign-off before merge: `jay-verifier` (`@jay`) audits diffs, file boundaries, `npm run verify`, and ADR 009/011/013 gates (`CERTIFIED PASS`) AND `hamilton-analyst` (`@hamilton`) certifies Pillar 3 end-user sub-unit accuracy and 1:1 physical conversion fidelity (`METROLOGY & CONVERSION CERTIFIED PASS`); merge CI-green branches in manifest order, wire shared barrel re-exports, refresh `CURRENT-STATE.md` + `SCORECARD.md`, and emit the next-wave prompt.
```

---

## Mode B: 3–5 Parallel Antigravity Chats with `npm run wave:worktrees`

Use **Mode B** when you want maximum context isolation, direct visual control per track, or staggered launches across separate Antigravity windows/chats.

### 1. Provision Isolated Sibling Worktrees (Run Once from Primary Repo)
```bash
# Create isolated sibling worktrees (../sjcad-wave-1-track-a, etc.) branched cleanly off main:
npm run wave:worktrees create wave-1 track-a --base main
npm run wave:worktrees create wave-1 track-b --base main
npm run wave:worktrees create wave-1 track-c --base main
npm run wave:worktrees create wave-1 track-d --base main
npm run wave:worktrees create wave-1 track-e --base main

# Inspect active worktrees and clean/dirty status at any time:
npm run wave:worktrees list
npm run wave:worktrees status
```

### 2. Launch One Chat Per Worktree
Open each sibling folder (`../sjcad-wave-1-track-a`, etc.) in its own Antigravity chat and paste a compact launch prompt:
```markdown
Read `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`, and execute `docs/prompts/waves/wave-1/track-a-m3-2-interchange-2d.md` on branch `feat/wave-1-track-a` inside this worktree (`../sjcad-wave-1-track-a`).
Stay strictly inside your File Ownership allowlist, do not edit Coordinator-only shared state files, keep context <= 70%, run full verification, write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-1-track-a.md`, and commit cleanly.
```

### 3. Clean Up Worktrees After PRs Merge
```bash
# Safe removal (refuses dirty trees unless --force is passed explicitly):
npm run wave:worktrees remove wave-1 track-a
npm run wave:worktrees remove wave-1 track-b
npm run wave:worktrees remove wave-1 track-c
npm run wave:worktrees remove wave-1 track-d
npm run wave:worktrees remove wave-1 track-e
```

---

## Merge-Queue & Coordinator Protocol (Sole Shared-State Owner)

Builder tracks **never** edit shared state files. Once tracks finish and push their branches (`feat/wave-N-track-*`), one **Merge / Release Coordinator** session executes this deterministic sequence:

1. **Dual Certification & Ownership Audit (`@jay` + `@hamilton`):** For every track PR, verify:
   - `git diff --name-only main..HEAD` contains **zero** files outside that track's manifest allowlist + its own `docs/handoffs/sessions/<YYYY-MM-DD>-wave-N-track-<letter>.md`.
   - `git diff main..HEAD -- docs/architecture/NORTH-STAR.md` is **empty**.
   - GitHub Actions CI (`typecheck` across all 7 packages, `lint`, `test:unit` across all 7 packages, `build`, `check:bundle` `P-18`, Playwright `test:e2e`) is **green** and `@jay` issued **`CERTIFIED PASS`**.
   - On every geometry, export, CAM, or UI track, `@hamilton` issued **`METROLOGY & CONVERSION CERTIFIED PASS`** (sub-unit dimensional accuracy, UI-to-kernel-to-export parity, and 1:1 conversion fidelity for 3D print, CNC, laser, plotter, and die files).
2. **Ordered Merge:** Merge green PRs into `main` in the manifest's recommended order (any track touching `package-lock.json` merges first so subsequent tracks rebase cleanly if needed).
3. **Post-Wave Integration Commit (Coordinator-Only):** On a short integration PR (`chore/wave-N-close` inside isolated `/tmp/sjcad-wN-close`) off updated `main`:
   - Wire shared root barrel exports (`packages/interchange/src/index.ts`, `packages/kernel/src/index.ts`) for newly landed track modules (if not already integrated in a sequential sole-integrator Track C).
   - Uniformly bump the release version across root `package.json`, `package-lock.json`, and all 7 workspace `package.json` files (`9` files, `+17/-17`).
   - Run uncontended `npm run verify`, `npm run manual:audit && npm run manual:build`, `npm run test:coverage`, fresh cached corpora replay, Layer 2 `npm run test:handson`, live CI `Q-01` & 3-OS `E-02` ingestion, and `npm run bench -- --check-regression --use-cached-corpora-summary` (generating real-run `docs/benchmarks/results/<YYYY-MM-DD>-<sha>-desktop.json` and updating `docs/benchmarks/SCORECARD.md`).
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `CHANGELOG.md`, `README.md`, and `docs/USER-GUIDE.md` with verified commit SHAs, CI run URLs, and test/metric counts.
   - Advance `docs/prompts/NEXT-CHAT.md` to plan Wave `N+1` (latest completed wave: **Wave 35 `v1.24.0`**, `127`-shard `Q-01` `57.28%` combined [`115,291` mutants, `@sjcad/assembly 73.98%` `+2.50 pp`, `@sjcad/cam 54.48%` passing new `51%` floor, global max shard `cam-backplot-b 27.38 min`], `Q-04 = 9.91 s` cold / `9.87 s` warm across `12` groups, `P-18 = 488,477 B` Stretch, `P-01 = 360.885 ms` bench / `350.835 ms` `auto` Stretch).

---

## Pipelined Wave Cadence & `run_workflow` Fan-Out Recipes

### Pipelined Research & Wave `N+1` Planning
While Washington's Army builds Wave `N`, run a separate `@franklin` / `@hamilton` / `@adams` chat on a read-only or docs-only worktree (`npm run wave:worktrees create wave-2 adams`) to author `docs/research/`, `docs/analysis/`, and `docs/prompts/waves/wave-2/` manifests so Wave `N+1` launches immediately when Wave `N` closes.

### Programmatic `run_workflow` Fan-Out Recipes
Use Antigravity's `run_workflow` Python orchestration tool (see `.agents/skills` / `run-workflow` skill) when work is data-parallel rather than conversational:

1. **Torture Corpus & PDQ Sharding (`INFRA-BENCH-2`):** Fan out `parallel(...)` workers over pinned corpus shards (Fusion 360 Gallery batches, NIST CTC/FTC/STC models, ABC STEP subsets), collect structured JSON failure diagnostics, and aggregate one deterministic summary report without bloating any single agent's context window.
2. **Multi-Angle Pre-Merge Verification Audit:** Run a 4-way `parallel(...)` audit over a Wave's combined diff: (a) headless boundary & WASM leak check (`boundaries.test.ts` + `P-13`), (b) tolerance & ADR `011` ratchet check (no weakened assertions or skipped tests), (c) file-ownership matrix compliance, and (d) `OWNER-INPUTS.md` `OR-*` acceptance coverage.
3. **Golden-Project Matrix Sweep (`LG-1`–`5`, `MG-1`–`5`, `HG-1`–`3`):** Run a `pipeline(...)` that executes each golden project's headless geometry + exporter check in parallel and emits one consolidated readiness table for `@planner`.
