# ADR 002: Monorepo Tooling, App Stack, Worker Seam & Test Gates

- **Status:** Accepted
- **Date:** 2026-11-22
- **Milestone:** Milestone 0 — Foundation, Stack ADRs & Test Gates
- **Depends On:** [ADR 001: WASM B-Rep CAD Kernel Selection](./001-kernel-selection.md)

## Context

Per `docs/architecture/00-charter.md` and `.agents/rules/01-sjcad-invariants.md`, SJ Cad requires:

1. **Strict Kernel / UI Separation:** `packages/kernel` must remain 100% headless TypeScript + WASM (`occt-wasm`) with zero DOM, WebGL, or renderer dependencies.
2. **Off-Thread Geometry Execution:** Heavy B-Rep evaluation, tessellation, and STEP export must execute inside a Web Worker, never blocking the browser main thread.
3. **Deterministic Undo/Redo:** Every document or geometry mutation must flow through a serializable command/document pipeline with deterministic undo/redo.
4. **Strict Verification Gates:** Every chunk must pass strict workspace TypeScript checking (`tsc --noEmit`), headless Node geometry tests (Vitest), and real-browser 3D viewport tests (Playwright) with zero console errors, zero page errors, and zero WebGL errors.
5. **Local Environment Constraints:** The host toolchain uses Node.js `>=22` with native npm workspaces (no pnpm/yarn/bun installed) and Linux Chromium available.

## Decisions

### 1. Monorepo Package Management: npm Workspaces
- Use native **npm workspaces** (`"workspaces": ["packages/*"]`) with `"type": "module"` across root and all workspace packages (`@sjcad/kernel`, `@sjcad/app`).
- Reference internal workspace packages with npm-native version specifiers (`"@sjcad/kernel": "*"`).
- `@sjcad/kernel` exposes its TypeScript entrypoint (`./src/index.ts`) via `package.json` `exports` so Vite, Vitest, and `tsc --noEmit` resolve workspace types and modules directly with zero intermediate build lag.

### 2. Strict TypeScript & Compile-Time Isolation Boundaries
Share strict compiler flags in `tsconfig.base.json`:
- `target: "ES2023"`, `module: "ESNext"`, `moduleResolution: "Bundler"`, `verbatimModuleSyntax: true`, `isolatedModules: true`
- `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`, `noImplicitOverride: true`, `noPropertyAccessFromIndexSignature: true`, `noFallthroughCasesInSwitch: true`, `useUnknownInCatchVariables: true`

Enforce runtime boundaries **at compile time** via dedicated tsconfigs:
1. **`packages/kernel/tsconfig.json`** (`src/`): `"lib": ["ES2023", "ESNext.Disposable"]`, `"types": []`. Any reference to `window`, `document`, `HTMLElement`, `WebGLRenderingContext`, or Node-only globals in kernel source is a hard compile error.
2. **`packages/kernel/tsconfig.test.json`** (`tests/`): adds `"types": ["node"]` strictly for Vitest test suites.
3. **`packages/app/tsconfig.worker.json`** (`src/worker/cad.worker.ts`, `src/worker/protocol.ts`): `"lib": ["ES2023", "ESNext.Disposable", "WebWorker"]`, `"types": []`. Enforces correct `DedicatedWorkerGlobalScope` `postMessage` transfer signatures and prevents accidental DOM usage inside the worker.
4. **`packages/app/tsconfig.json`** (`src/` excluding `cad.worker.ts`): `"lib": ["ES2023", "ESNext.Disposable", "DOM", "DOM.Iterable"]`, `"types": ["vite/client"]`.
5. **`packages/app/tsconfig.e2e.json`** (`e2e/`, `playwright.config.ts`): `"lib": ["ES2023", "DOM"]`, `"types": ["node"]`.

