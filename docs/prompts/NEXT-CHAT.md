# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 3 Execution + Close 100% MERGED GREEN** — **Milestone 3 `100%` & Milestone 4 Core `100%` CLOSED**, Scorecard **`73/112` measured / `51/79` Parity / `21/25` Lead**) | **Base `main`:** clean `main` after `chore/wave-3-close` | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: Execute **Wave 4 Planning & Feasibility Research** (`INFRA-WASM-1` `P-07 <= 500 ms` + `M5.1` Assemblies + `M3.4c`/`M4.1`/`M4.4` Workbench UI Integration)

Wave 3 Tracks A–D (PRs #45–#48, merged onto `main` `857bee0` with zero merge conflicts) and `chore/wave-3-close` are **100% merged green**, closing **Milestone 3** (`F-01 = 100%`) and **Milestone 4 Core** (`M4.1` NURBS surfacing `U-01`/`U-02`/`S-02`/`S-03`, `M4.2` unroll/squish, `M4.3` leathercraft & hide nesting, `M4.4` HPGL/knife kinematics `X-14`/`C-10`, and `M4-UI` + `07-m4-studio-params-export` `37/37 PASS`). Combined baseline: **`530/530`** Vitest, **`15/15`** Playwright E2E, **`37/37`** Layer 2 hands-on, **`P-18 = 0.421 MB` JS / `4.739 MB` WASM**, **`73/112` measured (`51/79` Parity, `21/25` Lead)**, **`0` non-waived `MUST-MATCH` failures**.

Act as the **Wave 4 Planning Coordinator** using **Native Swarm Mode** (per `.agents/rules/05-swarm-preference.md`, ADR `012`, `.agents/skills/prompt-optimization/SKILL.md`, & `swarm_pane` skill) on branch `docs/plan-wave-4`:

1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/handoffs/sessions/2026-11-26-wave-3-close.md`, `docs/handoffs/sessions/2026-11-26-wave-3-track-{a,b,c,d}.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/012-multi-team-wave-architecture.md`, `docs/decisions/013-test-strength-gates.md`, and `/home/dac/.gemini/antigravity/builtin/skills/swarm_pane/SKILL.md`.
2. **Spawn Parallel Research, Planning & Independent Plan-Audit Swarm:**
   - **`researcher-wasm` (`workspace: "inherit"`):** Research & lock the concrete engineering plan / ADR for **`INFRA-WASM-1`**:
     - Verify reproducible build toolchain / pinned Emscripten & OCCT strategy for custom `occt-wasm` enabling `BOPAlgo_Options::SetUseOBB(Standard_True)` and evaluating `wasm32` pthreads (`SetRunParallel` under COOP/COEP vs single-threaded OBB speedup) to bring **`P-07 <= 500 ms` med** (currently `1,050.99 ms` on stock `occt-wasm@5.18.1`) while staying within `P-18 <= 5.0 MB` WASM Brotli (currently `4.739 MB`, `261 KB` headroom).
     - Incorporate the two Wave 3 Track B upstream `occt-wasm@5.18.1` findings (`surfaceCurvature` field permutation & `fillSurface` `"G2"` enum mapping) plus the `XCAFDoc_DimTolTool` (`X-04`) spike scope.
     - Determine whether `INFRA-WASM-1` should run as an isolated serialized pre-wave/track or parallel build-pipeline track with zero breakage to `@sjcad/kernel` tests.
   - **`architect-planner` (`workspace: "share"` on `docs/plan-wave-4`):** Author `docs/prompts/waves/wave-4/WAVE-4-MANIFEST.md` (mathematically proving Disjoint File Ownership `∩ = ∅`, single UI-touching track rule, and exact merge order) plus Gemini-calibrated Track Briefs for:
     - **`INFRA-WASM-1`:** Custom `occt-wasm` build & `P-07 <= 500 ms` remediation (blocking `M5.1` exit gate per ADR `013` §7.1).
     - **`M5.1` Assemblies Core & XCAF Hierarchy:** `@sjcad/assembly` multi-body instance DAG, `located()` transforms, BOM extraction, parallel-axis mass/CoM/inertia rollups (`A-06`), `@sjcad/interchange` XCAF STEP AP242 assembly hierarchy round-trip (`A-07`), and `500`-part real instanced assembly benchmark (`A-03`, `P-10`, `P-12`, `P-14`) unblocking **`MG-5`** (Voron 2.4).
     - **`M4/M3.4c` Workbench UI Integration (`@sjcad/app` — sole UI-touching track):** Wire PropertyManagers & viewport overlays for `M3.4c-DOC` (`Hole`/`Draft`/`Rib`/`Split`/`Scale`/`Move-Copy`), `M4.1` NURBS surfacing + 5 analysis overlays (Zebra, Curvature, Comb, `OR-03` Draft Map, Deviation) + 2D Sketch Splines/`G2`, `M4.4` HPGL/PLT export, and `M5.1` `THREE.InstancedMesh` assembly viewport prep — with an explicit **`P-18` JS Brotli budget strategy** (`<= 0.500 MB`; currently `0.421 MB` with `79.0 KB` headroom — verify Rollup/Vite dynamic chunking or tight lazy modules so `P-18` stays green) and ADR `013` Layer 2 visual script `08-*` (`01`–`07` goldens byte-identical).
     - Check whether any tiny Pre-Wave 4 seam prep PR is needed (like Wave 3's PR #44) so all Wave 4 builders branch cleanly on Turn 1.
   - **`plan-verifier` (`workspace: "inherit"`):** Independently audit `WAVE-4-MANIFEST.md`, any new ADR, and every Wave 4 Track Brief for: (1) mathematical `∩ = ∅` disjoint file ownership across all tracks, (2) zero cross-track runtime/type coupling, (3) `P-18` JS & WASM budget feasibility, (4) ADR `009`/`011`/`012`/`013` compliance & Zero-Fabrication invariants, and (5) strict scope sizing (40–65% context per track).
3. **Merge & Canonical Stream Advance:**
   - Run `npm run verify`, open PR on `docs/plan-wave-4`, confirm GitHub Actions CI green + `plan-verifier` `PASS`, merge to `main`, execute any tiny Pre-Wave 4 seam prep PR if required, write `docs/handoffs/sessions/<YYYY-MM-DD>-plan-wave-4.md`, update `docs/handoffs/CURRENT-STATE.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 4 Execution**.
   - **70% Context Ceiling:** Never exceed 70% context; checkpoint cleanly if needed.
