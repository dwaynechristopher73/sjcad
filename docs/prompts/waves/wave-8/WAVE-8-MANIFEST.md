# Wave 8 Manifest — `M7.2` 3+2 / 4 / 5-Axis CAM & Tri-Dexel (`M7.2-MULTIAXIS-CAM`), `M7.3` `OR-08` 8-Dialect Post-Processors (`M7.3-POST-PROCESSORS`), and Live CAM Workbench UI (`W8-UI-CAM`)

- **Wave ID:** `wave-8`
- **Architecture Contract:** [ADR 018](../../../decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md), [R11](../../../research/R11-m7-2-5axis-m7-3-posts-and-w8-ui-cam.md), [A4](../../../analysis/A4-wave-8-p18-ceiling-5axis-memory-and-post-safety.md), [ADR 008](../../../decisions/008-manufacturing-and-cam.md), [ADR 009](../../../decisions/009-live-browser-and-ci-verification.md), [ADR 011](../../../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../../../decisions/012-multi-team-wave-architecture.md), [ADR 013](../../../decisions/013-test-strength-gates.md), [ADR 017](../../../decisions/017-m6-3-kinematics-m7-1-cam-and-wave-7-architecture.md), and [`.agents/rules/05-swarm-preference.md`](../../../../.agents/rules/05-swarm-preference.md).
- **Prerequisite Base:** Verified green `main` after Wave 7 close (`2320aba`, `94/112` scorecard `94/94 PASS`, `658/658` Vitest, `54/54` Layer 2 `01`–`11`, `P-18 = 463,418 B` App JS / `4,620,162 B` WASM), `docs/plan-wave-8` merge, **AND** the mandatory Pre-Wave 8 Seam Prep PR (`chore/wave-8-seam-prep`, Section 2 below) merged green on `main` (`P-18 <= 456,000 B` App JS across strictly `3` `.js` assets via `TIER-C-MAX`, `54/54` Layer 2 `01`–`11` `0.0000%` diff, INBOX `#23` resolved, dual `@jay` + `@hamilton` sign-off) before Phase 8A builder worktrees branch.
- **Default Execution Mode:** **Staged Mode A — Native Mega-Swarm (`Option A`: Zero Placeholders, Full End-to-End CAM Workbench closing Milestone 7 `100%`)** per ADR `018` §2 & `.agents/rules/05-swarm-preference.md`:
  - **Stage 0 (`chore/wave-8-seam-prep`):** `@washington` executes [pre-wave-8-seam-prep.md](./pre-wave-8-seam-prep.md) -> Dual `@jay` + `@hamilton` Brief `H4` PASS -> merge to `main`.
  - **Phase 8A (Parallel Disjoint Headless Core):** Spawn `washington-track-a` (`M7.2-MULTIAXIS-CAM`) and `washington-track-b` (`M7.3-POST-PROCESSORS`) concurrently in isolated `workspace: "share"` worktrees (`A ∩ B = ∅`, `+0 B` App JS each) -> Dual `@jay` + `@hamilton` Brief `H4` PASS + Layer 3 CI -> merge `Track A -> Track B -> Coordinator barrel wire` (`packages/cam/src/index.ts`, excluding `benchmarks/multiaxis-benchmarks.ts`!).
  - **Phase 8B (Live Full-Stack Workbench UI):** Immediately after Phase 8A + barrel wire lands on `main`, spawn `washington-track-c` (`W8-UI-CAM`) in `workspace: "share"` off updated `main` consuming live merged `M7.1 + M7.2 + M7.3` with zero placeholder tabs (`P-18 <= 496,000 B`, `58/58` Layer 2 `01`–`12` with `01`–`11` `0.0000%` diff) -> Dual `@jay` + `@hamilton` Brief `H4` PASS + Layer 3 CI -> merge to `main`.
  - **Stage Close (`chore/wave-8-close`):** Coordinator wires desktop `bench` hooks (`C-01` 4/5-axis, `C-04`, `C-07`, `C-08`), runs full desktop verification + scorecard + coverage + `58/58` Layer 2, obtains Dual `@jay` + `@hamilton` PASS, and closes **Milestone 7 `100%`**.
