# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream | **Base `main`:** clean `main` (post-PR #25 `HANDSON-1a` `60ee954`) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: `HANDSON-1b` — Milestone 3 Hands-On Visual Scripts (`03`–`05`) & Full `01`–`05` Regression

You are operating as the **SJ Cad Primary Coordinator** executing **`HANDSON-1b`** from clean `main` (`60ee954` + close-out docs commit — `6/9` ADR `013` hardening slices merged!):

- **Slice Brief:** `docs/prompts/queued-handson-1b.md`
- **Target Git Branch:** `feat/handson-1b-m3-scripts-and-regression`
- **Classification:** `UI-touching` (adds committed hands-on visual scripts `03`–`05` for all remaining shipped Milestone 3 flows and verifies full `01`–`05` regression on desktop headed Chromium)
- **ADR `013` Metric Exit Gates:** **`Q-05`** (`100%` `PASS` across all 5 milestone scripts `01`–`05` within `threshold: 0.15` / `maxDiffPixelRatio: 0.005`, `0` `window.__*` hooks, every new pixel check in `03`–`05` proved able to fail when drawn blank via `--prove-failure`, every new golden read at full size by the primary high-reasoning model — NEVER `flash`/`flash_lite`), **`E-05`** (`0` console/page/WebGL errors), **`Q-04`** (`0` ESLint errors/warnings), **`P-18`** (`0 B` production bundle bloat).

### Read First (Mandatory Startup)
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/prompts/INBOX.md` *(absorb PR #19 `9aadafc` live-watch/remote-capture rules & move PR #19 to Processed at close-out; fold in `@verifier`'s non-blocking `allSteps.length === 0` exit guard in `packages/app/handson/harness.ts` & move to Processed; open Defects #1–#4 remain queued for `@planner` triage before ADR `013` hold lift)*
4. `docs/decisions/013-test-strength-gates.md` (§6 Scripted Hands-On Visual Verification, §9 `Q-05`, Defect-Discovery Rule)
5. `docs/handoffs/sessions/2026-11-24-handson-1a.md` & `packages/app/handson/harness.ts`
6. `docs/prompts/queued-handson-1b.md`

### Execution & Verification Protocol
1. Confirm `git status` is clean on latest `main` and create branch `feat/handson-1b-m3-scripts-and-regression`.
2. Fold in the tiny 3-line `allSteps.length === 0` exit-code guard in `packages/app/handson/harness.ts` (from `INBOX.md`) without altering existing comparator tolerances (`threshold: 0.15`, `maxDiffPixelRatio: 0.005`) or `01`–`02` goldens.
3. Author committed Milestone 3 numbered scripts & specs (**13–16 total new visual checkpoints** across `03`–`05` to stay cleanly under the 70% context ceiling; real pointer/keyboard input only via harness `smoothMoveAndClick`/`smoothDrag`/`typeIntoInput`, `0` `window.__*` hooks):
   - `docs/handson/scripts/03-dressing-m3-1c1.md` + `packages/app/handson/scripts/03-dressing-m3-1c1.handson.ts` (`4–5` steps: Box -> Fillet via real 3D edge pick -> Chamfer -> Shell via real 3D top face pick -> Boolean + Undo/Redo)
   - `docs/handson/scripts/04-persistence-timeline.md` + `packages/app/handson/scripts/04-persistence-timeline.handson.ts` (`4–5` steps: multi-feature part + autosave pill -> FeatureManager suppress toggle -> interactive Timeline Rollback bar -> restore rollback + `.sjcad.json` Save/New/Open round-trip)
   - `docs/handson/scripts/05-construct-patterns-loft-sweep-m3-1c2.md` + `packages/app/handson/scripts/05-construct-patterns-loft-sweep-m3-1c2.handson.ts` (`5–6` steps: offset `DatumPlane` -> `DatumAxis` -> Sketch-on-DatumPlane + `Loft` -> `LinearPattern` / `Mirror` -> `Sweep` or `CircularPattern`)
4. Run `npm run test:handson:prove-failure -- --script=03,04,05` in headed desktop Chromium (`BypassSandbox: true` on Wayland) and confirm **every single new step's pixel check FAILS** when drawn blank (`PROVED_FAIL`, `diffRatio > 0.005`).
5. Run `npm run test:handson -- --script=03,04,05` to capture initial `NEW` PNGs; read **every single new PNG at full size via `read_file` on the primary high-reasoning model** (NEVER `flash`/`flash_lite`), copy approved PNGs into `docs/handson/goldens/{03-dressing-m3-1c1,04-persistence-timeline,05-construct-patterns-loft-sweep-m3-1c2}/`, commit them in a dedicated `golden(03-05): approve initial M3 hands-on baselines — visually inspected full-size` commit, and re-run **ALL 5 scripts (`01`–`05`)** via `npm run test:handson -- --trace` proving **100% `PASS`** (`0` `NEW`, `0` `FAIL`, `0` console/page/WebGL errors, `01`–`02` goldens byte-identical!).
6. Write complete per-step report `docs/handson/reports/<YYYY-MM-DD>-handson-1b-<commit>.md` covering all 5 scripts (`01`–`05`) with `--prove-failure` ratios for `03`–`05`, full-size visual verdicts for every new golden, and final `01`–`05` `PASS` ratios. Keep **zero edits to `packages/app/src/**` or `packages/kernel/src/**`** (follow ADR `013` Defect-Discovery Rule if any UI bug surfaces).
7. **Layer 1 & Layer 3:** Run full `npm run verify` (confirm `0` ESLint errors/warnings, `0` skipped tests, `P-18` `0 B` bundle bloat, `12/12` headless E2E), certify with `@verifier` (on primary model — never `flash`), open PR, watch `.github/workflows/ci.yml` (`verify` + `coverage`) pass, and merge to `main`.
8. **Close-Out (Hard 70% Context Ceiling — Zero Compaction):**
   - Keep `M3.2` and Wave 1 feature tracks **ON HOLD** per ADR `013`.
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-handson-1b.md`, `docs/prompts/INBOX.md` (moving absorbed PR #19 + harness guard notes to Processed), and advance **`docs/prompts/NEXT-CHAT.md`** to **`PERF-1a`** (`docs/prompts/queued-perf-1a.md`), then end with the fixed 1-line launcher (`Run \`docs/prompts/NEXT-CHAT.md\` on SJ Cad.`).
