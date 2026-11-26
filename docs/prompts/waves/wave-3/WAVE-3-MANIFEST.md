# Wave 3 Manifest — Milestone 3 Close (`M3.4c-DOC`), NURBS Surfacing (`M4.1`), Laser/Plotter Handoff (`M4.4`) & Workbench Studio UI (`M4-UI`)

- **Wave ID:** `wave-3`
- **Architecture Contract:** [ADR 012](../../../decisions/012-multi-team-wave-architecture.md) (Multi-Team Parallel Wave Architecture), [ADR 011](../../../decisions/011-competitive-benchmarks-and-parity-gates.md) (Competitive Benchmarks & Parity Gates), [ADR 013](../../../decisions/013-test-strength-gates.md) (Test-Strength Gates), [ADR 006](../../../decisions/006-surfacing-and-leathercraft.md) (Surfacing & Leathercraft), [ADR 008](../../../decisions/008-manufacturing-and-cam.md) (Manufacturing Interchange & CAM), and [`.agents/rules/05-swarm-preference.md`](../../../../.agents/rules/05-swarm-preference.md) (Swarm-First Execution).
- **Prerequisite Base:** Verified green `main` after Wave 2 close (`1fc6c40` / `ebdacc1`), `docs/plan-wave-3` merge, AND the 20-LOC non-exhaustive UI switch seam prep (`chore/wave-3-seam-prep` on `packages/app/src/ui/{dom,feature-tree,timeline,state}.ts`) so Track A can widen `FeatureKind` and `ExtrudeExtent` in `packages/kernel/src/document/feature-schema.ts` without breaking `npm run typecheck` in isolated worktrees.
- **Default Execution Mode:** **Mode A — Native Mega-Swarm** (spawn 4 named builder workers `builder-track-a`..`builder-track-d`, each in `workspace: "share"`, plus independent `verifier` in `workspace: "inherit"`). Mode B (`npm run wave:worktrees`) remains supported as an optional multi-chat alternative.
- **UI Isolation Guarantee:** **ONLY Track D (`M4-UI`) touches `packages/app/**` and `docs/handson/**`.** Tracks A, B, and C are 100% headless (`Layer 2: N/A (kernel-only slice)`). Track D owns mandatory ADR `009`/`013` Layer 2 hands-on visual verification (`07-m4-studio-params-export` new script + full `01`–`07` regression, `01`–`06` goldens byte-identical).
- **Zero Cross-Track Runtime Coupling Guarantee:**
  - Track A (`M3.4c-DOC`) consumes only Wave 2 Track B's already-merged `packages/kernel/src/features/**` and keeps `SketchFeatureParams = SketchData` untouched.
  - Track B (`M4.1`) keeps `SketchEntity`, `SketchConstraint`, `ExtendedSketchEntity`, `ExtendedSketchConstraint`, `SketchData`, and `ExtendedSketchData` in `sketch-schema.ts` **100% unchanged**, exporting additive `SketchSplineEntity`, `SketchG2Constraint`, `M4SketchEntity`, `M4SketchConstraint`, and `M4SketchData` from `packages/kernel/src/sketch/sketch-spline.ts` (zero compilation breaks in `packages/app/src/sketch/*`).
  - Track C (`M4.4`) works inside `packages/interchange/src/2d/**` (plus live `@sjcad/leather -> interchange` integration tests in `packages/leather/tests/interchange/lg-e2e-interchange.test.ts` to avoid a cyclic `@sjcad/interchange -> @sjcad/leather` dependency).
  - Track D (`M4-UI`) consumes **exclusively already-merged `main` APIs** (`@sjcad/kernel` `M3.4b`, `@sjcad/leather` `M4.2`/`M4.3`, `@sjcad/interchange` SVG/DXF/Clicker-Die/STEP/STL/3MF). UI for `M4.1` surfacing, `M3.4c` solid features, and `M4.4` HPGL export cleanly queues into Wave 4 once Wave 3 merges.
