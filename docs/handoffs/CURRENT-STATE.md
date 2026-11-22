# SJ Cad — Current State

- **Active Milestone:** Milestone 1 — Ready to start (Milestone 0 Complete)
- **Status:** Milestone 0 Complete & Verified — Ready for Milestone 1
- **Last Green Commit:** `f8b2ef0` (`feat(m0): scaffold monorepo, occt-wasm kernel, worker viewport, and test gates`)
- **Test Counts:** Vitest: 8 passed (3 files) | Playwright: 1 passed (1 file) | Typecheck: 5/5 tsconfigs green

## Completed in Milestone 0
1. **Architecture Decision Records Locked:**
   - `docs/decisions/001-kernel-selection.md` — Selected `occt-wasm` (`^5.17.2`, installed `5.18.1`) behind an SJ Cad-owned `BRepKernel` port with verified client-side browser ISO-10303-21 STEP export.
   - `docs/decisions/002-app-stack.md` — Locked npm workspaces, strict TypeScript with compile-time headless/worker/DOM isolation, Vite 6 + ES module Web Worker, Three.js viewport, Vitest, and Playwright.
2. **Headless Kernel (`packages/kernel`):**
   - `BRepKernel` port (`src/port/brep-kernel.ts`) and isolated `occt-wasm` adapter (`src/adapter/occt-wasm-kernel.ts`).
   - Deterministic `DocumentSession` command + undo/redo pipeline (`src/document/document-session.ts`).
   - Verified in Vitest: exact 20×30×40 box volume (`< 1e-6`), exact bounding box (`< 1e-6`), closed outward-winding tessellation with standalone transferable buffers (`< 1e-2` signed mesh volume), valid ISO-10303-21 STEP export, undo/redo determinism, and static kernel/app import boundary isolation.
3. **Browser App & Viewport (`packages/app`):**
   - Off-thread ES module Web Worker (`src/worker/cad.worker.ts`) with typed RPC bridge (`src/worker/cad-client.ts`) and zero-copy mesh transfer.
   - Three.js WebGL viewport (`src/viewport/viewport.ts`) with camera auto-framing, edge overlay, and explicit `gl.getError()` / `webglcontextlost` monitoring.
   - Verified in Playwright against `vite build && vite preview`: parametric box loads from WASM Worker, renders non-uniform lit geometry in WebGL with `OK (0)`, exports valid `ISO-10303-21` STEP in-browser from the Worker, and produces **0 console errors, 0 page errors, and 0 WebGL errors**.

## Milestone 1 Readiness
- **Verified Foundation:** `npm run verify` runs `typecheck`, `test:unit`, `build`, and `test:e2e` end-to-end with zero skipped tests or weakened assertions.
- **Architectural Seams Enforced:** `packages/kernel` compiles with `lib: ["ES2023", "ESNext.Disposable"]` and `types: []`; `occt-wasm` is isolated strictly to `packages/kernel/src/adapter/occt-wasm-kernel.ts`.
- **Next Suggested Milestone 1 Chunk:** Define Milestone 1 architecture & ADRs (2D parametric sketcher / constraint solver evaluation via `@researcher`, persistent serializable feature-tree schema & command log, and UI framework ADR if moving beyond the minimal M0 HUD).
