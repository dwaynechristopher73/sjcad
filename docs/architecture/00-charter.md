# SJ Cad — Platform Charter

## 1. Product Vision
Local-first, browser-based parametric 3D CAD/CAM platform for precision manufacturing (mechanical parts, enclosures, 3D printing, CNC, laser/knife). Runs client-side in the browser with zero required cloud account.

## 2. Core Principles
- **Strict Kernel / UI Separation:** Geometry, 2D sketching, constraint solving, and feature-tree evaluation run in a headless TypeScript/WASM kernel package (`packages/kernel`), independent of the DOM and 3D renderer (`packages/app`).
- **Off-Thread Execution:** Heavy geometry and boolean operations run in a Web Worker.
- **Deterministic History:** Every mutation passes through a serializable command/feature-tree pipeline with undo/redo.
- **Exact Interchange:** Target B-Rep geometry with STEP export, plus STL/glTF/SVG/DXF export.

## 3. Milestone 0 Target
1. Lock ADRs in `docs/decisions/` for the WASM B-Rep kernel (`occt-wasm`, `brepjs`, `opencascade.js`, `manifold-3d`) and app stack (TypeScript, Vite, Three.js, Vitest, Playwright).
2. Scaffold `packages/kernel` and `packages/app`.
3. Pass a headless Vitest test creating a parametric box and verifying its volume/tessellation, plus a Playwright test confirming the 3D viewport renders with zero console/WebGL errors.
