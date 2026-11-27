# Template — Bounded Builder Coding Session: Washington & Continental Army (`@washington` / `@continental-builder`)

**Adams (`@adams`, Planner)** instantiates this template into `docs/prompts/active-session.md` for every Single-Slice coding session executed by **Washington (`@washington`)** or a **Continental Army Builder (`@continental-builder`)**. Every geometry, export, CAM, and UI branch requires **mandatory dual sign-off** before merge: **John Jay (`@jay`, Independent QA Verifier)** for ADR `009`/`013` 3-layer QA AND **Alexander Hamilton (`@hamilton`, Principal Software & Hardware Engineer Analyst)** for Pillar 3 End-User Metrology, Sub-Unit Accuracy & 3D-Print/CNC/Laser Conversion Certification. Never run a coding session without explicit slice bounds, a feature branch name, and the 70% zero-compaction handoff rule.

---

```markdown
## Context
You are executing a bounded, autonomous Gemini coding session for **SJ Cad**.
Read these files first before inspecting or editing any code:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/handoffs/CURRENT-STATE.md`
3. Relevant ADR(s): `<docs/decisions/NNN-....md>`
4. Relevant Research Spec(s): `<docs/research/R....md>`
5. Rules: `.agents/rules/01-sjcad-invariants.md`, `02-interactive-questions.md`, `03-context-budget-handoff.md`

- **Active Slice ID:** `<M2.1>`
- **Target Git Branch:** `feat/<milestone>-<slice>` (create from current green `main` / `master`)
- **Slice Classification:** `<kernel-only | UI-touching>` (governs ADR 009 Layer 2 applicability)
- **Active Precision Profile(s) Tested:** `<horology | machining | leather>`

## Goal
Based on the repository context, ADRs, and research specs above, implement `<CONCISE SLICE GOAL>` end-to-end with deterministic undo/redo, strict headless kernel isolation, and zero test regressions.

## Exact Scope & File Plan
### `packages/kernel` (100% Headless — Zero DOM / Three.js)
- `<exact files to create/edit and exported contracts>`

### `packages/app` (Worker / Viewport / Workbench UI — omit if kernel-only slice)
- `<exact files to create/edit and UI/Worker contracts>`

### Verification Tests
- **Vitest (`packages/kernel`):** `<exact unit, analytical tolerance, undo/redo, and handle-leak assertions>`
- **Playwright (`packages/app`):** `<exact E2E user flows and 0 console/page/WebGL error checks>`

## Non-Goals (Anti-Scope-Drift)
- Do not refactor unrelated Milestone 0/1 modules outside the listed files.
- Do not implement `<next slice features>` — leave clean seams only.
- Do not weaken numeric tolerances, skip tests, or add external runtime dependencies not approved in the linked ADR.

## Zero-Compaction Context Budget Rule
- Target completing this slice within **40–65% context**.
- **Hard ceiling: 70% context.** Never trigger or rely on context compaction.
- If approaching ~70% context before full completion: stop adding code immediately, ensure the branch builds cleanly (or commit WIP clearly labeled `wip(<slice>): checkpoint`), write a complete handoff report to `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`, and stop so `@planner` can generate the continuation slice.

