# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 2 100% MERGED GREEN** on `main` `1fc6c40`, PRs #37–#42) | **Base `main`:** clean `main` (`1fc6c40` + close-out docs commit) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: Plan **Wave 3 Multi-Team Architecture** (`M3.4c-DOC` `F-01` Milestone 3 Close + `M4.1` NURBS Surfacing + `M4.4` Laser/Plotter/HPGL + `M4-UI`)

Wave 2 is 100% complete and merged green on `main` (`1fc6c40`, PR #42 CI Run [`45861740102`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45861740102) `SUCCESS`: `coverage` `3m53s` + `verify` `5m58s`; Scorecard **`68/112` measured**, **Parity `48/79`**, **Lead `19/25`**, `490/490` Vitest, `14/14` Playwright E2E, `32/32` Layer 2 hands-on `01`–`06` PASS, `P-01` `174.7 ms <= 1,000 ms`, `P-18` `0.300 MB` JS).

Act as the **Wave 3 Planning Coordinator** using **native Swarm Mode** (per `.agents/rules/05-swarm-preference.md` & `swarm_pane` skill) off verified green `main` (`1fc6c40`+):

1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/handoffs/sessions/2026-11-26-wave-2-close.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/decisions/006-surfacing-and-leathercraft.md`, `docs/decisions/008-manufacturing-and-cam.md`, `docs/decisions/011-competitive-benchmarks-and-parity-gates.md`, `docs/decisions/012-multi-team-wave-architecture.md`, and `.agents/skills/prompt-optimization/SKILL.md`.
2. **Spawn Wave 3 Planning Swarm (`architect-planner` + `plan-verifier`):**
   - Audit all 5 Wave 2 track handoff reports (`docs/handoffs/sessions/2026-11-26-wave-2-track-{a,b,c,d,e}.md` & `2026-11-26-wave-2-close.md`) and verify live `occt-wasm@5.18.1` bindings in `node_modules/occt-wasm/dist/raw-types.d.ts` for `M4.1` surfacing (`BSplineSurface`, `offset`, `thickenWithHistory`, `sew`/`knit`, `trim`, surface curvature/draft evaluation).
   - Design **`docs/prompts/waves/wave-3/WAVE-3-MANIFEST.md`** (with a mathematically proven **Disjoint File Ownership Matrix**, Coordinator-Only Shared State Rule, and ordered merge plan) plus Gemini-optimized Track Briefs on branch `docs/plan-wave-3`:
     - **Track A (`M3.4c-DOC` — Closes Milestone 3):** Wire Wave 2 Track B's `packages/kernel/src/features/**` (`hole`, `draft`, `rib`, `advancedExtrude`, `splitBody`, `scaleBody`, `moveCopyBody`, guide-curve/twist `sweep`) into `DocumentSession` / `feature-schema.ts` / `document-persistence.ts` (and evaluate widening `SketchFeatureParams` -> `ExtendedSketchData` cleanly without breaking `E-04` or `packages/app`), delivering **`F-01`** (50-feature parametric solid part) and unblocking `MG-3`/`MG-4`/`HG-1`.
     - **Track B (`M4.1` — NURBS & Freeform Surfacing Core):** Execute ADR `006`'s `occt.offset()` open-face spike inside `occt-wasm-kernel.ts` (with `thickenWithHistory` fallback), add fit-point/control-point sketch splines + `G2` curvature constraint (`S-02`/`S-03`), NURBS/ruled/lofted/swept/boundary/fill/network surfacing + offset/trim/untrim/extend/knit/thicken, and all 5 surface analysis tools (zebra, Gaussian/mean curvature map, curvature comb, draft-angle map for `OR-03`/`MG-4`/`HG-1`, deviation) satisfying **`U-01`** and **`U-02`** (prove zero file overlap with Track A on `packages/kernel/**`!).
     - **Track C (`M4.4` — Laser & Knife/Pen Plotter Production Handoff in `@sjcad/interchange`):** HPGL/PLT (`40 plu/mm`) exporter + drag-knife & tangential-knife swivel kinematics (`X-14`, `C-10`), clicker-die press-tonnage validation against owner's `20-ton`/`40-ton` Herman Schwabe presses (`OR-02`/`OR-11`, Zero-Fabrication parameterized rule-tonnage factor), and end-to-end `LG-1`..`LG-5` interchange validation.
     - **Track D (`M4-UI` — Sole `packages/app/**` UI-Touching Track):** Workbench UI for Parameters/Equations & Timeline Reorder (`M3.4b`), Leathercraft & Flattening Studio (`M4.2` unroll/squish strain heatmap + `M4.3` belt/wallet/strap/gusset/nesting + Tier-1 SVG/DXF/STEP export panel), keeping `P-18 <= 0.500 MB` JS (evaluate code-splitting/lazy panels if needed; currently `0.300 MB`), `E-01`/`E-05`/`P-17` green, and mandatory ADR `013` Layer 2 visual QA (`07-*` script, `01`–`06` goldens byte-identical).
   - Have independent **`plan-verifier`** audit Disjoint Ownership (`∩ = ∅`), `NORTH-STAR.md` untouched, ADR `011`/`012`/`013` compliance, and `npm run verify` + Layer 3 GitHub Actions CI green on PR `docs/plan-wave-3`.
3. **Merge & Advance Canonical Stream:** Merge CI-green `docs/plan-wave-3` PR into `main`, update `docs/handoffs/CURRENT-STATE.md` + `docs/handoffs/sessions/<YYYY-MM-DD>-plan-wave-3.md`, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 3 Multi-Team Mega-Swarm Execution**.
