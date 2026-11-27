# Wave 7 Manifest — `M6.3` Movement Kinematics & `HG-3` (`M6.3-MOVEMENT-KINEMATICS`), `M7.1` Multi-Axis CAM Core (`M7.1-CAM-CORE`), and Horology Workbench UI (`W7-UI-HOROLOGY`)

- **Wave ID:** `wave-7`
- **Architecture Contract:** [ADR 017](../../../decisions/017-m6-3-kinematics-m7-1-cam-and-wave-7-architecture.md), [R10](../../../research/R10-m6-3-kinematics-w7-ui-horology-and-m7-1-cam-prep.md), [A3](../../../analysis/A3-wave-7-bundle-strategy-kinematics-and-cam-readiness.md), [ADR 007](../../../decisions/007-horology-and-assemblies.md), [ADR 008](../../../decisions/008-manufacturing-and-cam.md), [ADR 009](../../../decisions/009-live-browser-and-ci-verification.md), [ADR 011](../../../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../../../decisions/012-multi-team-wave-architecture.md), [ADR 013](../../../decisions/013-test-strength-gates.md), [ADR 016](../../../decisions/016-m6-horology-and-wave-6-architecture.md), and [`.agents/rules/05-swarm-preference.md`](../../../../.agents/rules/05-swarm-preference.md).
- **Prerequisite Base:** Verified green `main` after Wave 6 close (`a59dfdae`, `87/112` scorecard `87/87 PASS`, `P-18 = 456,860 B` JS / `4,620,162 B` WASM), `docs/plan-wave-7` merge, **AND** the mandatory Pre-Wave 7 Seam Prep PR (`chore/wave-7-seam-prep`, Section 2 below) merged green on `main` (`P-18 <= 439,500 B` App JS across strictly `3` `.js` assets, `50/50` Layer 2 `01`–`10` `0.0000%` diff, desktop perf sanity PASS, dual `@jay` + `@hamilton` sign-off) before Wave 7 builder worktrees branch.
- **Default Execution Mode:** **Mode A — Native Mega-Swarm** (Founding Fathers roster per `.agents/rules/05-swarm-preference.md`: spawn 3 Continental Army builders `washington-track-a`, `washington-track-b`, `washington-track-c` in isolated `workspace: "share"` worktrees + independent certifying reviewers `jay-verifier` and `hamilton-analyst` in `workspace: "inherit"`). Mode B (`npm run wave:worktrees`) remains supported as an optional multi-chat alternative.
- **Mandatory Dual Build-Gate Sign-Off (Pillar 3 Rule):** NO PR in Wave 7 (Seam Prep, Track A, Track B, Track C, or Wave 7 Close) may merge onto `main` without **BOTH**:
  1. **`@jay` (`jay-verifier`):** **`CERTIFIED PASS`** (ADR `009`/`011`/`012`/`013`/`017` 3-layer QA, strict Disjoint File Ownership `git diff --name-only`, `npm run verify`, `P-18` hard caps, Layer 2 `01`–`11` on Track C, and Layer 3 CI `< 7m30s` `coverage`), **AND**
  2. **`@hamilton` (`hamilton-analyst`):** Pillar 3 Brief `H4` **`METROLOGY & CONVERSION CERTIFIED PASS`** (sub-unit accuracy down to the active profile floor — `1e-6 mm`/`1e-9` `A-08` horology, `<= 1e-3 mm` `C-02` & `0` gouges `C-05` CAM, UI-to-kernel-to-export parity & 1:1 AP242 STEP/`H-06`/`H-07` conversion fidelity on `W7-UI`).