## Execution & Verification Protocol
1. Create/switch to branch `feat/<milestone>-<slice>`.
2. Implement cleanly in vertical increments, running targeted `npm run typecheck` and `npm run test:unit` as you go.
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck`, `lint`, `test:unit`, `build`, `check:bundle`, headless `test:e2e`) and confirm 100% pass with zero weakened tolerances, zero skipped tests, and zero console/page/WebGL errors.
4. **Layer 2 (Scripted Hands-On Visual Verification — ADR 013 §6, UI-Touching Slices Only):**
   - If `Slice Classification` is `UI-touching`: add numbered hands-on steps for new UI flows under `docs/handson/scripts/` + `packages/app/handson/scripts/` (real pointer/keyboard input only, `0` `window.__*` hooks), run `npm run test:handson:prove-failure` on desktop headed Chromium confirming every new pixel check fails when drawn blank, inspect every `NEW`/`FAIL` full-size PNG via `read_file` on the **primary high-reasoning model** (NEVER `flash`/`flash_lite`), commit approved goldens in an explicit `golden(<script-id>): approve|update ...` commit, rerun **all** earlier milestone scripts (`01`..current) via `npm run test:handson` proving `100% PASS` (`0` console/page/WebGL errors), and commit a per-step report in `docs/handson/reports/<YYYY-MM-DD>-<slice>-<commit>.md`. (Antigravity's `/browser` subagent remains available for ad-hoc remote playtesting per `docs/handoffs/LIVE-TESTING-GUIDE.md`.)
   - If `Slice Classification` is `kernel-only`: explicitly record `Layer 2 Hands-On Visual QA: N/A (kernel-only slice)`.
5. **Layer 3 (GitHub Actions CI Preflight / PR Gate):** Run `command -v gh && gh auth status` before invoking any `gh` commands (`gh workflow run`, `gh run watch`, `gh pr create`). If `gh` is missing, unauthenticated, or network access is unavailable, record `Layer 3 GitHub Actions CI: BLOCKED — <exact host reason>` honestly without fabricating CI results.
6. **Mandatory Dual Sign-Off (`@jay` + `@hamilton`):**
   - Invoke **John Jay (`@jay` / `@verifier`)** to independently audit `git diff` against ADR `009`/`011`/`012`/`013`, `01-sjcad-invariants.md`, and `NORTH-STAR.md` and certify Layer 1–3 evidence (`CERTIFIED PASS`).
   - Invoke **Alexander Hamilton (`@hamilton`, Principal Software & Hardware Engineer Analyst)** on every geometry, export, CAM, and UI slice to independently evaluate end-user CAD quality down to the smallest active profile unit (`horology` `1e-4 / 1e-6 mm`, `machining` `1e-3 / 1e-5 mm`, `leather` `5e-2 / 1e-4 mm`), UI-to-kernel-to-export unit parity, and 1:1 physical conversion fidelity (`STL`/`3MF`, `STEP`/DRO/G-code, `SVG`/`DXF`/`HPGL`) and issue `METROLOGY & CONVERSION CERTIFIED PASS` (per `docs/prompts/04-hamilton-analyst-master.md` Brief `H4`).
7. Commit verified changes on `feat/<milestone>-<slice>`, update `docs/handoffs/CURRENT-STATE.md` if slice is complete, and write `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 Contract & Sub-Unit Accuracy):** `npm run verify` passes 100% headless (all tsconfigs, ESLint, Vitest, Vite production build, bundle gate, Playwright E2E) with exact slice tolerances verified down to the smallest profile unit, `getActiveShapeCount() === 0`, and **`@hamilton` `METROLOGY & CONVERSION CERTIFIED PASS`** recorded for end-user dimensional accuracy and 1:1 physical file conversion.
- **Check 2 (Layer 2 & Boundary Guard):** On UI-touching slices, ADR `013` §6 scripted hands-on verification (`npm run test:handson:prove-failure` + full-size primary-model golden inspection + `100% PASS` regression across all prior milestone scripts with `0` `window.__*` hooks and `0` console/page/WebGL errors, plus committed report in `docs/handson/reports/`) passes (or explicit `N/A (kernel-only slice)` on kernel-only slices); `@jay` confirms zero DOM/Three.js imports in the 6 headless packages, deterministic undo/redo for every new command, and zero modifications outside slice scope.
- **Check 3 (Layer 3 Honesty & Handoff Guard):** Session completes below 70% context with zero compaction, writes `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md` (including both `@jay` and `@hamilton` verdicts), records real Layer 3 GitHub CI status (or honest `BLOCKED` host preflight reason), and explicitly documents any edge cases or unresolved limitations instead of hiding them.
```
