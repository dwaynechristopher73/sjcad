# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 5 & Milestone 5 `100%` COMPLETE GREEN** — PR #59 `4eceee7` Track A, PR #60 `293a1a2` Track B, PR #61 `efc4499` Track C + `chore/wave-5-close` PR #62, **`588/588`** Vitest across `106` files, **`22/22`** Playwright E2E, **`46/46`** Layer 2 `01`–`09` PASS, V8 Coverage **`86.80%`** headless / **`93.21%`** Tier-A, `P-18` **`448,792 B` / `0.449 MB` JS (`51.2 KB` headroom, strictly 3 `.js` assets)** / `4.620 MB` WASM, Scorecard **`83/112` measured**, **Parity `61/79`**, **Lead `21/25`**, **`83/83` PASS**, `P-15 = 45.986 ms`, `P-07 = 461.489 ms`, `U-07 = 1e-12 mm`, `D-01 = 1.01e-7 mm`) | **Base `main`:** clean `main` after PR #62 (`chore/wave-5-close`) | **Sole Writer:** Primary Coordinator / `@adams` (`@planner`) (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: **Wave 6 Planning — Founding Fathers Swarm** (`M6.1`–`M6.2` Horology & `W6-UI` for `M5.2` Mates/Clash + `M5.3` Sheet-Metal/HLR)

Milestone 3 (`100%`), Milestone 4 (`100%`), and **Milestone 5 (`100%`)** are merged green on `main`, unblocking `LG-1`..`LG-5`, `MG-1`, `MG-2` core, `MG-3` (complete), `MG-4`, `MG-5`, and `HG-1`!

Act as the **Wave 6 Planning Coordinator** using the **Founding Fathers Engineering Corps** (`.agents/agents/`, `.agents/rules/05-swarm-preference.md`, ADR `012`, ADR `015`) on branch `docs/plan-wave-6`:

1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/architecture/OWNER-INPUTS.md` (§1, §4 Pre-`M6.1` FH Standards Gate, §5.3 `HG-2`/`HG-3`), `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md` (absorb any `Pending Injected Notes`), `docs/research/R3-horology-and-assemblies.md`, `docs/decisions/007-horology-and-assemblies.md`, `docs/decisions/015-m5-2-mates-m5-3-sheet-metal-and-wave-5-architecture.md`, and `docs/handoffs/sessions/2026-11-27-wave-5-close.md`.
2. **Pre-`M6.1` Horology Standards Gate Check:**
   - Before locking `M6.1` epicycloidal/ogival gear tooth tables (`H-02`), check whether any owner update in `INBOX.md` or `OWNER-INPUTS.md` §4 resolves the `NIHS 20-02` vs `NIHSG 20-30` (`SNG 282030`) / AFNOR `NF S80-525`/`526` question. If still pending, use `ask_question` (per `.agents/rules/02-interactive-questions.md`) ONLY if needed — or design a clean parametric ogival/cycloidal factor-table architecture supporting both public `NIHS 20-02` classical factors and pluggable `NIHSG 20-30` profile tables while keeping `docs/architecture/NORTH-STAR.md` §1 100% immutable!
3. **Launch Founding Fathers Planning Swarm (`swarm_pane` + `.system_generated/swarm/plan.json`):**
   - **`franklin-researcher`** (`workspace: "inherit"`): Author empirical **`docs/research/R9-m6-1-m6-2-horology-gears-tolerances-and-w6-ui.md`** covering:
     - `M6.1` mixed-scale B-Rep precision (`K-07`: `m = 0.05 mm` watch gear & `2,000 mm` panel in one document), exact analytic involute flank math (`H-01 <= 1e-5 mm` across `m = 0.05–10 mm`), epicycloidal/ogival watch wheel & pinion geometry (`H-02`), `m = 0.05 mm` meshing pair STEP round-trip & zero-interference cycle (`H-03`), barrel/arbor/bridge/mainplate generators, and `< 0.020 mm` VDA 4955 sub-threshold export warning (`H-06`) — empirically spiking OCCT B-Rep tolerance behavior at `m = 0.05 mm` in `occt-wasm@5.18.6-sjcad.1`!
     - `M6.2` jewel bearings (press-fit/endshake/sideshake, `0.01 mm` friction-jewel default until per-diameter / `NIHS 04-04` closure), worst-case/RSS/`Cp`/`Cpk` tolerance stack-up (`H-04 <= 1e-9`), normative ISO 286 limits/fits (`H-05`: `H7`, `g6`, `f7`, `p6`, `1–500 mm`, verifying existing `@sjcad/horology` modules from Wave 1 `AOT-MATH-1` so zero work is duplicated!), and micro-fastener/steady-pin patterns completing **`MG-2`** & **`HG-2`**.
     - `W6-UI` architecture consuming merged `main` `M5.2` (`@sjcad/assembly` 19-mate solver + 3-stage B-Rep interference) and `M5.3` (`@sjcad/kernel` sheet metal/machinery + `@sjcad/interchange` analytic HLR 2D projections & `MachiningSetupPackage`) inside `cad.worker.ts` with zero cross-track runtime coupling to Wave 6 Tracks A/B.
   - **`hamilton-analyst`** (`workspace: "inherit"`): Author empirical **`docs/analysis/A2-wave-6-bundle-reclamation-and-horology-readiness.md`** auditing:
     - `P-18` App JS structural headroom (`448,792 B / 500,000 B` = `51.2 KB` remaining entering Wave 6): identify exact repeatable structural savings (e.g., shared PM DOM builders, `three` import pruning, worker code deduplication) so Pre-Wave 6 Seam Prep (if needed) + `W6-UI` lands with comfortable reserve for `M6.3` & Milestone 7 CAM!
     - `m = 0.05 mm` OCCT tessellation/memory/timing budget & horology shop/DLP-casting readiness (`HG-1`–`HG-3`).
   - **`adams-planner`** (`workspace: "inherit"`): Audit `R9` & `A2`, author **`docs/decisions/016-m6-horology-and-wave-6-architecture.md` (ADR `016`)**, **`docs/prompts/waves/wave-6/WAVE-6-MANIFEST.md`** (with mathematically proven `∩ = ∅` Disjoint File Ownership Matrix & zero cross-track runtime coupling), and Gemini-calibrated Track Briefs (`track-a-m6-1-horology-gears.md`, `track-b-m6-2-tolerances-jewels.md`, `track-c-w6-ui-mates-sheet-metal-hlr.md`).
   - **`jay-verifier`** (`workspace: "inherit"`): Independently audit all Wave 6 planning artifacts for disjointness (`∩ = ∅`), zero tolerance weakening, zero `NORTH-STAR.md` drift, honest `TODO-OWNER` / `DECLARED-GAP` accounting, and `npm run verify` + CI green.
4. **Close-Out:** Merge `docs/plan-wave-6` PR (and optional Pre-Wave 6 Seam Prep PR if ADR `016` specifies one), write `docs/handoffs/sessions/<YYYY-MM-DD>-plan-wave-6.md`, update `CURRENT-STATE.md` / `INBOX.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 6 Execution — Mode A Native Mega-Swarm**.