### 3. Kernel / App Architectural Seam
- **Adapter Encapsulation:** `packages/kernel/src/adapter/occt-wasm-kernel.ts` is the *only* module in the repository permitted to import `occt-wasm`. All upper kernel layers and `packages/app` interact solely with SJ Cad-owned types (`BRepKernel`, `DocumentSession`, `BoxParams`, `BoundingBox`, `TessellatedMesh`, `DocumentCommand`).
- **No Direct Kernel Dependency in App:** `packages/app/package.json` depends only on `@sjcad/kernel` (never `occt-wasm`). An automated Vitest boundary test enforces this invariant.
- **Deterministic History Primitive:** `packages/kernel` owns `DocumentSession`, an immutable-state command processor (`SET_BOX_PARAMS`) with deterministic `undo()` / `redo()` stacks and automatic release of superseded B-Rep shape handles.
- **Zero-Copy Worker Transport:** `TessellatedMesh` (`positions: Float32Array`, `normals: Float32Array`, `indices: Uint32Array`) is copied out of WASM linear memory into standalone `ArrayBuffer`s inside the adapter so the Web Worker transfers buffers zero-copy via `postMessage(response, transferList)` without detaching WASM memory.

### 4. App Bundler & Worker Strategy: Vite 6 + ES Module Web Worker
- Use **Vite 6** (`^6.2.0`) in `packages/app` with:
  - `optimizeDeps: { exclude: ['occt-wasm'] }` so Vite does not pre-bundle `occt-wasm` and break relative `.wasm` asset URL resolution.
  - `worker: { format: 'es' }` so `cad.worker.ts` bundles cleanly as a standard ES module worker (`new Worker(new URL('./cad.worker.ts', import.meta.url), { type: 'module' })`) without requiring `SharedArrayBuffer` or COOP/COEP headers.
  - `build: { target: 'esnext' }` and `server: { fs: { allow: ['../..'] } }` for clean monorepo workspace asset serving.

### 5. 3D Viewport Renderer: Three.js (No Heavy UI Framework in M0)
- Use **Three.js** (`^0.175.0`) directly with strict TypeScript and minimal semantic HTML/CSS for Milestone 0. Deferring a frontend UI framework until Milestone 1 keeps the tracer bullet minimal, fast, and focused on proving the WASM → Worker → Three.js WebGL pipeline.
- Configure `WebGLRenderer` with `antialias: true` and `preserveDrawingBuffer: true` for deterministic pixel inspection in E2E tests.
- Check `gl.getError()` explicitly after mesh upload and render, and fail loudly on any non-`gl.NO_ERROR` result or `webglcontextlost` event.

### 6. Verification & Test Gates: Vitest + Playwright
- **Vitest (`^3.1.0`) in `packages/kernel` (Node environment):** Validates exact B-Rep box volume (`1e-6` tolerance), exact bounding box, tessellated mesh validity (non-empty finite buffers, unit normals, valid index bounds, signed triangle-mesh volume matching analytical volume), ISO-10303-21 STEP export structure, deterministic `DocumentSession` undo/redo, resource disposal, and kernel/app import boundaries.
- **Playwright (`^1.51.0`) in `packages/app` (Chromium):**
  - Runs against the **production build** (`vite build` + `vite preview`) via Playwright `webServer`, catching real `.wasm` and ES Worker bundling issues immediately.
  - Launches headless Chromium with ANGLE/SwiftShader WebGL flags (`--use-gl=angle`, `--use-angle=swiftshader`, `--enable-webgl`, `--enable-unsafe-swiftshader`, `--ignore-gpu-blocklist`) so software WebGL renders deterministically on headless Linux without weakening any error assertions.
  - Supports Playwright's bundled Chromium by default with an optional `SJCAD_CHROMIUM_PATH` env override for system `/usr/bin/chromium`.
  - Enforces **zero `console.error`**, **zero `pageerror`**, **zero WebGL errors (`gl.getError() === gl.NO_ERROR`)**, non-zero canvas size, non-uniform rendered canvas pixels, expected HUD volume/mesh metrics, and working in-browser Worker STEP export.

## Consequences

- **Positive:** Compile-time enforcement prevents DOM leakage into `packages/kernel` and main-thread DOM leakage into `cad.worker.ts`. Running Playwright against `vite preview` ensures production WASM/Worker packaging never silently breaks.
- **Trade-offs:** Maintaining separate tsconfigs for kernel/app/worker/e2e adds minor config files, mitigated by a single `npm run typecheck` root command. Raw HTML/CSS HUD in Milestone 0 will be replaced or wrapped by a structured UI layer in Milestone 1 once sketching/feature-tree UI requirements are defined in a future ADR.
