# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 5 Planned & Seam-Prepped 100% GREEN** — PR #57 `aa36adb` `docs/plan-wave-5` + PR #58 `d56dc2e` `chore/wave-5-seam-prep`, `563/563` Vitest, `18/18` Playwright E2E, `P-18` **`0.430 MB` / `430,429 B` JS (`69.6 KB` headroom, strictly 3 `.js` assets)** / `4.620 MB` WASM, `P-07 = 462.196 ms <= 500 ms` PASS, `P-02 = 138.655 ms <= 800 ms` PASS, `dist/sw.js` `2,315 B < 5 KB`) | **Base `main`:** clean `main` at `d56dc2e` + Wave 5 Plan Close-Out commit | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Wave 5 Execution — Mode A Native Mega-Swarm** (`M5.2-MATES`, `M5.3-SHEET-HLR`, `W5-UI` -> Closes Milestone 5 `100%`!)

Wave 5 Planning (`docs/plan-wave-5`, PR #57 `aa36adb`) and Pre-Wave 5 Seam Prep (`chore/wave-5-seam-prep`, PR #58 `d56dc2e`) are **100% merged green on `main`** with all 3 additive `BRepKernel` ports (`getMinimumDistance`, `measureOverlapVolume`, `projectShapeHlr`), `"./sketch-spline"`, `occtWasmBrowserOptimizePlugin()` (`430,429 B <= 430,500 B` App JS), and the 100% main-thread `@sjcad/kernel` root-barrel lock active.

Act as the **Wave 5 Execution Coordinator** using the **Founding Fathers Engineering Corps** (`.agents/agents/`, `.agents/rules/05-swarm-preference.md`, ADR `012`, ADR `015`, and `docs/prompts/waves/wave-5/WAVE-5-MANIFEST.md`):

1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md` (absorb any `Pending Injected Notes`), `docs/decisions/015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md`, and `docs/prompts/waves/wave-5/WAVE-5-MANIFEST.md`.
2. **Launch Mode A Native Mega-Swarm (3 Disjoint Continental Army Worktrees in Parallel):**
   - Load `swarm_pane`, set Swarm title `"Wave 5: M5.2 Mates/Clash, M5.3 Sheet Metal/HLR & W5-UI"`, and populate `.system_generated/swarm/plan.json`.
   - Spawn 3 Continental Army builder workers (`workspace: "share"`, branched cleanly off `main`, zero cross-track runtime coupling, strict `∩ = ∅` Disjoint File Ownership Matrix per `WAVE-5-MANIFEST.md` §3):
     - **`washington-track-a`** (`feat/wave-5-track-a`) -> `docs/prompts/waves/wave-5/track-a-m5-2-mates-and-interference.md` (`M5.2-MATES`: 19-mate active-set `SE(3)` solver `A-01`/`A-02` + 3-stage exact B-Rep interference `A-05`/`P-15 <= 10 s`/`P-12 <= 2.5 GB`/`P-13 = 0` -> unblocks **`MG-2` core**; headless, `+0 B` JS).
     - **`washington-track-b`** (`feat/wave-5-track-b`) -> `docs/prompts/waves/wave-5/track-b-m5-3-sheet-metal-hlr-machinery.md` (`M5.3-SHEET-HLR`: dual 3D/2D parametric sheet metal `U-07` -> unblocks **`MG-1`**, analytic `libTKHLR.a` 3rd/1st-angle HLR 2D DXF/SVG `D-01 <= 1e-4 mm` [`D-02` `DECLARED-GAP`], ISO fasteners/bearings/structural profiles, and Bridgeport Series I DRO / AP242 `MachiningSetupPackage` `OR-04` -> completes **`MG-3`**; headless, `+0 B` JS).
     - **`washington-track-c`** (`feat/wave-5-track-c`) -> `docs/prompts/waves/wave-5/track-c-w5-ui-assembly-sketch-spline.md` (`W5-UI`: sole `packages/app/**` & `docs/handson/**` owner — `M5.1` Assembly Tree/BOM/Mass/XCAF UI, `M4.1` 2D Sketch Spline/`G2` UI via `@sjcad/kernel/sketch-spline`, `M3.4c` widened Extrude/Sweep PMs, `OR-03`/`OR-04` shop wiring, **`P-18 <= 450,000 B` App JS**, `E-01`/`E-05`/`P-17 = 0`, and mandatory ADR `013` Layer 2 script `09-w5-assembly-spline-extents` keeping `01`–`08` goldens byte-identical).
3. **Independent `@jay` (`jay-verifier`) Certification & Strict Merge Order (`A -> B -> C -> chore/wave-5-close`):**
   - Spawn `jay-verifier` (`workspace: "inherit"`) to independently enforce Layer 1 (`npm run verify`), Track C Layer 2 (`01`–`09` desktop visual QA, `01`–`08` byte-identical, `P-18 <= 450,000 B`), Track A desktop `P-15 <= 10,000 ms` + `P-12 <= 2.5 GB` + `P-13 = 0`, strict `git diff` Disjoint Ownership audit, and Layer 3 GitHub Actions CI before merging each PR in exact Manifest order: **Merge 1 Track A -> Merge 2 Track B -> Merge 3 Track C**.
   - **Merge 4 — Coordinator Wave-5 Close (`chore/wave-5-close`):** Wire Coordinator-only root barrels (`packages/assembly/src/index.ts`, `packages/kernel/src/index.ts`, `packages/interchange/src/{2d,3d,}/index.ts`), dynamically wire `runM52InterferenceBenchmarks()` into `packages/kernel/scripts/run-benchmarks.mjs`, run full `npm run verify` + `npm run test:coverage` + desktop `npm run bench -- --check-regression` + Layer 2 `01`–`09`, refresh `SCORECARD.md`, `MASTER-ROADMAP.md` (marking **Milestone 5 `100%` complete** -> `MG-1`, `MG-2` core, `MG-3`!), `CURRENT-STATE.md`, `INBOX.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 6 Planning (`M6.1`–`M6.2` Horology & `W6-UI`)**.
4. **70% Context Ceiling:** Never exceed 70% context; checkpoint cleanly if any track or close-out needs a dedicated follow-up session (preserving `B1`/`B2` and `W5-UI-a`/`W5-UI-b` checkpoint valves).