- **Preservation Notes for Wave 3 Builders:**
  - **Track A (`M3.4c-DOC`):** Preserve `PERF-1b`'s lazy `#getBodyTopology`/`#getBodyMesh` caches (`P-03 <= 50 ms`, `P-04 <= 3 s`, `P-05 <= 100 ms`, `P-16 <= 50 ms`), `E-04` `v0`/`v1` backward-compatible deserialization (optional keys on `KindSequenceCounters`), and `P-13` `0` JS/WASM handle leaks.
  - **Track B (`M4.1`):** Preserve `PERF-1b`'s `#edgeAdjacencyCache`, `HARDEN-FIX-1`'s `#surfaceFlagsCache`/`#runBooleanWithSimplifyFallback`, `PERF-1a`'s `S-05` sparse `LDL^T` drag-solve latency (`<= 4 ms` @ 150 / `<= 16 ms` @ 400 vars), `P-07 <= 1,100 ms` desktop ceiling, and `P-13` `0` JS/WASM handle leaks. Execute ADR `006`'s `occt.offset()` open-face spike honestly inside `occt-wasm-kernel.ts` (fallback: `thickenWithHistory` / TS NURBS normal-offset refit) and record an honest disposition for `S-06` (`planegcs`).
  - **Track C (`M4.4`):** Keep `@sjcad/interchange` 100% headless (`boundaries.test.ts` `5/5` PASS, zero `@sjcad/leather` imports in `packages/interchange/**`, zero external npm packages) and preserve Zero-Fabrication on `OR-02`/`OR-11` (`tonnageFactorTonsPerInch` and press bed dimensions stay optional/parameterized; emit `unknown_factor` when omitted).
  - **Track D (`M4-UI`):** Enforce the **Single-Side Worker Import Guard** — import `@sjcad/leather` and `@sjcad/interchange` runtime code **exclusively inside `packages/app/src/worker/cad.worker.ts`** (never in main-thread UI bundles) so Rollup does not duplicate `clipper2-ts` across `index-*.js` and `cad.worker-*.js` (`P-18 <= 0.500 MB` JS Brotli; currently `0.300 MB` with `200.4 KB` headroom) and heavy `Squish`/nesting runs strictly off-thread (`P-17 = 0` long tasks). Host new studio drawers under the **`INSPECT` ribbon tab** (never activated in `01`–`06`) so all `32/32` goldens in `01`–`06` remain `0.0000%` byte-identical.

---

## 1. Track Summary & Exit Gates

| Track | Slice ID | Class | Branch | Primary Package(s) | ADR 011 / Owner Gates | Brief |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **Track A** | `M3.4c-DOC` | `kernel-only` | `feat/wave-3-track-a` | `@sjcad/kernel` (`document`) | **`F-01`** (`100%` Solid/Param matrix + 50-feature parametric part, **closes Milestone 3**), `G-03`, `OR-03` draft feature, `OR-04` hole DRO metadata, `F-07`, `F-08`, `E-04`, `K-11`, `P-13`; unblocks `MG-3`/`MG-4`/`HG-1` | [track-a-m3-4c-doc-wiring.md](./track-a-m3-4c-doc-wiring.md) |
| **Track B** | `M4.1` | `kernel-only` | `feat/wave-3-track-b` | `@sjcad/kernel` (`surfacing`, `port/brep-kernel.ts`, `adapter/occt-wasm-kernel.ts`, `sketch`) | **`S-02`** (`G2` = 21 constraints), **`S-03`** (fit/control-point splines = `100%`), **`U-01`** (`G0 <= brepTol`, `G1 <= 0.05 deg`, `G2 <= 1%`), **`U-02`** (all 5 surface analysis tools incl. `OR-03` draft map for `MG-4`/`HG-1`), ADR `006` `occt.offset()` spike, `S-06` review, `P-13` | [track-b-m4-1-nurbs-surfacing.md](./track-b-m4-1-nurbs-surfacing.md) |
| **Track C** | `M4.4` | `kernel-only` | `feat/wave-3-track-c` | `@sjcad/interchange` (`2d`) + `@sjcad/leather` (`tests/interchange`) | **`X-14`** (`BEAT`, HPGL `40 plu/mm` + drag-knife tip `<= 0.05 mm`), **`C-10`** (`BEAT`, drag/tangential knife kinematics `<= 0.05 mm`), `OR-02`/`OR-11` clicker-die press-tonnage & envelope validation (`20-ton`/`40-ton` Herman Schwabe, Zero-Fabrication), `LG-1`..`LG-5` interchange validation | [track-c-m4-4-hpgl-and-clicker-die.md](./track-c-m4-4-hpgl-and-clicker-die.md) |
| **Track D** | `M4-UI` | **`UI-touching`** | `feat/wave-3-track-d` | `@sjcad/app` (`worker`, `ui`, `viewport`, `tests`, `e2e`, `handson`) | Workbench UI for `M3.4b` Parameters & Timeline Reorder, `M4.2` Unroll/`Squish` 3D strain heatmap, `M4.3` Leathercraft & Hide Nesting Studio, Tier-1 SVG/DXF/Clicker-Die/STEP export; `E-01`, `E-05`, `P-17`, `P-18 <= 0.500 MB`, `Q-05` (`01`–`07` PASS, `01`–`06` goldens untouched) | [track-d-m4-ui-studio-and-params.md](./track-d-m4-ui-studio-and-params.md) |

