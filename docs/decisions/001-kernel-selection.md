# ADR 001: WASM B-Rep CAD Kernel Selection

- **Status:** Accepted
- **Date:** 2026-11-22
- **Milestone:** Milestone 0 — Foundation, Stack ADRs & Test Gates

## Context

Per `docs/architecture/00-charter.md`, SJ Cad requires a local-first, client-side 3D geometry kernel running inside `packages/kernel` (strictly decoupled from the DOM and renderer) with:

1. **Exact analytical B-Rep geometry** (NURBS, planes, cylinders, topological faces/edges/solids).
2. **Client-side ISO-10303-21 STEP export** in the browser with zero cloud dependency.
3. **Web Worker execution** so heavy geometry and boolean operations remain off the main UI thread.
4. **Headless Node.js / Vitest testability** for deterministic geometry regression suites.
5. **Strict TypeScript compatibility** and maintainable Vite/ESM bundling.

Four candidates were evaluated: `occt-wasm`, `brepjs`, `opencascade.js`, and `manifold-3d`.

## Comparison Matrix

| Criterion | `occt-wasm` (`^5.17.2`) | `brepjs` (`v20.x`) | `opencascade.js` (`2.0.0-beta.b5ff984`) | `manifold-3d` (`3.5.5`) |
| :--- | :--- | :--- | :--- | :--- |
| **Underlying Engine** | OCCT 7.x/8.x (WASM) | High-level TS CAD layer over `occt-wasm` | OCCT 7.6.2 (Embind) | Manifold C++ mesh kernel |
| **Exact Analytical B-Rep** | Yes | Yes (via `occt-wasm`) | Yes | No (triangle meshes only) |
| **Browser STEP Export** | Yes (ISO-10303-21 AP203/AP214/AP242 + XCAF) | Yes (via `occt-wasm`) | Yes (via `STEPControl_Writer_1` + `oc.FS`) | No |
| **Web Worker Support** | First-class (`occt-wasm/worker` + Vite module Worker) | Yes | Manual setup + Vite WASM quirks | Yes |
| **Headless Node / Vitest** | Yes (zero DOM deps, Node >= 22) | Yes | Friction (ESM/CJS + large transform overhead) | Yes |
| **WASM Bundle Size** | ~4.5 MB Brotli (~21 MB raw) | `brepjs` + `occt-wasm` (~4.5 MB Brotli) | ~9.1 MB Brotli (~49 MB raw) | ~7 MB unpacked |
| **TypeScript Ergonomics** | Strict `.d.ts`, branded `ShapeHandle`, `Symbol.dispose` | Opinionated code-CAD DSL, rapid major churn | Raw C++ overload suffixes (`_1`, `_2`), manual `.delete()` | Clean mesh API |
| **License** | Wrapper: `MIT OR Apache-2.0`; WASM: `LGPL-2.1-only` | Wrapper: `Apache-2.0`; kernel: `LGPL-2.1-only` | `LGPL-2.1-only` | `Apache-2.0` |

## Decision

Select **`occt-wasm`** (`^5.17.2`) as the Milestone 0 WASM B-Rep kernel, wrapped behind an SJ Cad-owned adapter interface (`BRepKernel` / port) inside `packages/kernel`.

### Rationale

- **Exact B-Rep + Browser STEP Export:** `occt-wasm` runs Open CASCADE Technology in WebAssembly and exports valid ISO-10303-21 STEP files completely client-side in both the browser (including Web Workers) and headless Node.js.
- **Clean Architectural Seam:** Unlike `brepjs`, which imposes an opinionated high-level code-CAD abstraction and undergoes frequent major version churn, `occt-wasm` exposes a lean, zero-dependency, strongly-typed B-Rep kernel API that lets SJ Cad own its own deterministic command/feature-tree, constraint solver, and undo/redo pipeline.
- **Superior DX & Footprint over `opencascade.js`:** Roughly half the compressed WASM size (~4.5 MB vs ~9.1 MB Brotli), active maintenance, clean TypeScript types without Embind overload suffixes, and explicit handle/arena lifecycle management (`release` / `Symbol.dispose`).
- **Why `manifold-3d` is not primary:** `manifold-3d` operates strictly on watertight triangle meshes and cannot represent exact analytical B-Rep surfaces or export STEP. It remains a candidate for future optional mesh-only acceleration (e.g., fast STL preview/repair), not the core CAD kernel.

## Consequences & Mitigations

- **Adapter Isolation (Bus-Factor Mitigation):** Because `occt-wasm` is primarily maintained by a single author, all `occt-wasm` imports and handle types MUST remain encapsulated behind an internal adapter boundary in `packages/kernel`. Upper kernel modules (feature tree, document model, commands) and `packages/app` MUST NOT import `occt-wasm` directly. If `occt-wasm` ever stalls, the adapter can be swapped to `replicad-opencascadejs` (`LGPL-2.1-only`, without the AGPL `replicad` wrapper) or `opencascade.js`.
- **Runtime Requirements:** `occt-wasm` uses WASM SIMD, Exceptions, and Tail Calls, requiring Node.js `>=22` for Vitest and modern Chromium/Firefox/Safari browsers.
- **Vite & Worker Bundling:** `packages/app` will exclude `occt-wasm` from `optimizeDeps`, configure `worker: { format: 'es' }`, and run `occt-wasm` inside a dedicated ES module Web Worker so geometry execution stays off the main thread without requiring `SharedArrayBuffer` / COOP+COEP headers.
- **LGPL-2.1-only Hygiene:** Keep the `.wasm` binary loaded dynamically as a separate asset and preserve Open CASCADE LGPL-2.1 attribution notices.
