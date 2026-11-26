# Wave 2 Manifest — Core CAD Parity (`M3.4b`, `M3.4c-BREP`, `M3.4a-UI`) & Early Leathercraft/Flattening (`M4.2`, `M4.3-CORE`)

- **Wave ID:** `wave-2`
- **Architecture Contract:** [ADR 012](../../../decisions/012-multi-team-wave-architecture.md) (Multi-Team Parallel Wave Architecture), [ADR 011](../../../decisions/011-competitive-benchmarks-and-parity-gates.md) (Competitive Benchmarks & Parity Gates), [ADR 013](../../../decisions/013-test-strength-gates.md) (Test-Strength Gates), [ADR 006](../../../decisions/006-surfacing-and-leathercraft.md) (Surfacing & Leathercraft), and [`.agents/rules/05-swarm-preference.md`](../../../../.agents/rules/05-swarm-preference.md) (Swarm-First Execution).
- **Prerequisite Base:** Verified green `main` after `INFRA-BENCH-3` (PR #35 `7014ddd`, close-out `71a14f6`) and the `docs/plan-wave-2` planning PR merge.
- **Default Execution Mode:** **Mode A — Native Mega-Swarm** (spawn 5 named builder workers `builder-track-a`..`builder-track-e`, each in `workspace: "share"`, plus independent `verifier` in `workspace: "inherit"`). Mode B (`npm run wave:worktrees`) remains supported as an optional multi-chat alternative.
- **UI Isolation Guarantee:** **ONLY Track C (`M3.4a-UI`) touches `packages/app/**` and `docs/handson/**`.** Tracks A, B, D, and E are 100% headless (`Layer 2: N/A (kernel-only slice)`). Track C owns mandatory ADR `009`/`013` Layer 2 hands-on visual verification (`06-sketcher-m3-4a` new script + full `01`–`06` regression, `01`–`05` goldens untouched).
- **Pre-`M4` Research Spike Disposition:** **No blocking pre-`M4` research spike is required before Wave 2.**
  - `docs/research/R2-leathercraft-and-surfacing.md` + ADR `006` + `node_modules/occt-wasm/dist/raw-types.d.ts` fully specify `M4.2` (`UnrollSrf`/`Squish`/`SquishBack`) and `M4.3-CORE` (seam allowances, gussets, belt/wallet/strap builders, 2D NFP hide nesting).
  - ADR `006`'s `M4.3` `clipper2-ts` spike is already closed in Wave 1 Track A (PR #30 `29d34f1`, `Polygon2DKernel` + `MinkowskiDiff` verified).
  - ADR `006`'s `M4.1` `occt.offset()` open-face spike runs cleanly inside Wave 3 `M4.1` once `occt-wasm-kernel.ts` is free after Track B merges (fallback `thickenWithHistory()` -> extract opposite face / TS NURBS offset refit already locked in ADR `006`).
- **Preservation Notes for Wave 2 Builders:**
  - **Track A (`M3.4b`):** Preserve `PERF-1b`'s lazy `#getBodyTopology` / `#getBodyMesh` caching (`P-03 <= 50 ms`, `P-04 <= 3 s`, `P-05 <= 100 ms`, `P-16 <= 50 ms`) and `INFRA-PERSIST-1`'s `E-04` forward-compatible document deserialization (`v0`/`v1` documents without `parameters` must deserialize cleanly).
  - **Track B (`M3.4c-BREP`):** Preserve `PERF-1b`'s `#edgeAdjacencyCache` and `HARDEN-FIX-1`'s `#surfaceFlagsCache`/`#runBooleanWithSimplifyFallback` invalidation (`P-03 <= 50 ms`, `P-07 <= 1,100 ms` ADR `013` §7.1 desktop ceiling, `P-13` `0` JS/WASM handle leaks).
  - **Track C (`M3.4a-UI`):** Preserve `INFRA-BENCH-3`'s `P-18` Brotli budget (`<= 0.500 MB` JS; currently `0.265 MB`), `E-01` PWA offline reload, `P-17` `0` long tasks, and all `27/27` existing Layer 2 goldens (`01`–`05` byte-identical).
  - **Track D (`M4.2`) & Track E (`M4.3-CORE`):** Keep `@sjcad/leather` 100% headless (`boundaries.test.ts` `5/5` PASS, zero `occt-wasm`/`three`/DOM/`@sjcad/app` imports, zero new external npm dependencies).

---

## 1. Track Summary & Exit Gates

| Track | Slice ID | Class | Branch | Primary Package(s) | ADR 011 / Owner Gates | Brief |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **Track A** | `M3.4b` | `kernel-only` | `feat/wave-2-track-a` | `@sjcad/kernel` (`parameters`, `document`) | `F-09`, `G-02`, `G-12` (timeline reorder), `OR-05` foundation (`LG-1` sizing), `F-07`, `F-08`, `E-04`, `P-13` | [track-a-m3-4b-params-and-reorder.md](./track-a-m3-4b-params-and-reorder.md) |
| **Track B** | `M3.4c-BREP` | `kernel-only` | `feat/wave-2-track-b` | `@sjcad/kernel` (`port/brep-kernel.ts`, `adapter/occt-wasm-kernel.ts`, `features`) | `F-10` (20 loft/sweep cases incl. `SweepMode.Auxiliary` guide curves & twist), `G-03` B-Rep primitives (Hole/Thread, Draft `OR-03`, Rib, Advanced Extrude Extents, Split/Scale/Move-Copy Body), `OR-04` hole metadata, `K-11`, `P-13` | [track-b-m3-4c-brep-features.md](./track-b-m3-4c-brep-features.md) |
| **Track C** | `M3.4a-UI` | **`UI-touching`** | `feat/wave-2-track-c` | `@sjcad/kernel` (`sketch/sketch-project-text.ts`) + `@sjcad/app` (`sketch`, `ui`, `worker`, `e2e`, `handson`) | `S-03` completion (`project`, `text` + full interactive UI for Wave 1 Track E tools & `symmetric`/`collinear`), `E-05`, `Q-05` (`01`–`06` PASS), `P-18` | [track-c-m3-4a-sketch-ui.md](./track-c-m3-4a-sketch-ui.md) |
| **Track D** | `M4.2` | `kernel-only` | `feat/wave-2-track-d` | `@sjcad/leather` (`unroll`) | `U-03` (`BEAT`), `U-04`, `U-05`, `U-06`, `OR-13` hide flatten preset hook, unblocks `LG-4` | [track-d-m4-2-unroll-and-squish.md](./track-d-m4-2-unroll-and-squish.md) |
| **Track E** | `M4.3-CORE` | `kernel-only` | `feat/wave-2-track-e` | `@sjcad/leather` (`patterns`, `nesting`) consuming `@sjcad/interchange` `Polygon2DKernel` | `L-02` (`BEAT`), `L-03`, `L-04` (`BEAT`), `L-05` (`BEAT`), `OR-06`, `OR-09`, `OR-10`, `OR-12`, unblocks `LG-1`/`LG-2`/`LG-3`/`LG-5` | [track-e-m4-3-leathercraft-core.md](./track-e-m4-3-leathercraft-core.md) |

---

## 2. Disjoint File Ownership Matrix (Zero Pairwise Overlap Proven)

Every file path below belongs to **at most one** Wave 2 track. Any edit outside a track's assigned allowlist fails pre-merge `@verifier` audit.

| Track | Owned Source & Config Allowlist | Owned Test, Golden & Handoff Allowlist |
| :--- | :--- | :--- |
| **Track A** (`M3.4b`) | `packages/kernel/src/parameters/**`<br>`packages/kernel/src/document/**` | `packages/kernel/tests/parameters-*.test.ts`<br>`packages/kernel/tests/timeline-reorder.test.ts`<br>`packages/kernel/tests/bench-group-f-m3-4b.test.ts`<br>`docs/handoffs/sessions/*-wave-2-track-a.md` |
| **Track B** (`M3.4c-BREP`) | `packages/kernel/src/port/brep-kernel.ts` *(additive methods/types only)*<br>`packages/kernel/src/adapter/occt-wasm-kernel.ts` *(additive methods only)*<br>`packages/kernel/src/features/**` | `packages/kernel/tests/m3-4c-*.test.ts`<br>`docs/handoffs/sessions/*-wave-2-track-b.md` |
| **Track C** (`M3.4a-UI`) | `packages/kernel/src/sketch/sketch-project-text.ts` *(new file)*<br>`packages/kernel/package.json` *(sole owner: additive `"./sketch-project-text"` subpath export only; zero deps)*<br>`packages/app/src/**` | `packages/kernel/tests/sketch-project-text.test.ts`<br>`packages/app/tests/**`<br>`packages/app/e2e/sketch-m3-4a.spec.ts`<br>`packages/app/handson/scripts/06-sketcher-m3-4a.handson.ts`<br>`docs/handson/scripts/06-sketcher-m3-4a.md`<br>`docs/handson/goldens/06-sketcher-m3-4a/**`<br>`docs/handson/reports/*-wave-2-track-c-*.md`<br>`docs/handoffs/sessions/*-wave-2-track-c.md` |
| **Track D** (`M4.2`) | `packages/leather/src/unroll/**` | `packages/leather/tests/unroll/**`<br>`docs/handoffs/sessions/*-wave-2-track-d.md` |
| **Track E** (`M4.3-CORE`) | `packages/leather/src/patterns/**`<br>`packages/leather/src/nesting/**`<br>`packages/leather/package.json` *(sole owner: additive workspace dep `"@sjcad/interchange": "*"` only; zero external npm deps)*<br>`package-lock.json` *(sole Wave 2 lockfile owner if workspace link updates it)* | `packages/leather/tests/patterns/**`<br>`packages/leather/tests/nesting/**`<br>`docs/handoffs/sessions/*-wave-2-track-e.md` |

### Forbidden Shared Files (Coordinator-Only During Wave 2)
**NO Wave 2 builder track may modify any of the following files:**
- `docs/architecture/NORTH-STAR.md` *(immutable charter)*
- `docs/handoffs/CURRENT-STATE.md`
- `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/**`
- `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
- `packages/kernel/src/index.ts` and `packages/leather/src/index.ts` *(shared package root barrels — Coordinator wires re-exports in `chore/wave-2-close`; track tests import from their subpath barrels `../src/parameters/index.js`, `../src/features/index.js`, `../src/unroll/index.js`, `../src/patterns/index.js`, `../src/nesting/index.js`, and Track C imports from `@sjcad/kernel/sketch-project-text`)*
- `packages/kernel/src/sketch/sketch-schema.ts`, `packages/kernel/src/sketch/sketch-modify.ts`, `packages/kernel/src/sketch/profile-extractor.ts`, `packages/kernel/src/sketch/solver/**` *(frozen on `main` during Wave 2)*
- `packages/leather/src/stitch-line.ts`, `packages/leather/src/hide-library.ts` *(read-only inputs for Tracks D & E)*
- `packages/kernel/src/bench/**`, `packages/kernel/tests/boundaries.test.ts`, `packages/interchange/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`
- `docs/handson/goldens/01-*/**` through `docs/handson/goldens/05-*/**` *(existing Ubuntu 24.04.5 LTS baselines locked in `f0b7e60`)*
- Root `package.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

> **Disjointness Proof:**
> - `packages/kernel`: Track A owns `src/parameters/**`, `src/document/**`, `tests/{parameters-*,timeline-reorder,bench-group-f-m3-4b}.test.ts`; Track B owns additive methods in `src/port/brep-kernel.ts` + `src/adapter/occt-wasm-kernel.ts`, `src/features/**`, `tests/m3-4c-*.test.ts`; Track C owns `src/sketch/sketch-project-text.ts`, additive `"./sketch-project-text"` export in `packages/kernel/package.json`, and `tests/sketch-project-text.test.ts`. `src/index.ts` is Coordinator-only. Pairwise intersection = `∅`.
> - `packages/app` & `docs/handson`: Track C exclusively (excluding locked goldens `01`–`05`). Tracks A, B, D, E have zero overlap. Pairwise intersection = `∅`.
> - `packages/leather`: Track D owns `src/unroll/**` & `tests/unroll/**`; Track E owns `src/patterns/**`, `src/nesting/**`, `tests/patterns/**`, `tests/nesting/**`, and `packages/leather/package.json`. `src/index.ts`, `src/stitch-line.ts`, and `src/hide-library.ts` are untouched. Pairwise intersection = `∅`.
> - `package-lock.json`: Track E exclusively (zero external npm packages added). Pairwise intersection = `∅`.

---

## 3. Recommended Merge Order & Post-Wave Close

1. **Merge 1 — Track E (`feat/wave-2-track-e`):** Sole owner of `packages/leather/package.json` (`"@sjcad/interchange": "*"`) & `package-lock.json` workspace metadata. Landing first locks workspace resolution cleanly for CI.
2. **Merge 2 — Track D (`feat/wave-2-track-d`):** Adds `packages/leather/src/unroll/**` (`M4.2` `U-03`–`U-06`).
3. **Merge 3 — Track A (`feat/wave-2-track-a`):** Adds `packages/kernel/src/parameters/**` & `src/document/**` extensions (`M3.4b` `F-09` + timeline reorder).
4. **Merge 4 — Track B (`feat/wave-2-track-b`):** Adds `M3.4c-BREP` port/adapter methods & `packages/kernel/src/features/**` (`F-10` + `G-03` B-Rep primitives).
5. **Merge 5 — Track C (`feat/wave-2-track-c`):** Adds `sketch-project-text.ts` + `M3.4a-UI` (`S-03` full completion + Layer 2 `01`–`06` PASS report).
6. **Merge 6 — Coordinator Wave-2 Close (`chore/wave-2-close`):**
   - Wire root re-exports in `packages/kernel/src/index.ts` (`./parameters/index.js`, `./features/index.js`, `./sketch/sketch-project-text.js`) and `packages/leather/src/index.ts` (`./unroll/index.js`, `./patterns/index.js`, `./nesting/index.js`).
   - Apply the ADR `011` §3 `P-01` desktop ratchet (`<= 1,000 ms`) in `packages/kernel/src/bench/metric-registry.ts` and `packages/app/perf/run-browser-perf.ts` (and verify `run-benchmarks.mjs` ingests all new Wave 2 ADR `011` suites: `F-09`, `F-10`, `U-03`–`U-06`, `L-02`–`L-05`).
   - Run full `npm run verify` + `npm run bench` (updating `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/`).
   - Update `docs/handoffs/CURRENT-STATE.md` and `docs/roadmap/MASTER-ROADMAP.md`, then advance `docs/prompts/NEXT-CHAT.md` to **Wave 3 Planning / Execution** (`M3.4c-DOC` `F-01` Milestone 3 close + `M4.1` NURBS surfacing `U-01`/`U-02` + `M4.4` laser/plotter HPGL/die tonnage `X-14`/`C-10` + `M4-UI`).

---

## 4. Launch Commands

### Mode A — Native Mega-Swarm *(Default per `.agents/rules/05-swarm-preference.md`)*
Start a fresh Gemini session from `docs/prompts/NEXT-CHAT.md`:
- Coordinator loads `swarm_pane`, sets Swarm title `"Wave 2: M3.4 Parity & M4 Leathercraft"`, spawns 5 disjoint builders (`builder-track-a`..`builder-track-e`) each with `workspace: "share"`, and populates `.system_generated/swarm/plan.json`.
- Upon track completion, Coordinator spawns an independent `verifier` (`workspace: "inherit"`) to enforce ADR `009`/`011`/`012`/`013` gates (Layer 1 `npm run verify`, Track C Layer 2 `01`–`06` desktop visual QA, strict Disjoint Ownership diff check, and GitHub Actions Layer 3 CI), merges green PRs in Section 3 order, and executes `chore/wave-2-close`.

### Mode B — Optional Parallel Chats (`npm run wave:worktrees`)
```bash
npm run wave:worktrees create wave-2 track-a --base main
npm run wave:worktrees create wave-2 track-b --base main
npm run wave:worktrees create wave-2 track-c --base main
npm run wave:worktrees create wave-2 track-d --base main
npm run wave:worktrees create wave-2 track-e --base main
npm run wave:worktrees status
```