- **UI Isolation & Zero Cross-Track Coupling Guarantee:**
  - **ONLY Track C (`W7-UI-HOROLOGY`) touches `packages/app/**` and `docs/handson/**`.** Tracks A and B are 100% headless (`Layer 2: N/A (kernel-only slice)`), adding **`+0 B`** to `packages/app/dist/assets/`.
  - **Track A (`M6.3-MOVEMENT-KINEMATICS`)** writes strictly under `packages/horology/src/kinematics/**` and `packages/horology/tests/m6-3-*.test.ts` (consuming already-merged `M6.1`/`M6.2`, `@sjcad/assembly`, `@sjcad/interchange`, `@sjcad/kernel`; zero edits to existing `@sjcad/horology` files or `@sjcad/cam`).
  - **Track B (`M7.1-CAM-CORE`)** writes strictly under `packages/cam/src/{library,ir,toolpaths,sim}/**` and `packages/cam/tests/m7-1-*.test.ts` (consuming `@sjcad/kernel` + Seam Prep's `@sjcad/interchange`; zero imports from `@sjcad/horology` or edits to `packages/cam/src/index.ts`).
  - **Track C (`W7-UI-HOROLOGY`)** consumes **exclusively already-merged `main` `M6.1` + `M6.2` `@sjcad/horology` APIs** strictly off-thread inside `cad.worker.ts` (**BANNING** `buildMg2GearReducerAssembly` & `buildHg2JewelArborSubassembly` to avoid the `+9,824 B` monolith trap!) with zero imports of Track A (`M6.3`) or Track B (`M7.1`).

---

## 1. Track Summary & Exit Gates

| Track | Slice ID | Class | Branch | Primary Package(s) | ADR 011 / Owner / Metrology Gates | Target Context | Brief |
| :--- | :--- | :---: | :--- | :--- | :--- | :---: | :--- |
| **Track A** | `M6.3-MOVEMENT-KINEMATICS` | `kernel-only` | `feat/wave-7-track-a` | `@sjcad/horology` (`src/kinematics`) | **`A-08 <= 1e-9`** (4-stage going train w/ `angularTolRad: 1e-11`, `internalStopTol: 1e-13` + DAG predictor), Swiss lever + co-axial + chronometer detent 3D B-Rep escapements (`maxTol <= 1e-4 mm`, draw/lock/drop/lift/banking checks), 48-month perpetual calendar `cam_follower` (`<= 1e-6 mm`), clean-room **`HG-3`** ETA 6497-1 class movement (`36.60×4.50 mm`, 17 jewels, `18,000 A/h`, `12`-step/stage `Common(fuzzy=0)` split across `45_000 ms` `it(...)` blocks, **never** `distanceBetween`, `H-04`/`H-06`/AP242/`H-07` `0` G-code), out-of-git OM10 (`CC-BY-SA-3.0`)/ML01 `.corpus-cache/` Zero-Fabrication skip, **`P-13 = 0`**, **`+0 B` JS**, Dual `@jay`+`@hamilton` PASS | `~54–64%` | [track-a-m6-3-movement-kinematics.md](./track-a-m6-3-movement-kinematics.md) |
| **Track B** | `M7.1-CAM-CORE` | `kernel-only` | `feat/wave-7-track-b` | `@sjcad/cam` (`library`, `ir`, `toolpaths`, `sim`) | Tool Library (`sourceTag: 'reference-default'`) + Stock/WCS + controller-agnostic `CamProgram`/`ToolpathMove` IR (**`0` G-code strings** before `M7.3` `OR-08`), **`C-01`** (100% 2.5D & 3-axis rows incl. `G-10` rest/pencil/thread-mill), **`C-03 === 100%`** analytic `G2`/`G3` arcs, multi-island `Clipper2PolygonKernel` pocketing, **`C-06 <= target + 2°`** adaptive clearing, hybrid `getFaceSurfaceData()` + upward-culled SoA BVH + adaptive chord 3-axis drop-cutter (**`C-02 <= 1e-3 mm`**, **`C-09 <= 10 s`** desktop), `Float32Array` Z-Map simulator (`<= 16M` `64 MiB` auto / `<= 25M` `100 MiB` cap, **`C-05` `0` gouges across 10 parts** + seeded catch), **`C-10`** bridge reusing `knife-kinematics.ts`, **`P-13 = 0`**, **`+0 B` JS**, Dual `@jay`+`@hamilton` PASS | `~52–62%` | [track-b-m7-1-cam-core.md](./track-b-m7-1-cam-core.md) |
| **Track C** | `W7-UI-HOROLOGY` | **`UI-touching`** *(sole `packages/app/**` & `docs/handson/**` owner)* | `feat/wave-7-track-c` | `@sjcad/app` (`src`, `tests`, `e2e`, `handson`) | **`P-18 <= 464,000 B` App JS hard cap** (`>= 36.0 KB` direct M7 reserve, strictly `3` `.js` assets), **`buildMg2GearReducerAssembly`/`buildHg2JewelArborSubassembly` BANNED** from `cad.worker.ts`, 6-package Single-Side Worker Guard `0` violations, compact 3-tab hidden-by-default `HorologyPanel` (`panel-helpers.ts`) w/ `classical-reference`/`reference-default` badges + `H-06` + lean `HG-2` pair + AP242/`H-07` (`0` G-code), ADR `016` §4 `horology` mixed-scale viewport deflection clamp (`bboxDiagMm > 100 mm`), `.ribbon-group-horology-overflow` (`left: 1120px; top: 184px; height: 60px;`), `assembly-panel.ts` & `machinery-panel.ts` untouched, **`Q-05`** (`11-w7-horology-workbench` `4/4 PROVED_FAIL`, **`54/54 PASS`** across `01`–`11` w/ `01`–`10` `0.0000%` diff), **`E-01`/`E-05`/`P-17 = 0`/`P-13 = 0`**, Dual `@jay`+`@hamilton` PASS | `~55–63%` *(clean `W7-UI-a`/`W7-UI-b` checkpoint at 70%)* | [track-c-w7-ui-horology.md](./track-c-w7-ui-horology.md) |

---

## 2. Pre-Wave 7 Seam Prep PR (`chore/wave-7-seam-prep` — Mandatory Coordinator Prerequisite on `main`)

Before spawning Wave 7 builders, `@coordinator` merges one bounded Seam Prep PR onto `main` (`0` WASM rebuild, `0` `BRepKernel` edits, `0` behavior regressions):

1. **`M5.2` Warm-Start Grounded-Body Fix (`packages/assembly/src/mate-solver.ts:2287` + `packages/assembly/tests/mate-solver.test.ts`):**
   - Replace `options.warmStartState?.poses[body.id] ?? body.initialPose` with `!body.grounded && options.warmStartState?.poses[body.id] !== undefined ? options.warmStartState.poses[body.id]! : body.initialPose`.
   - Add regression tests verifying grounded driven shafts advance across warm-started `gear_ratio` and `cam_follower` sweeps.
2. **Hamilton's Tier-B `P-18` Structural Bundle Reclamation (`-19,386 B` Net -> `<= 439,500 B` App JS Brotli `q=11`):**
   - **Lever `1B` (`-8,290 B` net):** Create `packages/app/src/viewport/preview-geometry.ts` (~65–90 LOC pure-TS `BufferGeometry` builders + ear-clipping triangulation for concave/holed sketch fills; auto-included by `packages/app/tsconfig.json` `src/**/*.ts`) and replace `BoxGeometry`, `SphereGeometry`, `ExtrudeGeometry`, `ShapeGeometry`, `LatheGeometry`, `WireframeGeometry`, `ArrowHelper`, `Shape`, and `Path` in `packages/app/src/viewport/viewport.ts` (`301, 305, 1724, 2396, 2418, 2432, 2519, 2590`) and `packages/app/src/viewport/surface-analysis-overlay.ts` (`338`).
   - **Lever `1G` (`-4,027 B`):** Extend `packages/app/three-browser-vite-plugin.ts` to also match `/three/build/three.core.js` and strip all 58 browser-unused `toJSON`/`fromJSON` methods with an exact-count build-time assertion.
   - **Lever `1H-ALL` (`-7,326 B`):** Extend `packages/app/three-browser-vite-plugin.ts` (`three.module.js`) to stub `WebGLTextures`, flat-color `WebGLBackground`, and `WebGLUniformsGroups` with exact-match build-time assertions.
3. **Acyclic Workspace Dependency Seams & Lockfile Sync:**
   - Add `"@sjcad/interchange": "*"` to `packages/cam/package.json` (`boundaries.test.ts` stays `5/5`).
   - Add `"@sjcad/horology": "*"` to `packages/app/package.json` (Single-Side Worker Guard already restricts `@sjcad/horology` to `cad.worker.ts`).
   - Run `npm install --package-lock-only` so CI `npm ci` passes cleanly with zero drift.
4. **Optional `DocumentSessionOptions.tessellationResolver` Hook (`packages/kernel/src/document/document-session.ts` + `packages/kernel/tests/wave-7-seam-prep.test.ts`):**
   - Add optional `readonly tessellationResolver?: (bbox: BoundingBox, precisionProfile: PrecisionProfileId, base: TessellationOptions) => TessellationOptions | undefined;` to `DocumentSessionOptions` so Track C (`W7-UI`) can wire `resolveHorologyViewportLinearDeflection` into `DocumentSession` without editing `packages/kernel/**`, while leaving default (`undefined`) and `K-09` behavior 100% untouched. Verify via `packages/kernel/tests/wave-7-seam-prep.test.ts` (including macro `R = 50 mm` sphere protection in `horology` profile and `P-13 = 0`).
5. **Mandatory Pre-Wave 7 Seam Prep Exit Gate:**
   - `npm run verify` green (`0` errors/warnings/skipped, `E-01` & `E-05` PASS, `boundaries.test.ts` `5/5`, `P-13 = 0`).
   - `node scripts/check-bundle-size.mjs` reports strictly **`3` `.js` assets** totaling **`<= 439,500 B` App JS Brotli `q=11`** (`>= 60.5 KB` headroom below immutable `500,000 B`, `dist/sw.js < 5,000 B`).
   - Desktop Layer 2 `npm run test:handson` passes **`50/50 PASS` across `01`–`10` at `0.0000%` golden diff**.
   - Desktop perf sanity PASS (`P-02 <= 800 ms`, `P-07 <= 500 ms`, `P-15 <= 10,000 ms`, `A-03`/`P-10 >= 30 fps`).
   - **Dual Sign-Off:** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H4` `METROLOGY & CONVERSION CERTIFIED PASS`).

---

## 3. Disjoint File Ownership Matrix (Zero Pairwise Overlap Proven)

Every file path below belongs to **at most one** Wave 7 track. Any edit outside a track's allowlist fails pre-merge `@jay` audit.

| Track | Owned Source & Config Allowlist | Owned Test, Golden & Handoff Allowlist |
| :--- | :--- | :--- |
| **Track A** (`M6.3-MOVEMENT-KINEMATICS`) | `packages/horology/src/kinematics/gear-train-kinematics.ts` *(new)*<br>`packages/horology/src/kinematics/escapements.ts` *(new)*<br>`packages/horology/src/kinematics/perpetual-calendar.ts` *(new)*<br>`packages/horology/src/kinematics/hg3-movement.ts` *(new)*<br>`packages/horology/src/kinematics/external-movement-specimens.ts` *(new)* | `packages/horology/tests/m6-3-*.test.ts` *(new)*<br>`docs/handoffs/sessions/*-wave-7-track-a.md` |
| **Track B** (`M7.1-CAM-CORE`) | `packages/cam/src/library/tool-library.ts` *(new)*<br>`packages/cam/src/ir/cam-ir.ts` *(new)*<br>`packages/cam/src/toolpaths/milling-25d.ts` *(new)*<br>`packages/cam/src/toolpaths/knife-cam-adapter.ts` *(new)*<br>`packages/cam/src/toolpaths/drop-cutter-3axis.ts` *(new)*<br>`packages/cam/src/sim/zmap-simulator.ts` *(new)* | `packages/cam/tests/m7-1-*.test.ts` *(new)*<br>`docs/handoffs/sessions/*-wave-7-track-b.md` |
| **Track C** (`W7-UI-HOROLOGY`) | `packages/app/src/ui/horology-panel.ts` *(new)*<br>`packages/app/src/worker/horology-deflection.ts` *(new, optional pure clamp helper)*<br>`packages/app/src/ui/ribbon.ts`<br>`packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`<br>`packages/app/src/main.ts`<br>`packages/app/src/styles.css`<br>*(leave `ui/assembly-panel.ts`, `ui/machinery-panel.ts`, `viewport/preview-geometry.ts` untouched!)* | `packages/app/tests/w7-ui.test.ts` *(new; never weaken `m4-studio-and-heatmap.test.ts`!)*<br>`packages/app/e2e/w7-ui.spec.ts` *(new)*<br>`packages/app/handson/scripts/11-w7-horology-workbench.handson.ts` *(new)*<br>`docs/handson/scripts/11-w7-horology-workbench.md` *(new)*<br>`docs/handson/goldens/11-w7-horology-workbench/**` *(new)*<br>`docs/handson/reports/*-wave-7-track-c-*.md`<br>`docs/handoffs/sessions/*-wave-7-track-c.md` |

### Forbidden Shared Files (Coordinator-Only During Wave 7)
No Wave 7 builder track may modify:
- `docs/architecture/NORTH-STAR.md` *(immutable charter)*
- `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
- `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
- **Shared Package Barrels & Existing Headless Files:** `packages/horology/src/index.ts`, `packages/horology/src/{involute-gear,iso-286,tolerance-stack}.ts`, `packages/horology/src/{gears,horology-parts,quality,jewels}/**`, `packages/horology/package.json`, `packages/horology/tsconfig*.json`, `packages/horology/vitest.config.ts`, `packages/cam/src/index.ts`, `packages/cam/package.json`, `packages/cam/tsconfig*.json`, `packages/cam/vitest.config.ts` *(Coordinator wires both barrel re-exports in `chore/wave-7-close`!)*
- `packages/kernel/**`, `packages/assembly/**`, `packages/interchange/**`, `packages/leather/**`
- `packages/app/{package.json,tsconfig*.json,vite.config.ts,vite.perf.config.ts,occt-wasm-vite-plugin.ts,three-browser-vite-plugin.ts,pwa-sw-plugin.ts,playwright.config.ts}`, `packages/app/perf/**`, `packages/app/handson/harness.ts`, `packages/app/src/ui/{assembly-panel,machinery-panel}.ts`, `packages/app/src/viewport/**`
- `docs/handson/goldens/01-*/**` through `docs/handson/goldens/10-*/**` *(all 50 locked desktop baselines remain 100% byte-identical!)*
- Root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/check-bundle-size.mjs` *(immutable `P-18` caps)*, `wasm/**`, `.github/**`

> **Disjointness Proof (`∩ = ∅`):**
> - Set A (`packages/horology/src/kinematics/**`, `packages/horology/tests/m6-3-*`, `*-wave-7-track-a.md`)
> - Set B (`packages/cam/src/{library,ir,toolpaths,sim}/**`, `packages/cam/tests/m7-1-*`, `*-wave-7-track-b.md`)
> - Set C (`packages/app/src/{ui/horology-panel,ui/ribbon,worker/*,main,styles}*`, `packages/app/{tests/w7-ui,e2e/w7-ui,handson/scripts/11-*}`, `docs/handson/{scripts,goldens,reports}/*11-*/*wave-7-track-c*`, `*-wave-7-track-c.md`)
> - **Pairwise Intersections:** `A ∩ B = ∅`, `A ∩ C = ∅`, `B ∩ C = ∅`, and `(A ∪ B ∪ C) ∩ Forbidden = ∅`.

---

## 4. Merge Order & Post-Wave Close (`chore/wave-7-close`)

0. **Merge 0 — Pre-Wave 7 Seam Prep (`chore/wave-7-seam-prep`):** `mate-solver.ts:2287` guard + `DocumentSessionOptions.tessellationResolver` hook + Tier-B `P-18` reclamation (`1B + 1G + 1H-ALL` `<= 439,500 B`, `3` `.js` assets, `50/50` Layer 2 `0.0000%` diff) + `@sjcad/interchange` -> `@sjcad/cam` & `@sjcad/horology` -> `@sjcad/app` + `package-lock.json` sync. Dual `@jay` + `@hamilton` PASS.
1. **Merge 1 — Track A (`feat/wave-7-track-a`, `M6.3-MOVEMENT-KINEMATICS`):** Driven multi-stage gear-train kinematics (`A-08 <= 1e-9`), 3 escapement architectures (Swiss lever, co-axial, detent), 48-month perpetual calendar cam (`<= 1e-6 mm`), clean-room **`HG-3`** movement + `Common(fuzzy=0)` sweeps, and out-of-git OM10/ML01 hygiene. Headless, `+0 B` JS. Dual `@jay` + `@hamilton` PASS.
2. **Merge 2 — Track B (`feat/wave-7-track-b`, `M7.1-CAM-CORE`):** Tool library, stock/WCS, controller-agnostic `CamProgram` IR (`0` G-code), 2.5D milling (`C-03` 100% arcs, multi-island pocketing, `C-06` adaptive clearing, drill/tap/bore/thread-mill), hybrid 3-axis drop-cutter (`C-02 <= 1e-3 mm`, `C-09 <= 10 s`), `Float32Array` Z-Map simulator (`C-05` `0` gouges across 10 parts), and `C-10` knife bridge. Headless, `+0 B` JS. Dual `@jay` + `@hamilton` PASS.
3. **Merge 3 — Track C (`feat/wave-7-track-c`, `W7-UI-HOROLOGY`):** Compact 3-tab hidden-by-default `HorologyPanel` (`M6.1`+`M6.2` off-thread, monoliths banned), ADR `016` §4 `horology` viewport deflection clamp, `.ribbon-group-horology-overflow` (`left: 1120px; top: 184px;`), `P-18 <= 464,000 B` (`>= 36.0 KB` M7 reserve), and Layer 2 `01`–`11` **`54/54 PASS`** (`01`–`10` byte-identical). Dual `@jay` + `@hamilton` PASS.
4. **Merge 4 — Coordinator Wave-7 Close (`chore/wave-7-close`):**
   - Wire Coordinator-only barrel re-exports in `packages/horology/src/index.ts` (`kinematics/*`) and `packages/cam/src/index.ts` (`library/*`, `ir/*`, `toolpaths/*`, `sim/*`).
   - Wire desktop `bench` hooks for **`A-08`**, **`C-01` (2.5D/3-axis)**, **`C-02`**, **`C-03`**, **`C-05`**, **`C-06`**, **`C-09`** (full `100×100 @ 0.1 mm` 3-axis parallel finish desktop benchmark `<= 10 s` + full `4 × 36` `HG-3` desktop sweep) and update `HIGHLIGHTED_SUMMARY_METRICS` in `packages/kernel/scripts/run-benchmarks.mjs`.
   - Run full `npm run verify` + `npm run test:coverage` + desktop `npm run bench -- --check-regression` + desktop Layer 2 `npm run test:handson` (`54/54 PASS`), certifying **`P-18 <= 464,000 B` JS / `4,620,162 B` WASM**, `P-07 <= 500 ms`, `P-15 <= 10,000 ms`, `P-12 <= 2.5 GB`, `P-13 = 0`, and Dual `@jay` + `@hamilton` PASS.
   - Refresh `docs/benchmarks/SCORECARD.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md` (marking **Milestone 6 100% COMPLETE (`HG-3` CLOSED!)** & **`M7.1` Core COMPLETE**), close processed `docs/prompts/INBOX.md` items, and advance `docs/prompts/NEXT-CHAT.md` to **Wave 8 Planning (`M7.2` 3+2/4/5-Axis Simultaneous CAM & Tri-Dexel Collision `C-04`/`C-08`, `M7.3` Post-Processors `C-07`/`OR-08`, and `W8-UI` CAM Workbench)**.

---

## 5. Launch Plan

### Mode A — Native Mega-Swarm *(Default per `.agents/rules/05-swarm-preference.md`)*
After `chore/wave-7-seam-prep` merges green onto `main`:
- Coordinator sets Swarm title `"Wave 7: M6.3 Kinematics & HG-3, M7.1 CAM Core & W7-UI Horology"`, writes `.system_generated/swarm/plan.json`, and spawns 3 Continental Army builders in `workspace: "share"`:
  - `washington-track-a` -> `docs/prompts/waves/wave-7/track-a-m6-3-movement-kinematics.md` (`feat/wave-7-track-a`)
  - `washington-track-b` -> `docs/prompts/waves/wave-7/track-b-m7-1-cam-core.md` (`feat/wave-7-track-b`)
  - `washington-track-c` -> `docs/prompts/waves/wave-7/track-c-w7-ui-horology.md` (`feat/wave-7-track-c`)
- Upon track completion, Coordinator spawns **both** independent `jay-verifier` (`CERTIFIED PASS`) and `hamilton-analyst` (Pillar 3 Brief `H4` `METROLOGY & CONVERSION CERTIFIED PASS`) in `workspace: "inherit"` before merging any PR in Section 4 order (`A -> B -> C -> chore/wave-7-close`).

### Mode B — Optional Parallel Chats (`npm run wave:worktrees`)
```bash
npm run wave:worktrees create wave-7 track-a --base main
npm run wave:worktrees create wave-7 track-b --base main
npm run wave:worktrees create wave-7 track-c --base main
npm run wave:worktrees status
```