---

## 2. Disjoint File Ownership Matrix (Zero Pairwise Overlap Proven)

Every file path below belongs to **at most one** Wave 3 track. Any edit outside a track's assigned allowlist fails pre-merge `@verifier` audit.

| Track | Owned Source & Config Allowlist | Owned Test, Golden & Handoff Allowlist |
| :--- | :--- | :--- |
| **Track A** (`M3.4c-DOC`) | `packages/kernel/src/document/feature-schema.ts`<br>`packages/kernel/src/document/document-session.ts`<br>`packages/kernel/src/document/document-persistence.ts`<br>`packages/kernel/src/document/timeline-reorder.ts`<br>`packages/kernel/src/document/parameter-bindings.ts` | `packages/kernel/tests/m3-4c-doc-*.test.ts`<br>`packages/kernel/tests/bench-group-f-f01.test.ts`<br>`packages/kernel/tests/timeline-reorder.test.ts` *(update `featureNodeToInput` switch)*<br>`packages/kernel/tests/bench-group-f.test.ts` *(update `featureNodeToInput` switch)*<br>`docs/handoffs/sessions/*-wave-3-track-a.md` |
| **Track B** (`M4.1`) | `packages/kernel/src/surfacing/**` *(new dir + subpath barrel `src/surfacing/index.ts`)*<br>`packages/kernel/src/port/brep-kernel.ts` *(strictly additive methods/types only)*<br>`packages/kernel/src/adapter/occt-wasm-kernel.ts` *(strictly additive methods only)*<br>`packages/kernel/src/sketch/sketch-spline.ts` *(new file)*<br>`packages/kernel/src/sketch/profile-extractor.ts`<br>`packages/kernel/src/sketch/sketch-modify.ts`<br>`packages/kernel/src/sketch/solver/sketch-solver.ts`<br>`packages/kernel/src/sketch/solver/constraints.ts`<br>`packages/kernel/src/sketch/solver/dogleg-solver.ts` | `packages/kernel/tests/m4-1-*.test.ts`<br>`docs/handoffs/sessions/*-wave-3-track-b.md` |
| **Track C** (`M4.4`) | `packages/interchange/src/2d/knife-kinematics.ts` *(new file)*<br>`packages/interchange/src/2d/hpgl-exporter.ts` *(new file)*<br>`packages/interchange/src/2d/clicker-die.ts` *(additive press-envelope / multi-die polish)*<br>`packages/interchange/src/2d/export-2d-ir.ts` *(additive `'DRAG_KNIFE_TIGHT_RADIUS'` & HPGL MIME only)* | `packages/interchange/tests/2d/hpgl-exporter.test.ts`<br>`packages/interchange/tests/2d/knife-kinematics.test.ts`<br>`packages/interchange/tests/2d/lg-interchange-validation.test.ts`<br>`packages/leather/tests/interchange/lg-e2e-interchange.test.ts`<br>`docs/handoffs/sessions/*-wave-3-track-c.md` |
| **Track D** (`M4-UI`) | `packages/app/package.json` *(sole owner: internal `"@sjcad/interchange": "*"` & `"@sjcad/leather": "*"` only; zero external npm deps)*<br>`package-lock.json` *(sole Wave 3 lockfile owner)*<br>`packages/app/src/**` | `packages/app/tests/**`<br>`packages/app/e2e/m4-studio-and-params.spec.ts`<br>`packages/app/handson/scripts/07-m4-studio-params-export.handson.ts`<br>`docs/handson/scripts/07-m4-studio-params-export.md`<br>`docs/handson/goldens/07-m4-studio-params-export/**`<br>`docs/handson/reports/*-wave-3-track-d-*.md`<br>`docs/handoffs/sessions/*-wave-3-track-d.md` |

