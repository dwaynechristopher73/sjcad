# Wave 12 Phase 12A — Track C (`W12-CORPUS-REMEDIATION`, `feat/wave-12-track-c`) — `F-02` Exact Native OCCT Curve & UUID Remediation + `X-05` Staged Healing & `tessellateRelative` Guard

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances)*
- `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md` *(§7 locked `F-02`/`X-05` `>= 99%`, `volRel <= 1e-5`, `0` crashes, `0` leaks, honest ceiling rule)*
- `docs/decisions/022-wave-12-v1-1-architecture.md` *(§4 `F-02` & `X-05` remediation architecture, `+0 B` WASM rebuild, `<= +1,200 B` `cad.worker` cap)*
- `docs/research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md` *(§4.1 exact 4 `F-02` failure buckets; §4.2 already-compiled `occt-wasm@5.18.6-sjcad.1` `fixShape`/`healSolid`/`removeDegenerateEdges`/`tessellateRelative` APIs)*
- `docs/analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md` *(§3.3 compute/RSS envelopes; §5 Brief `H8-T1`, `H8-T7`)*
- `docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md` *(Phase 12A Disjoint File Ownership `A ∩ B = A ∩ C = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-12-track-c` (branched off post-Stage-0 `main` concurrently with Track A and Track B, `workspace: "share"`).
- **Context Budget:** Target `48–60%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-c.md`).
- **Writable Allowlist (strictly `packages/kernel/**` ONLY + own session handoff):**
  - `packages/kernel/src/sketch/profile-extractor.ts` *(additive `'ellipse'` & `'bspline'` `SketchProfileSegment` variants)*
  - `packages/kernel/src/port/brep-kernel.ts` *(opt-in `healImportedShape()` port method)*
  - `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(`#buildWireFromLoop` exact `makeEllipseArc`/`makeBSplineEdge`, `healImportedShape()`, `tessellate({ relative })` passthrough; keep `cad.worker` Br11 delta **`<= +1,200 B`**!)*
  - `packages/kernel/src/bench/fusion-gallery-translator.ts`
  - `packages/kernel/scripts/replay-corpora-worker.mjs`
  - `packages/kernel/scripts/replay-corpora.mjs`
  - `packages/kernel/tests/bench-fusion-translator.test.ts` *(and/or new `packages/kernel/tests/bench-fusion-remediation.test.ts`)*
  - `packages/kernel/tests/step-healing.test.ts` *(new — offline unit & regression tests)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-c.md`
- **Read-Only Reference:** `packages/kernel/src/bench/{metric-registry,corpus-manifest}.ts`, `node_modules/occt-wasm/dist/{index.d.ts,raw-types.d.ts}`, `.corpus-cache/` *(out-of-git local cache ONLY for optional diagnostic spike — NEVER commit any file from `.corpus-cache/`!)*.
- **Strictly Forbidden:** **ANY file outside `packages/kernel/**`** (except own session report), `packages/kernel/tests/w11-group-q-tools.test.ts` *(exclusively owned by Track B — guarantees `B ∩ C = ∅`)*, `packages/kernel/src/bench/metric-registry.ts`, `packages/kernel/src/bench/corpus-manifest.ts`, `packages/kernel/package.json`, `packages/kernel/src/sketch/sketch-spline*.ts`, `wasm/**` (`+0 B` WASM rebuild!), `.corpus-cache/**`, `packages/{app,leather,horology,interchange,assembly,cam}/**`, `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, Coordinator-Only files (`docs/benchmarks/**`, `CURRENT-STATE.md`, etc.).

---

## Goal
Based on the architecture, `R15` §4, `A8` §3.3 / `H8-T7`, and strict `packages/kernel/**` allowlist above, eliminate the software/translator root causes behind `F-02` (`91.42%` -> targeting `>= 99%`) and `X-05` (`96.6%` -> targeting `>= 99%`, `0` crashes) using exact native OCCT curves (`makeEllipseArcOriented`/`makeBSplineEdge`), Fusion `extrude_bodies` UUID scoping, signed `TwoSides` interval extrusion, loop-repair fixes, and already-compiled `occt-wasm@5.18.6-sjcad.1` shape healing + `tessellateRelative` pre-mesh guarding — with **`+0 B` WASM rebuild**, **`cad.worker` delta `<= +1,200 B`** (`P-18 <= 471,200 B`), **`0` weakened tolerances**, **`0` corpus CAD files in Git**, and **`0` network calls in PR CI**.

## Technical Specification

1. **`F-02` Exact Native OCCT Curve Edges (`profile-extractor.ts`, `occt-wasm-kernel.ts`, `fusion-gallery-translator.ts`):**
   - Extend `SketchProfileSegment` in `packages/kernel/src/sketch/profile-extractor.ts` additively (100% backward-compatible) with `'ellipse'` (`center`, `majorAxisDir`, `majorRadius`, `minorRadius`, `startAngle`, `endAngle`, `ccw`, `start`, `end`) and `'bspline'` (`degree`, `controlPoints`, `weights`, `knots`, `multiplicities`, `periodic`, `start`, `end`).
   - In `OcctWasmBRepKernel.#buildWireFromLoop()` (`packages/kernel/src/adapter/occt-wasm-kernel.ts`):
     - `'ellipse'`: lift `center`, `majorAxisDir`, and `normal` (`seg.ccw ? frame.normal : -frame.normal`) into 3D; enforce **`majorRadius >= minorRadius`** (swap axes & shift angles by `±π/2` if `minorRadius > majorRadius` so OCCT `gp_Elips` never throws `Standard_ConstructionError`), and call `this.#occt.makeEllipseArc(center3D, normal3D, majorR, minorR, startAngle, endAngle, xDir3D)`.
     - `'bspline'`: lift 2D `controlPoints` to 3D flat poles, pass uniform weights when non-rational, and call `this.#occt.makeBSplineEdge(poles3D, weights, uniqueKnots, multiplicities, degree, periodic)`.
   - In `fusion-gallery-translator.ts`: emit native `'ellipse'` and `'bspline'` segments directly (collapsing Fusion's repeated knot vector into `(uniqueKnots, multiplicities)`), retaining adaptive polyline fallback **only** if OCCT rejects a malformed upstream spline.

2. **`F-02` `extrude_bodies` UUID Scoping, Signed `TwoSides` Interval & Loop-Repair Fixes (`fusion-gallery-translator.ts`, `replay-corpora-worker.mjs`):**
   - **Signed `TwoSides` Interval:** For non-tapered `TwoSidesFeatureExtentType`, compute `z1 = +dist1`, `z2 = -dist2`, `zMin = Math.min(z1, z2)`, `zMax = Math.max(z1, z2)` and perform ONE exact extrusion from `zMin` to `zMax` (handling all `24` `(pos,neg)`, `(neg,pos)`, `(neg,neg)` cases without coplanar fuse defects). For same-side tapered prisms (`z1 * z2 > 0`), subtract the smaller-magnitude tapered prism from the larger.
   - **`extrude_bodies` UUID Tracking:** Parse `entity.extrude_bodies` and `entity.bodies` into `TranslatedFusionExtrudeOp` (`affectedBodyIds`, `resultBodyIds`). Track `activeBodyMap: Map<string, ShapeId>` in `replay-corpora-worker.mjs` (spatial AABB fallback ONLY for synthetic fixtures without UUIDs):
     - `newBody`: bind resulting solid(s) to new UUIDs in `op.extrude_bodies`; fuse multi-profile solids **only** when `op.extrude_bodies.length === 1` (preventing false body-count collapse on tangent-touching distinct bodies).
     - `cut` / `intersect`: execute strictly against bodies whose UUID is in `op.extrude_bodies`, preserving untouched sibling bodies; apply `healImportedShape()` fallback on grazing coplanar cut faces instead of silently dropping bodies.
     - `join`: fuse strictly with `op.extrude_bodies` and call `kernel.unwrapSolids(fused)` afterward so disjoint compounds remain tracked cleanly.
   - **Loop-Repair Fixes (`fusion-gallery-translator.ts`):**
     - Staged endpoint chain-snap `1e-2 -> 5e-2 mm` ONLY when `gap < 0.5%` of loop perimeter (inserting an explicit micro-bridge `Line3D` when `1e-2 < gap <= 5e-2 mm`, leaving valid `<= 1e-2 mm` loops unchanged).
     - Generalize back-and-forth zero-area slit-bridge splitting to arbitrary-curve loops (any reversed `Line3D` pair `A->B` / `B->A` within `1e-4 mm` inside an `is_outer: true` loop splits cleanly into outer CCW + inner CW hole loop).
     - Support `outerLoops.length > 1` by emitting `k` separate `SketchProfileRegion` entries (assigning hole loops by 2D point-in-loop containment).
     - Run `'world'` vs `'local'` `coordMode` auto-detection across **all** curves in a sketch rather than a single profile.

3. **`X-05` Staged `healImportedShape()` & Pre-Mesh `tessellateRelative` Guard (`brep-kernel.ts`, `occt-wasm-kernel.ts`, `replay-corpora-worker.mjs`, `replay-corpora.mjs`):**
   - Add opt-in `healImportedShape(shapeId: ShapeId, options?: { toleranceMm?: number }): { readonly shapeId: ShapeId; readonly healed: boolean; readonly isValid: boolean }` on `BRepKernel` and `OcctWasmBRepKernel`:
     1. Fast path: if `isValid(handle)` is `true`, return unchanged (`0 ms` overhead).
     2. Stage 1: `fixShape(handle)` -> check `isValid`.
     3. Stage 2: `removeDegenerateEdges` -> `fixFaceOrientations` -> `fixShape` -> check `isValid`.
     4. Stage 3: `healSolid(s, toleranceMm)` (`1e-4 mm`, then `1e-3 mm`) -> check `isValid`.
     5. Strictly release every intermediate handle on every normal and throw path (`P-13 = 0`), never mutating the caller's handle. Keep `importStep()` strict by default for `K-08`/`X-03`.
   - In `replay-corpora-worker.mjs` (`evaluateSingleAbcModel`):
     1. Run `healImportedShape()` **before** `tessellate()` to clear malformed edges/pcurves prior to `BRepMesh`.
     2. Inspect `getBoundingBox(shapeId)` and `subShapeCount(shapeId, 'face')`: keep `linearDeflection: 0.05, angularDeflection: 0.5` for compact models (`maxDiagMm <= 500 && faceCount <= 500`), and switch to `relative: true` (`tessellateRelative`, `linearDeflection: 0.002, angularDeflection: 0.5`) for large/high-face assemblies.
     3. Preserve `50`-model subprocess chunks, `1.5 GB` RSS recycle (`<= 2.5 GB` hard ceiling), `P-13 = 0`, `0`-face wireframe STEP honestly marked `valid: false`, and strict `replayedShapeId !== refShapeId` anti-gaming invariants.

4. **Offline Unit/Regression Tests (`bench-fusion-remediation.test.ts`, `step-healing.test.ts`):**
   - Keep `100%` of PR CI tests offline (`0` network calls, `0` `.corpus-cache/` dependency):
     - Exact OCCT native ellipse (including `minorRadius > majorRadius` swap, CW/CCW, full closed) and clamped/periodic BSpline extrusion proving `volRel <= 1e-8` (vs `1e-5` gate).
     - Signed `TwoSides` `[+12.7, +38.1]` exact volume `25.4 * A` and `(neg, pos)` / `(neg, neg)` cases.
     - Multi-body `extrude_bodies` selective `Cut` preserving an overlapping sibling body, `NewBody` multi-profile non-collapse when `extrude_bodies.length === 2`, arbitrary-curve slit-bridge splitting, and `outerLoops.length > 1` containment.
     - `healImportedShape()` fast-path (`healed: false`), multi-stage healing cleanup with strict `P-13 = 0` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`), and `tessellate({ relative: true })` large-model guard.
   - If local `.corpus-cache/` is present on the desktop workstation, run an informational diagnostic spike and record exact measured `F-02`/`X-05` numbers and any residual upstream failures in Track C's session report (never committing `.corpus-cache/` files or `docs/benchmarks/corpora/*.json`, which Stage Close owns).

## Non-Goals
- Do not touch any file outside `packages/kernel/**` (except Track C's session handoff report).
- Do not rebuild `occt-wasm` (`+0 B` WASM), weaken `>= 99%` or `volRel <= 1e-5` in `metric-registry.ts`, commit any corpus CAD file, or make network calls during `npm run verify`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-c.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H8` `H8-T1`, `H8-T7` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** All offline `F-02`/`X-05` regression tests pass (`volRel <= 1e-8` on exact OCCT ellipse/BSpline extrusions, exact signed `TwoSides` volume, selective `extrude_bodies` `Cut`, `healImportedShape` + `tessellateRelative` with `P-13 = 0`), `npm run verify` & `npm run test:coverage` pass, and `check-bundle-size.mjs` reports `cad.worker` growth **`<= +1,200 B`** (`P-18 <= 471,200 B`, `+0 B` WASM); certified by **both `@jay` and `@hamilton` (`H8-T1`, `H8-T7`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside `packages/kernel/**` (plus Track C's session report), `metric-registry.ts`, `corpus-manifest.ts`, and `wasm/**` have `0` diffs, `0` corpus CAD files are staged, and `0` network calls occur during `npm run verify`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Tests prove `minorRadius > majorRadius` ellipse input does not throw `Standard_ConstructionError`, `replayedShapeId === refShapeId` self-comparison remains rejected, `0`-face wireframe STEP stays honestly `valid: false`, and malformed-spline fallback releases all intermediate WASM handles (`P-13 = 0`).