- **Mandatory Dual Build-Gate Sign-Off (Pillar 3 Rule):** NO PR in Wave 8 (Seam Prep, Track A, Track B, Track C, or Wave 8 Close) may merge onto `main` without **BOTH**:
  1. **`@jay` (`jay-verifier`):** **`CERTIFIED PASS`** (ADR `009`/`011`/`012`/`013`/`018` 3-layer QA, strict Disjoint File Ownership `git diff --name-only`, `npm run verify`, `P-18` hard caps, Layer 2 `01`–`11` `0.0000%` on Seam Prep & `01`–`12` `58/58` on Track C, and Layer 3 CI `coverage < 7m30s`, `verify < 20m`), **AND**
  2. **`@hamilton` (`hamilton-analyst`):** Pillar 3 Brief `H4` **`METROLOGY & CONVERSION CERTIFIED PASS`** (matching `A4` §5.1–§5.4: `TIER-C-MAX` `0.0000%` visual equivalence & `#23 >= 85%` clearance / `0` gouges on Seam Prep; 4-topology `<= 1e-5 deg`/`<= 1e-6 mm` IK/FK, `C-04` virtual cut `<= 1.0 deg`, `C-08` `100%` 5-class collision catch & `<= 64/128 MiB` Tri-Dexel on Track A; `C-07` all 8 dialects `4dp` tip/axis/arc/HPGL fidelity + all 7 CNC shop-safety hazard gates on Track B; monolith-free `<= 496,000 B` bundle + 1:1 UI-to-worker-to-download conversion parity + `58/58` visual fidelity on Track C & Close).

---

## 1. Stage & Track Summary and Hard Exit Gates

