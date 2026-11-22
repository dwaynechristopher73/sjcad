---
trigger: always_on
---
# SJ Cad Invariants
- Never mark a task complete if typecheck, Vitest, or Playwright tests fail.
- Never weaken numeric tolerances, skip tests, or relax assertions to force a green build.
- Every document or geometry mutation must support deterministic undo/redo.
- Keep kernel geometry math strictly separated from UI and rendering code.
- Record all autonomous architectural choices in `docs/decisions/` and update `docs/handoffs/CURRENT-STATE.md` after every milestone.