### Forbidden Shared Files (Coordinator-Only During Wave 3)
**NO Wave 3 builder track may modify any of the following files:**
- `docs/architecture/NORTH-STAR.md` *(immutable charter)*
- `docs/handoffs/CURRENT-STATE.md`
- `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/**`
- `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
- `packages/kernel/src/index.ts`, `packages/interchange/src/index.ts`, `packages/interchange/src/2d/index.ts`, `packages/leather/src/index.ts` *(shared package root/subpath barrels — Coordinator wires re-exports in `chore/wave-3-close`; track tests import from their new module paths or subpath barrels `../src/surfacing/index.js`, `../../src/2d/hpgl-exporter.js`, etc.)*
- `packages/kernel/src/sketch/sketch-schema.ts`, `packages/kernel/src/sketch/sketch-project-text.ts`, `packages/kernel/src/sketch/solver/sparse-linear-algebra.ts` *(frozen on `main` during Wave 3 to guarantee zero breakage in `packages/app/src/sketch/*`)*
- `packages/kernel/src/features/**`, `packages/kernel/src/parameters/**`, `packages/kernel/src/document/feature-registry.ts`, `packages/kernel/src/bench/**`, `packages/kernel/tests/boundaries.test.ts`, `packages/kernel/package.json`
- `packages/leather/src/**`, `packages/leather/package.json` *(read-only inputs for Tracks C & D)*
- `packages/interchange/src/3d/**`, `packages/interchange/package.json`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`
- `docs/handson/goldens/01-*/**` through `docs/handson/goldens/06-*/**` *(locked Ubuntu 24.04.5 LTS baselines — must remain byte-identical)*
- Root `package.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

> **Disjointness Proof:**
> - `packages/kernel`: Track A owns `src/document/{feature-schema,document-session,document-persistence,timeline-reorder,parameter-bindings}.ts` and `tests/{m3-4c-doc-*,bench-group-f-f01,timeline-reorder,bench-group-f}.test.ts`. Track B owns `src/surfacing/**`, strictly additive methods in `src/port/brep-kernel.ts` & `src/adapter/occt-wasm-kernel.ts`, `src/sketch/{sketch-spline,profile-extractor,sketch-modify}.ts`, `src/sketch/solver/{sketch-solver,constraints,dogleg-solver}.ts`, and `tests/m4-1-*.test.ts`. `src/index.ts`, `src/sketch/sketch-schema.ts`, `src/features/**`, and `package.json` are untouched. Pairwise intersection = `∅`.
> - `packages/interchange` & `packages/leather/tests/interchange`: Track C exclusively (`src/index.ts` and `src/2d/index.ts` are Coordinator-only). Tracks A, B, D have zero overlap. Pairwise intersection = `∅`.
> - `packages/app`, `package-lock.json`, & `docs/handson`: Track D exclusively (excluding locked goldens `01`–`06`). Tracks A, B, C have zero overlap. Pairwise intersection = `∅`.

---

## 3. Recommended Merge Order & Post-Wave Close

0. **Prerequisite on `main` (Pre-Wave Seam Prep — `chore/wave-3-seam-prep`):** Defensive `default:` fallbacks in `packages/app/src/ui/{dom,feature-tree,timeline,state}.ts` (`resolveFeatureIcon`, `createDraftFromFeature`, `formatFeatureSummary`, and `ExtrudeExtent` guard) verified green on `main` before Wave 3 worktrees branch.
1. **Merge 1 — Track D (`feat/wave-3-track-d`):** Sole owner of `packages/app/package.json` & `package-lock.json` workspace metadata + `M4-UI` + Layer 2 `01`–`07` PASS report. Landing first locks workspace resolution cleanly for CI and validates `P-18 <= 0.500 MB` early.
2. **Merge 2 — Track C (`feat/wave-3-track-c`):** Adds `M4.4` HPGL/PLT exporter, drag/tangential knife kinematics (`X-14`, `C-10`), clicker-die press-envelope validation (`OR-02`/`OR-11`), and `LG-1`..`LG-5` interchange tests.
3. **Merge 3 — Track A (`feat/wave-3-track-a`):** Wires `M3.4c-DOC` into `DocumentSession` + persistence + parameter bindings + timeline reorder, closing Milestone 3 (`F-01` 50-feature part).
4. **Merge 4 — Track B (`feat/wave-3-track-b`):** Adds `M4.1` NURBS surfacing core, sketch splines + `G2` (`S-02`/`S-03`), `U-01` patch continuity, and all 5 `U-02` surface analysis tools (incl. `OR-03` draft map).
5. **Merge 5 — Coordinator Wave-3 Close (`chore/wave-3-close`):**
   - Wire root re-exports in `packages/kernel/src/index.ts` (`./surfacing/index.js`, `./sketch/sketch-spline.js`, new `M3.4c-DOC` schema types) and `packages/interchange/src/2d/index.ts` + `packages/interchange/src/index.ts` (`./hpgl-exporter.js`, `./knife-kinematics.js`).
   - Run full `npm run verify` + `npm run test:coverage` + `npm run bench` (auto-ingesting `F-01`, `S-02`, `S-03`, `U-01`, `U-02`, `X-14`, `C-10` into `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/`).
   - Run Milestone 3 & Milestone 4 Close checks (per ADR `011` §9 & ADR `013` §1/§7: review Declared Gaps register, verify zero failing `MUST-MATCH` metrics other than owner-waived `P-07 <= 1,100 ms`, and run nightly/milestone-close StrykerJS `npm run test:mutation` if within context budget).
   - Update `docs/handoffs/CURRENT-STATE.md` and `docs/roadmap/MASTER-ROADMAP.md` (marking Milestone 3 & Milestone 4 core complete), then advance `docs/prompts/NEXT-CHAT.md` to **Wave 4 Planning (`INFRA-WASM-1` `P-07 <= 500 ms` + `M5.1` Assemblies + `M4.1`/`M3.4c` UI Integration)**.

---

## 4. Launch Commands

### Mode A — Native Mega-Swarm *(Default per `.agents/rules/05-swarm-preference.md`)*
Start a fresh Gemini session from `docs/prompts/NEXT-CHAT.md`:
- Coordinator loads `swarm_pane`, sets Swarm title `"Wave 3: M3 Close, M4.1 Surfacing, M4.4 & M4-UI"`, spawns 4 disjoint builders (`builder-track-a`..`builder-track-d`) each with `workspace: "share"`, and populates `.system_generated/swarm/plan.json`.
- Upon track completion, Coordinator spawns an independent `verifier` (`workspace: "inherit"`) to enforce ADR `009`/`011`/`012`/`013` gates (Layer 1 `npm run verify`, Track D Layer 2 `01`–`07` desktop visual QA, strict Disjoint Ownership diff check, and GitHub Actions Layer 3 CI), merges green PRs in Section 3 order, and executes `chore/wave-3-close`.

### Mode B — Optional Parallel Chats (`npm run wave:worktrees`)
```bash
npm run wave:worktrees create wave-3 track-a --base main
npm run wave:worktrees create wave-3 track-b --base main
npm run wave:worktrees create wave-3 track-c --base main
npm run wave:worktrees create wave-3 track-d --base main
npm run wave:worktrees status
```
