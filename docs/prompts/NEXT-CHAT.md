# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 4 100% MERGED GREEN & CLOSED** — PRs #52–#56, `557/557` Vitest, `18/18` Playwright E2E, `42/42` Layer 2 `01`–`08` PASS under COOP/COEP, `P-18` `0.456 MB` JS / `4.620 MB` WASM, Scorecard **`78/112` measured / `56/79` Parity / `21/25` Lead / `0` Failed**, **`P-07 = 453.375 ms <= 500 ms` PASS** lifting ADR `013` §7.1 waiver, Milestone 4 `100%`, `M5.1` complete -> **`MG-5` unblocked!**) | **Base `main`:** clean `main` after Wave 4 Close PR #56 | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Wave 5 Planning (`docs/plan-wave-5`) + Pre-Wave 5 Seam Prep** (`M5.2` 3D Mates/Interference, `M5.3` Sheet Metal/HLR/CNC Handoff & Wave 5 Assembly/Sketch-Spline UI)

Wave 4 is **100% merged green and closed on `main`** (`INFRA-WASM-1`, `M5.1-ASM`, `M4-UI-2`, and `chore/wave-4-close`), permanently lifting the ADR `013` §7.1 `P-07` waiver (`453.375 ms <= 500 ms`), closing Milestone 4 (`100%`), and unblocking **`MG-5`**.

Act as the **Wave 5 Planning Coordinator** using the **Founding Fathers Engineering Corps** (`.agents/agents/`, `.agents/rules/05-swarm-preference.md`, ADR `012`, and `.agents/skills/prompt-optimization/SKILL.md`):

1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/decisions/007-horology-and-assemblies.md`, `docs/decisions/008-manufacturing-and-cam.md`, `docs/decisions/014-custom-occt-wasm-and-wave-4-architecture.md`, `docs/benchmarks/SCORECARD.md`, and `docs/handoffs/sessions/2026-11-26-wave-4-close.md`.
2. **Parallel Research & Systems/Hardware Audit (Read-Only):**
   - **`@franklin` (`franklin`):** Author `docs/research/R8-m5-2-mates-m5-3-sheet-metal-hlr.md` covering:
     1. **`M5.2` 3D Mates, Joints & B-Rep Interference (`A-01`, `A-02`, `A-05`, `P-15`, `G-07`):** `SE(3)` Lie-algebra Gauss-Newton / LM mate solver across all 11 core mates + `G-07` (`tangent`, `rigid`/`lock`, `planar`, `ball`, `pin-slot`, `limits`, `rack-pinion`, `screw`) reusing `@sjcad/assembly` `se3.ts`/`mate-residuals.ts`/`AssemblyDocument`, plus AABB broad-phase + exact `locateShape()` B-Rep clash/clearance engine (`<= 1e-6 mm` / `1e-6 rad`, `P-15` 500-part clash timing under Stage 2 `-pthread` WASM) -> unblocks **`MG-2`** core.
     2. **`M5.3` Industrial Machinery Toolkits, Sheet Metal & HLR 2D Projections (`U-07`, `D-01`, `OR-04`):** Sheet-metal bend allowance / K-factor / relief / flat-pattern unfolding (`U-07`), empirical audit of retained `libTKHLR.a` (`occt.projectEdges` / `BRepKernel` HLR seam) for exact orthographic HLR 2D DXF/SVG projections (`D-01 <= 1e-4 mm`; `D-02` stays `DECLARED-GAP`), standard fastener/bearing/profile library, and AP242 STEP + WCS/datum/stock/Bridgeport DRO setup package (`OR-04`) -> unblocks **`MG-1`** & completes **`MG-3`**.
   - **`@hamilton` (`hamilton`):** Author `docs/analysis/A1-wave-5-compute-bundle-and-shop-readiness.md` auditing:
     1. **Software/Compute (`P-18` JS `0.456 MB / 0.500 MB` -> `44.5 KB` headroom):** Exact Brotli reclamation path before Wave 5 UI (`packages/app/src/sketch/**` migration off `@sjcad/kernel` root barrel, `occt-wasm` duplicate worker chunk elimination — notice `occt-wasm-*.js` currently emits 2× `23.6 KB` chunks in `dist/assets/`! — and Worker/main bundle hygiene) plus `2 GiB` linear WASM heap headroom for `P-15` 500-part clash sweeps.
     2. **Physical Shop Hardware (`OWNER-INPUTS.md` / `MEASUREMENT-KIT.md`):** Bridgeport Series I DRO hole-table ergonomics (`OR-04`), sheet-metal bend/K-factor shop tolerances (`MG-1`), and casting shrink/draft defaults (`MG-4`).
3. **Architecture Lock, Disjoint Manifest & Seam Prep (`@adams` + `@jay`):**
   - **`@adams` (`adams`):** Author **`docs/decisions/015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md` (ADR `015`)**, **`docs/prompts/waves/wave-5/WAVE-5-MANIFEST.md`** (with mathematically proven `∩ = ∅` pairwise disjoint ownership across `M5.2`, `M5.3`, and Wave 5 UI: Assembly Tree/BOM/Mates + 2D Sketcher Spline/`G2` + widened Extrude/Sweep UI + `P-18` JS reclamation), and Gemini-optimized Track Briefs sized strictly within `40–65%` context (`70%` hard handoff ceiling).
   - **`@jay` (`jay`):** Audit `R8`, `A1`, ADR `015`, `WAVE-5-MANIFEST.md`, and all Wave 5 Track Briefs for zero file overlap (`∩ = ∅`), zero weakened tolerances, `P-18` headroom proof, and `01`–`08` golden lock before merging `docs/plan-wave-5`.
   - Land any small Pre-Wave 5 Seam Prep PR (`chore/wave-5-seam-prep`, e.g., HLR `projectEdges` port hook on `BRepKernel`/`OcctWasmBRepKernel` or `occt-wasm` Vite chunk dedup if needed) verified green on `main`, update `CURRENT-STATE.md` + `docs/handoffs/sessions/<YYYY-MM-DD>-plan-wave-5.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 5 Execution**.
   - **70% Context Ceiling:** Never exceed 70% context; checkpoint cleanly if needed.
