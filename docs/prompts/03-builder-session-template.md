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
3. Run the full gate: `npm run verify` (`typecheck`, `test:unit`, `build`, `test:e2e`).
4. Invoke `@verifier` to independently audit `git diff` against `01-sjcad-invariants.md` and `NORTH-STAR.md` and verify `npm run verify` results.
5. Commit verified changes on `feat/<milestone>-<slice>`, update `docs/handoffs/CURRENT-STATE.md` if slice is complete, and write `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`.

## Definition of Done (Binary Pass/Fail Checks)
- **Check 1 (Contract & Accuracy):** `npm run verify` passes 100% (all tsconfigs, Vitest, Vite build, Playwright) with exact slice tolerances verified and `getActiveShapeCount() === 0`.
- **Check 2 (Boundary & History Guard):** `@verifier` confirms zero DOM/Three.js imports in `packages/kernel`, deterministic undo/redo for every new command, and zero modifications outside slice scope.
- **Check 3 (Handoff & Honesty Guard):** Session completes below 70% context with zero compaction, writes `docs/handoffs/sessions/<YYYY-MM-DD>-<slice>.md`, and explicitly documents any edge cases or unresolved limitations instead of hiding them.
```
