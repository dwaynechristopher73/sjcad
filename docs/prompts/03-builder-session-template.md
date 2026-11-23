# Template — Bounded Builder Coding Session (`docs/prompts/active-session.md`)

`@planner` instantiates this template into `docs/prompts/active-session.md` for every coding slice. Never run a coding session without explicit slice bounds, a feature branch name, and the 70% zero-compaction handoff rule.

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
3. **Layer 1 (Mandatory Headless Gate):** Run `npm run verify` (`typecheck`, `test:unit`, `build`, headless `test:e2e`) and confirm 100% pass with zero weakened tolerances, zero skipped tests, and zero console/page/WebGL errors.
4. **Layer 2 (Live Visual Browser Playtest — UI-Touching Slices Only):**
   - If `Slice Classification` is `UI-touching`: start `npm run preview --workspace=@sjcad/app` as a background daemon (`http://127.0.0.1:4173`), invoke Antigravity's built-in `browser` subagent (`/browser`) to click through key interactive flows and verify 3D viewport rendering, 0 console/page/WebGL errors, and host-verified `BROWSER_HOST_FACTS` screenshot evidence, then stop the preview daemon cleanly.
   - If `Slice Classification` is `kernel-only`: explicitly record `Layer 2 Live Browser Playtest: N/A (kernel-only slice)`.
5. **Layer 3 (GitHub Actions CI Preflight / PR Gate):** Run `command -v gh && gh auth status` before invoking any `gh` commands (`gh workflow run`, `gh run watch`, `gh pr create`). If `gh` is missing, unauthenticated, or network access is unavailable, record `Layer 3 GitHub Actions CI: BLOCKED — <exact host reason>` honestly without fabricating CI results.
6. Invoke `@verifier` to independently audit `git diff` against ADR 009, `01-sjcad-invariants.md`, and `NORTH-STAR.md` and certify Layer 1–3 evidence.
7. Commit verified changes on `feat/<milestone>-<slice>`, update `docs/handoffs/CURRENT-STATE.md` if slice is complete, and write `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Layer 1 Contract & Accuracy):** `npm run verify` passes 100% headless (all tsconfigs, Vitest, Vite production build, Playwright E2E) with exact slice tolerances verified and `getActiveShapeCount() === 0`.
- **Check 2 (Layer 2 & Boundary Guard):** On UI-touching slices, host-verified `browser` subagent playtest passes with 0 console/page/WebGL errors and screenshot evidence (or explicit `N/A (kernel-only slice)` on kernel-only slices); `@verifier` confirms zero DOM/Three.js imports in `packages/kernel`, deterministic undo/redo for every new command, and zero modifications outside slice scope.
- **Check 3 (Layer 3 Honesty & Handoff Guard):** Session completes below 70% context with zero compaction, writes `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md`, records real Layer 3 GitHub CI status (or honest `BLOCKED` host preflight reason), and explicitly documents any edge cases or unresolved limitations instead of hiding them.
```
