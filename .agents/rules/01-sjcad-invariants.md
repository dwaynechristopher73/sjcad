---
trigger: always_on
---
# SJ Cad Invariants
- Never mark a task complete if typecheck, Vitest, or Playwright tests fail.
- Never weaken numeric tolerances, skip tests, or relax assertions to force a green build.
- Every document or geometry mutation must support deterministic undo/redo.
- Keep kernel geometry math strictly separated from UI and rendering code.
- Every geometry, export, CAM, and UI build requires mandatory dual sign-off before merge: `@jay` (ADR `009`/`011`/`012`/`013` 3-layer QA gate) AND `@hamilton` (`METROLOGY & CONVERSION CERTIFIED PASS` verifying end-user sub-unit dimensional accuracy down to the active profile floor and 1:1 physical conversion fidelity for 3D print, CNC, laser, plotter, and die files).
- Record all autonomous architectural choices in `docs/decisions/` and update `docs/handoffs/CURRENT-STATE.md` after every milestone.
