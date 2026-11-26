# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (**Wave 2 Plan MERGED GREEN** on `main` `c6d9908`, PR #36) | **Base `main`:** clean `main` (`c6d9908` + close-out docs commit) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: Execute **Wave 2 Multi-Team Mega-Swarm** (`Tracks A–E`: `M3.4b`, `M3.4c-BREP`, `M3.4a-UI`, `M4.2`, `M4.3-CORE`)

Wave 2 Planning is 100% complete and merged green on `main` (`c6d9908`, PR #36 CI Run [`45845701373`](https://github.com/dwaynechristopher73/sjcad/actions/runs/45845701373) `SUCCESS`: `coverage` `2m29s` + `verify` `7m47s`, independent Swarm `plan-verifier` `PASS` `6/6`).

Act as the **Wave 2 Mega-Swarm Coordinator** (following ADR `012`, `.agents/rules/05-swarm-preference.md`, and `swarm_pane` skill) off verified green `main` (`c6d9908`+):

1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/prompts/waves/wave-2/WAVE-2-MANIFEST.md`, and `.agents/rules/05-swarm-preference.md` (plus load `swarm_pane` skill before adding workers).
2. **Spawn 5 Disjoint Builder Workers on the Swarm Board (Mode A Native Mega-Swarm):**
   - Set Swarm title `"Wave 2: M3.4 Parity & M4 Leathercraft"`, write `.system_generated/swarm/plan.json`, and spawn all 5 named builders with **`workspace: "share"`** (isolated Git worktrees on branches `feat/wave-2-track-{a,b,c,d,e}`), each assigned verbatim to its Track Brief:
     - `builder-track-a` -> `docs/prompts/waves/wave-2/track-a-m3-4b-params-and-reorder.md` (`M3.4b`: parameters/equations `F-09`, `OR-05`, timeline reorder `G-12` part 2)
     - `builder-track-b` -> `docs/prompts/waves/wave-2/track-b-m3-4c-brep-features.md` (`M3.4c-BREP`: Hole/Thread, Draft `OR-03`, Rib, Advanced Extrude, Split/Scale/Move-Copy, 20-case `F-10` Loft/Sweep guide curves & twist)
     - `builder-track-c` -> `docs/prompts/waves/wave-2/track-c-m3-4a-sketch-ui.md` (`M3.4a-UI`: sole `packages/app/**` owner; `sketch-project-text.ts`, full `S-03` UI, Layer 2 `06-sketcher-m3-4a` blank-draw `PROVED_FAIL` + primary-model full-size PNG inspection + `01`–`06` PASS with `01`–`05` goldens untouched)
     - `builder-track-d` -> `docs/prompts/waves/wave-2/track-d-m4-2-unroll-and-squish.md` (`M4.2`: 3-tier `UnrollSrf`/`Squish`/`SquishBack` in `@sjcad/leather`, `U-03`–`U-06`, unblocks `LG-4`)
     - `builder-track-e` -> `docs/prompts/waves/wave-2/track-e-m4-3-leathercraft-core.md` (`M4.3-CORE`: seam allowance `L-02`, gussets `L-05`, laminated belt/wallet/strap builders `OR-06`/`09`/`10`/`12`, seeded 2D NFP hide nesting `L-03`/`L-04`, unblocks `LG-1`/`2`/`3`/`5`)
   - Enforce the **Disjoint File Ownership Matrix**, **Coordinator-Only Shared State Rule**, and **70% hard context ceiling** on every worker (and on the Coordinator itself — checkpoint cleanly to `NEXT-CHAT.md` at <= 70% if tracks finish and `chore/wave-2-close` needs a fresh chat, just like Wave 1).
3. **Independent Verification, Ordered Merge & Wave-2 Close:**
   - Spawn an independent **`verifier`** (`workspace: "inherit"`) to audit every track PR's diff allowlist, `NORTH-STAR.md` untouched, `npm run verify` (`typecheck`, `lint`, `test:unit`, `build`, `check:bundle`, `test:e2e`), Track C's Layer 2 `01`–`06` desktop hands-on visual report, and GitHub Actions Layer 3 CI.
   - Merge CI-green PRs in manifest order: **Track E -> Track D -> Track A -> Track B -> Track C**.
   - Execute **`chore/wave-2-close`** (root barrel re-exports in `packages/kernel/src/index.ts` & `packages/leather/src/index.ts`, ADR `011` §3 `P-01 <= 1,000 ms` desktop code ratchet, full `npm run verify` + `npm run bench` updating `SCORECARD.md`), update `CURRENT-STATE.md` + handoff reports, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 3 Planning** (`M3.4c-DOC` `F-01`, `M4.1`, `M4.4`, `M4-UI`).