| Stage / Track | Slice ID | Class | Branch | Primary Package(s) | Hard `P-18` Cap (Br11) | Key ADR 011 / Owner / Metrology Gates | Target Context | Brief |
| :--- | :--- | :---: | :--- | :--- | :---: | :--- | :---: | :--- |
| **Stage 0** | `PRE-WAVE-8-SEAM-PREP` | `UI-touching` *(plugin-only)* + `kernel` | `chore/wave-8-seam-prep` | `@sjcad/app` (plugin + `package.json`), `@sjcad/cam` (IR + `#23`) | **`<= 456,000 B`** (`~454,275 B`, `3` `.js` assets) | `TIER-C-MAX` (`-9,143 B`, `0` app source edits, `54/54` `01`–`11` `0.0000%` diff), additive multi-axis `CamProgram` IR seam + `CamAxisTier` dedup, INBOX `#23` multi-region adaptive helical entries (`> 90%` / `>= 85%` clearance, `0` gouges, `C-06 <= target + 2°`), `"@sjcad/cam": "*"` + `package-lock.json`, `P-13 = 0`, Dual `@jay`+`@hamilton` PASS | `~42–52%` | [pre-wave-8-seam-prep.md](./pre-wave-8-seam-prep.md) |
| **Phase 8A — Track A** | `M7.2-MULTIAXIS-CAM` | `kernel-only` | `feat/wave-8-track-a` | `@sjcad/cam` (`kinematics`, `multiaxis`, `sim/tridexel*`, `benchmarks`) | **`+0 B`** (`<= 456,000 B`) | `0` WASM rebuild, 4-topology IK/FK (`<= 1e-5 deg`/`<= 1e-6 mm`), dual-branch pole avoidance (`|ΔC| <= 10°`), `maxAxisStepDeg <= 1.0°`, `4-axis-indexed`/`3plus2-positional`/`5-axis-swarf`/`5-axis-surface` (`C-01 = 100%`), inline 2-span `Float32Array` Tri-Dexel (`<= 64 MiB` auto / `<= 128 MiB` hard, `0.50 mm` CI pitch) + SoA BVH stepped-holder/shank/fixture/table collision (`C-08 = 100%` catch, `0` false positives), isolated clean-room NAS 979 & ISO 10791-7 S-piece (`C-04 <= 1.0 deg`, `0` licensed ISO text), `P-13 = 0`, CI `coverage < 7m30s`, Dual `@jay`+`@hamilton` PASS | `~52–62%` | [track-a-m7-2-five-axis-and-tridexel.md](./track-a-m7-2-five-axis-and-tridexel.md) |
| **Phase 8A — Track B** | `M7.3-POST-PROCESSORS` | `kernel-only` | `feat/wave-8-track-b` | `@sjcad/cam` (`posts`) | **`+0 B`** (`<= 456,000 B`) | Compact table-driven `gcode-core.ts` + all 8 dialects in strict `OR-08` order (**Haas NGC #1, LinuxCNC/PathPilot #2** `reference-default`/`TODO-OWNER`, GRBL, Mach3/4, Fanuc, Siemens, Heidenhain, zero-dup `@sjcad/interchange` HPGL bridge), mandatory **`4dp` rotary & XYZ**, all 7 Hamilton CNC shop-safety hazard gates, independent FK back-plot verifier closing **`C-07`** (`<= 1e-4 mm` 3-axis/TCPC, `<= 1e-3 mm` 5-axis rotary, `<= 1e-3 deg` axis, `|r_start - r_end| <= 1e-4 mm`, `<= 0.025 mm` HPGL), `K-08` deterministic LF-only output, `P-13 = 0`, Dual `@jay`+`@hamilton` PASS | `~48–58%` | [track-b-m7-3-post-processors.md](./track-b-m7-3-post-processors.md) |
| **Phase 8B — Track C** | `W8-UI-CAM` | **`UI-touching`** *(sole `packages/app/**` & `docs/handson/**` owner)* | `feat/wave-8-track-c` | `@sjcad/app` (`ui/cam-panel`, `viewport/cam-overlay`, `worker`, `tests`, `e2e`, `handson`) | **`<= 496,000 B`** (`>= 4,000 B` margin below `500,000 B`, `3` `.js` assets) | Live merged `M7.1+M7.2+M7.3` off-thread in `cad.worker.ts` (zero placeholders; **`buildWavyFreeformMesh`, `runC09ParallelFinishBenchmark`, `benchmarks/multiaxis-benchmarks.ts` BANNED**; 6-package Single-Side Worker Guard `0` violations), 3-tab hidden-by-default `CamPanel <= 650 LOC` (`panel-helpers.ts`), `<= 5`-draw-call `cam-overlay.ts <= 180 LOC` (`Transferable` `Float32Array`, `<= 256×256` Z-Map / `<= 128×128` Tri-Dexel preview, `P-17 = 0`), `.ribbon-group-cam-overflow` (`left: 1120px; top: 280px; height: 60px;`), Script `12-w8-cam-workbench` (`4/4 PROVED_FAIL`, **`58/58 PASS`** across `01`–`12` w/ `01`–`11` `0.0000%` diff), `E-01`/`E-03`/`E-05`/`P-13 = 0`, Dual `@jay`+`@hamilton` PASS | `~55–64%` *(clean `W8-UI-a`/`W8-UI-b` valve at `70%`)* | [track-c-w8-ui-cam-workbench.md](./track-c-w8-ui-cam-workbench.md) |

---

## 2. Pre-Wave 8 Seam Prep PR (`chore/wave-8-seam-prep` — Mandatory Prerequisite on `main`)

Executed directly from [pre-wave-8-seam-prep.md](./pre-wave-8-seam-prep.md) and merged green onto `main` before Phase 8A builders branch:
1. **`TIER-C-MAX` (`-9,143 B`)** in `packages/app/three-browser-vite-plugin.ts` (`1H-d + 1I + 1J + 1M + 1O + 1N + 1Q` with exact-match build-time assertions; `0` edits to `packages/app/src/**`; `<= 456,000 B`, strictly `3` `.js` assets, `54/54` Layer 2 `01`–`11` `0.0000%` diff).
2. **Additive Multi-Axis `CamProgram` IR Seam** in `packages/cam/src/library/tool-library.ts`, `packages/cam/src/ir/cam-ir.ts`, `packages/cam/src/sim/zmap-simulator.ts`, and `packages/cam/src/index.ts` (single-line `CamAxisTier` dedup import).
3. **INBOX `@hamilton` #23 Resolution** in `packages/cam/src/toolpaths/milling-25d.ts` (multi-region helical entries for separated sub-regions behind blocking islands -> `> 90%` / `>= 85%` clearance, `0` Z-Map gouges, `C-06 <= target + 2.0°`), tested in `packages/cam/tests/wave-8-seam-prep.test.ts`.
4. **Acyclic Workspace Seam:** Add `"@sjcad/cam": "*"` to `packages/app/package.json` + `npm install --package-lock-only` (`ACYCLIC = true`, `boundaries.test.ts` `5/5`, Single-Side Worker Guard active).
5. **Dual Sign-Off:** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H4` `METROLOGY & CONVERSION CERTIFIED PASS`).

---

## 3. Disjoint File Ownership Matrix (Zero Pairwise Overlap Proven: `A ∩ B = A ∩ C = B ∩ C = ∅`)

Every path below belongs to **at most one** Wave 8 builder track. Any edit outside a track's allowlist fails pre-merge `@jay` audit.

| Track | Owned Source & Config Allowlist | Owned Test, Golden & Handoff Allowlist |
| :--- | :--- | :--- |
| **Track A** (`M7.2-MULTIAXIS-CAM`, Phase 8A) | `packages/cam/src/kinematics/multiaxis-kinematics.ts` *(new)*<br>`packages/cam/src/multiaxis/multiaxis-toolpaths.ts` *(new)*<br>`packages/cam/src/sim/tridexel-collision.ts` *(new)*<br>`packages/cam/src/benchmarks/multiaxis-benchmarks.ts` *(new — BANNED from `cad.worker.ts`!)* | `packages/cam/tests/m7-2-*.test.ts` *(new)*<br>`docs/handoffs/sessions/*-wave-8-track-a.md` |
| **Track B** (`M7.3-POST-PROCESSORS`, Phase 8A) | `packages/cam/src/posts/gcode-core.ts` *(new)*<br>`packages/cam/src/posts/dialects.ts` *(new)*<br>`packages/cam/src/posts/backplot-verifier.ts` *(new)*<br>`packages/cam/src/posts/index.ts` *(new)* | `packages/cam/tests/m7-3-*.test.ts` *(new)*<br>`docs/handoffs/sessions/*-wave-8-track-b.md` |
| **Track C** (`W8-UI-CAM`, Phase 8B) | `packages/app/src/ui/cam-panel.ts` *(new, `<= 650 LOC`)*<br>`packages/app/src/viewport/cam-overlay.ts` *(new, `<= 180 LOC`)*<br>`packages/app/src/viewport/viewport.ts` *(minimal additive `CamOverlayController` hook only)*<br>`packages/app/src/ui/ribbon.ts`<br>`packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`<br>`packages/app/src/main.ts`<br>`packages/app/src/styles.css`<br>*(leave `ui/{assembly,machinery,horology}-panel.ts` and all other `viewport/*` files untouched unless Valve 2 `1B+` is explicitly triggered!)* | `packages/app/tests/w8-ui.test.ts` *(new; never weaken `m4-studio-and-heatmap.test.ts`!)*<br>`packages/app/e2e/w8-ui.spec.ts` *(new)*<br>`packages/app/handson/scripts/12-w8-cam-workbench.handson.ts` *(new)*<br>`docs/handson/scripts/12-w8-cam-workbench.md` *(new)*<br>`docs/handson/goldens/12-w8-cam-workbench/**` *(new)*<br>`docs/handson/reports/*-wave-8-track-c-*.md`<br>`docs/handoffs/sessions/*-wave-8-track-c.md` |

### Forbidden Shared Files (Coordinator-Only During Wave 8 Tracks A, B & C)
No Wave 8 builder track (`A`, `B`, or `C`) may modify:
- `docs/architecture/NORTH-STAR.md` *(immutable charter)*
- `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
- `docs/prompts/{NEXT-CHAT,INBOX,active-session}.md`, `docs/roadmap/MASTER-ROADMAP.md`
- **Shared Package Barrels & Existing `M7.1` Files:** `packages/cam/src/index.ts` *(Coordinator wires Phase 8A barrel exports after Track A & B merge!)*, `packages/cam/src/{library,ir,toolpaths}/**`, `packages/cam/src/sim/zmap-simulator.ts`, `packages/cam/{package.json,tsconfig*.json,vitest.config.ts}`, `packages/cam/tests/{smoke,m7-1-*,wave-8-seam-prep}.test.ts`
- `packages/{kernel,interchange,leather,horology,assembly}/**`
- `packages/app/{package.json,tsconfig*.json,vite.config.ts,vite.perf.config.ts,occt-wasm-vite-plugin.ts,three-browser-vite-plugin.ts,pwa-sw-plugin.ts,playwright.config.ts}`, `packages/app/perf/**`, `packages/app/handson/harness.ts`, `packages/app/src/ui/{assembly-panel,machinery-panel,horology-panel}.ts`
- `docs/handson/goldens/01-*/**` through `docs/handson/goldens/11-*/**` *(all `54` locked desktop baselines remain `100%` byte-identical!)*
- Root `package.json`, `package-lock.json`, `eslint.config.mjs`, `scripts/check-bundle-size.mjs` *(immutable `P-18` caps)*, `wasm/**`, `.github/**`

> **Disjointness Proof (`∩ = ∅`):**
> - Set A (`packages/cam/src/{kinematics,multiaxis,sim/tridexel*,benchmarks}/**`, `packages/cam/tests/m7-2-*`, `*-wave-8-track-a.md`)
> - Set B (`packages/cam/src/posts/**`, `packages/cam/tests/m7-3-*`, `*-wave-8-track-b.md`)
> - Set C (`packages/app/src/{ui/cam-panel,ui/ribbon,viewport/cam-overlay,viewport/viewport,worker/*,main,styles}*`, `packages/app/{tests/w8-ui,e2e/w8-ui,handson/scripts/12-*}`, `docs/handson/{scripts,goldens,reports}/*12-*/*wave-8-track-c*`, `*-wave-8-track-c.md`)
> - **Pairwise Intersections:** **`A ∩ B = ∅`**, **`A ∩ C = ∅`**, **`B ∩ C = ∅`**, and **`(A ∪ B ∪ C) ∩ Forbidden = ∅`**.

---

## 4. Staged Merge Order, CI Rules & Wave 8 Close (`chore/wave-8-close`)

0. **Merge 0 — Pre-Wave 8 Seam Prep (`chore/wave-8-seam-prep`):** `TIER-C-MAX` (`<= 456,000 B`, `54/54` `01`–`11` `0.0000%` diff) + additive multi-axis `CamProgram` IR seam + INBOX `#23` multi-region adaptive helical entries + `"@sjcad/cam": "*"` + `package-lock.json`. Dual `@jay` + `@hamilton` PASS.
1. **Merge 1 — Phase 8A Track A (`feat/wave-8-track-a`, `M7.2-MULTIAXIS-CAM`):** 4-topology IK/FK & pole avoidance, `3+1`/`3+2`/5-axis swarf & surfacing (`C-01`), Tri-Dexel (`<= 64/128 MiB`) + BVH collision (`C-08`), isolated clean-room NAS 979 & ISO 10791-7 S-piece (`C-04`). Headless, `+0 B` JS, CI `coverage < 7m30s`. Dual `@jay` + `@hamilton` PASS.
2. **Merge 2 — Phase 8A Track B (`feat/wave-8-track-b`, `M7.3-POST-PROCESSORS`):** Compact table-driven `gcode-core.ts` + all 8 dialects in `OR-08` priority order (Haas NGC #1, LinuxCNC/PathPilot #2, GRBL, Mach3/4, Fanuc, Siemens, Heidenhain, HPGL bridge), `4dp` rotary & XYZ, all 7 CNC shop-safety gates, independent FK back-plot verifier (`C-07`). Headless, `+0 B` JS, CI `coverage < 7m30s`. Dual `@jay` + `@hamilton` PASS.
3. **Merge 3 — Coordinator Phase 8A Barrel Wire (`chore/wave-8a-barrel`):** Re-export `M7.2` runtime modules (`./kinematics/multiaxis-kinematics.js`, `./multiaxis/multiaxis-toolpaths.js`, `./sim/tridexel-collision.js`) and `M7.3` (`./posts/index.js`) from `packages/cam/src/index.ts` — **deliberately omitting `benchmarks/multiaxis-benchmarks.ts` from the runtime barrel**! Verify `npm run typecheck && npm run test:unit && npm run check:bundle` (`<= 456,000 B`), merge to `main`.
4. **Merge 4 — Phase 8B Track C (`feat/wave-8-track-c`, `W8-UI-CAM`):** Branched off post-Merge-3 `main`; wires live `M7.1 + M7.2 + M7.3` off-thread in `cad.worker.ts` (monoliths banned), ships 3-tab `CamPanel` + `<= 5`-draw-call `cam-overlay.ts` + `.ribbon-group-cam-overflow` (`left: 1120px; top: 280px; height: 60px;`) + Script `12-w8-cam-workbench` (`4/4 PROVED_FAIL`, **`58/58 PASS`** across `01`–`12`, `01`–`11` `0.0000%` diff), **`P-18 <= 496,000 B`** (`3` `.js` assets, `dist/sw.js < 5,000 B`), `E-01`/`E-03`/`E-05`/`P-17 = 0`/`P-13 = 0`. Dual `@jay` + `@hamilton` PASS.
5. **Merge 5 — Coordinator Wave 8 Close (`chore/wave-8-close`):**
   - Wire desktop `bench` hooks in `packages/kernel/scripts/run-benchmarks.mjs` for **`C-01`** (`100%` across all 23 strategies incl. 4/5-axis), **`C-04`** (`0.25 mm` Tri-Dexel + `360–720`-ruling NAS 979 & ISO 10791-7 S-piece virtual cut `<= 1.0 deg`), **`C-07`** (all 8 dialects back-plot `<= 1e-4 / 1e-3 mm`), and **`C-08`** (`100%` seeded collision catch) + update `HIGHLIGHTED_SUMMARY_METRICS`.
   - Run full `npm run verify` + `npm run test:coverage` + desktop `npm run bench -- --check-regression` + desktop Layer 2 `npm run test:handson` (`58/58 PASS`), certifying **`P-18 <= 496,000 B` JS / `4,620,162 B` WASM**, `dist/sw.js < 5,000 B`, `P-07 <= 500 ms`, `P-15 <= 10,000 ms`, `P-12 <= 2.5 GB`, `P-13 = 0`, `P-17 = 0`, CI `coverage < 7m30s` / `verify < 20m`, and Dual `@jay` + `@hamilton` PASS.
   - Refresh `docs/benchmarks/SCORECARD.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md` (**Milestone 7 `100%` COMPLETE**), move INBOX `#23` to `Processed Injected Notes` in `docs/prompts/INBOX.md`, and advance `docs/prompts/NEXT-CHAT.md`.

---

## 5. Staged Mode A Mega-Swarm Launch Plan

### Stage 0 — Pre-Wave 8 Seam Prep
- Spawn `washington` (`workspace: "share"`) on `chore/wave-8-seam-prep` executing `docs/prompts/waves/wave-8/pre-wave-8-seam-prep.md`, verified by `jay-verifier` + `hamilton-analyst` before merging to `main`.

### Phase 8A — Parallel Disjoint Headless Core (`Track A || Track B`)
- Coordinator sets Swarm title `"Wave 8A: M7.2 5-Axis/Tri-Dexel & M7.3 OR-08 Post-Processors"`, updates `.system_generated/swarm/plan.json`, and spawns 2 Continental Army builders in `workspace: "share"` off post-Seam-Prep `main`:
  - `washington-track-a` -> `docs/prompts/waves/wave-8/track-a-m7-2-five-axis-and-tridexel.md` (`feat/wave-8-track-a`)
  - `washington-track-b` -> `docs/prompts/waves/wave-8/track-b-m7-3-post-processors.md` (`feat/wave-8-track-b`)
- Both tracks undergo Dual `jay-verifier` (`CERTIFIED PASS`) + `hamilton-analyst` (Brief `H4` `METROLOGY & CONVERSION CERTIFIED PASS`) verification, merge (`A -> B`), and Coordinator merges the `packages/cam/src/index.ts` runtime barrel wire.

### Phase 8B — Live Full-Stack Workbench UI (`Track C`) & Wave 8 Close
- Coordinator spawns `washington-track-c` in `workspace: "share"` off updated post-Phase-8A `main`:
  - `washington-track-c` -> `docs/prompts/waves/wave-8/track-c-w8-ui-cam-workbench.md` (`feat/wave-8-track-c`)
- After Dual `jay-verifier` + `hamilton-analyst` certification and merge of Track C, Coordinator executes `chore/wave-8-close` and closes **Milestone 7 `100%`**.

### Optional Mode B (`npm run wave:worktrees`)
```bash
# Phase 8A (after chore/wave-8-seam-prep merges):
npm run wave:worktrees create wave-8 track-a --base main
npm run wave:worktrees create wave-8 track-b --base main
# Phase 8B (after Phase 8A + barrel wire merges):
npm run wave:worktrees create wave-8 track-c --base main
npm run wave:worktrees status
```
