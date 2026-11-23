# Parallel Research Brief — R5: Interactive 2D Sketcher Viewport/Worker UX (`M2.3a`/`M2.3b`) & Milestone 3 B-Rep Topology / `Polygon2DKernel` (`M3.1`/`M3.2`)

> **Status:** READY TO RUN IN PARALLEL NOW (read-only research; zero conflict with `feat/infra-live-qa-and-ci` or `feat/m2-2-profiles-and-extrude-revolve`).
> **Purpose:** Eliminate every remaining architectural unknown before `M2.3a` (Interactive 2D Sketcher Workbench UI), `M2.3b` (Extrude/Revolve PropertyManagers), `M3.1` (Fillet/Chamfer/Shell/Loft/Sweep + Persistent Topology), and `M3.2` (Tier-1 Kerf SVG/DXF via `Polygon2DKernel`).
> **Output File:** `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`

---

## Copy-Ready Prompt (Paste into a Fresh `@researcher` / Research Gemini Session)

```markdown
## Context
You are operating as the Principal CAD/CAM Research Architect (`@researcher`) for **SJ Cad**.
Read these repository files in exact order before researching:
1. `docs/architecture/NORTH-STAR.md`
2. `docs/roadmap/MASTER-ROADMAP.md`
3. `docs/handoffs/CURRENT-STATE.md`
4. `docs/decisions/002-app-stack.md`, `003-workbench-ui.md`, `005-sketch-solver.md`, `008-manufacturing-and-cam.md`, `009-live-browser-and-ci-verification.md`
5. Existing `packages/app` viewport & worker files (read-only):
   - `packages/app/src/viewport/viewport.ts`
   - `packages/app/src/viewport/camera-views.ts`
   - `packages/app/src/viewport/reference-geometry.ts`
   - `packages/app/src/worker/protocol.ts`
   - `packages/app/src/worker/cad.worker.ts`
   - `packages/app/src/worker/cad-client.ts`
6. Installed `occt-wasm` type definitions in `node_modules/occt-wasm/dist/` (read-only direct inspection of exact signatures).

## Task
Based on the repository context and installed `occt-wasm` declarations above, author a single durable, implementation-ready technical specification at **`docs/research/R5-sketcher-ui-and-m3-brep-topology.md`** covering three concrete pre-implementation fronts so `M2.3a`, `M2.3b`, `M3.1`, and `M3.2` have zero guesswork:

### Part 1 — Interactive 2D Sketcher Viewport, Face Picking & Worker Drag Architecture (`M2.3a` & `M2.3b`)
1. **Planar Face Picking via `meshShape` `faceGroups`:**
   - Specify exact Three.js `Raycaster` triangle-index (`faceIndex`) -> `faceGroups` (`[triStart, triCount, faceIndex]`) lookup, planar-face hover highlight mesh/material overlay, and conversion into `PlanarFaceSelector` (`faceIndex`, `normalHint`, `centroidHint`).
   - Verify exact `Transferable` buffer handling across `protocol.ts` / `cad.worker.ts` / `cad-client.ts` so `faceGroups: Int32Array` transfers with zero copy.
2. **Orthographic Normal-to-Sketch Camera & Z-Up Frame Alignment:**
   - Specify exact camera placement (`position`, `up`, `target`, orthographic/perspective zoom mapping) for arbitrary `SketchPlaneFrame`s (`origin`, `xAxis`, `yAxis`, `normal`) aligned with SJ Cad's Z-up `camera-views.ts` and `ViewCube`, plus clean camera restore on Exit Sketch.
3. **2D Sketch Overlay Rendering & High-Frequency Worker Drag-to-Solve:**
   - Evaluate **HTML/SVG 2D screen-space overlay projected from 3D plane** vs. **Three.js 3D lines/sprites** for crisp zoom-invariant stroke widths, constraint glyphs, inline dimension boxes, and Playwright DOM testability (`data-testid` / deterministic coordinates!).
   - Design the 60 FPS pointer-drag protocol (latest-wins coalescing in `cad-client.ts`, preventing Worker message queue buildup while invoking `SketchSolver.solve(..., { dragTarget })`).
   - Specify the interactive drawing & auto-constraint inference state machine (Select, Line, Rectangle, Circle, Arc, Construction toggle, Grid/Endpoint/Midpoint/Center snap radii in screen pixels converted to `mm`, automatic `coincident` / `horizontal` / `vertical` / `tangent` inference, and blue/green/red/amber DOF color coding).
   - Provide exact TypeScript Worker protocol additions (`protocol.ts`) and Playwright E2E testability hooks (`data-testid` / deterministic sketch canvas helpers) for `M2.3a` and `M2.3b`.

### Part 2 — Verified `occt-wasm@5.18.1` Solid Modeling & Persistent Topology Audit (`M3.1`)
Inspect `node_modules/occt-wasm/dist/index.d.ts` and `types.d.ts` directly (citing exact file names and line numbers) to specify exact verified method signatures, arguments, return types, handle-release rules, and gotchas for:
1. **Persistent Topological Naming (`EvolutionData`):** `extrudeWithHistory`, `revolveWithHistory`, `booleanOpWithHistory` (or equivalent history methods present in `5.18.1`) — how face/edge selectors survive upstream edits without breaking downstream sketches, fillets, and chamfers.
2. **Core M3.1 3D Features:** `fillet` (constant & variable radius, edge selection), `chamfer` (symmetric/asymmetric), `shell` / `thicken` (open face removal + inward/outward thickness), `mirror`, `linearPattern` / `circularPattern` (compound vs fuse), `loft`, `sweep` / `pipe`, and datum planes/axes.
3. **Precision Profile Plumbing:** Exact tolerance arguments for each M3.1 operation across `horology` (`1e-4 mm`), `machining` (`1e-3 mm`), and `leather` (`5e-2 mm`).

### Part 3 — `Polygon2DKernel` Package Selection Spike (`M3.2` Tier-1 Kerf SVG/DXF & `M4.3` Leather Nesting)
Compare `clipper2-ts` vs. `clipper2-js` (resolving the `Unverified — needs spike` items in R2 and R4) across:
- License (`BSL-1.0`), ESM + TypeScript strictness (`exactOptionalPropertyTypes`, `verbatimModuleSyntax`), zero DOM/WASM deps in Node Vitest + Vite Web Worker, `InflatePaths` (kerf offset + miter/round joins), `BooleanOp` (union/diff/intersection), `MinkowskiSum`/`MinkowskiDiff` availability, `1e6` (`1 nm`) integer scaling overflow limits in JS `number` vs `BigInt` (`MAX_SAFE_INTEGER / 1e6 ≈ 9e9 mm`), and concrete recommendation for ADR `010`.

## Constraints & Boundaries
- **Read-Only Research:** Write ONLY `docs/research/R5-sketcher-ui-and-m3-brep-topology.md`. Do not modify `packages/`, `.github/`, `.agents/`, `docs/prompts/`, or `docs/decisions/`.
- **Zero Fabrication:** Cite exact line numbers in `node_modules/occt-wasm/dist/*.d.ts` for every OCCT API claim. Label any npm package runtime behavior not tested locally as `Unverified — needs 15-minute install spike in M3.2`.
- **North Star Lock:** Respect Z-up canonical `mm`, headless `packages/kernel` isolation, zero-copy `Transferable` Worker buffers, and `horology`/`machining`/`leather` precision profiles.

## Definition of Done
- `docs/research/R5-sketcher-ui-and-m3-brep-topology.md` written with all 3 parts complete, including exact TypeScript interfaces for `M2.3a`/`M2.3b` Worker protocol, exact `occt-wasm@5.18.1` `.d.ts` line citations for `M3.1`, a clear `Polygon2DKernel` recommendation for `M3.2`, and a proposed ADR `010` outline for `@planner`.
- Concise summary of key decisions and any remaining `Unverified` spikes returned in chat.
```
