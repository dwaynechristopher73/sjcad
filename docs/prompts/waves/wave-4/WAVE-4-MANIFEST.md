# Wave 4 Manifest — Custom `occt-wasm` (`INFRA-WASM-1`), `M5.1` Assemblies & XCAF (`M5.1-ASM`) & Workbench UI (`M4-UI-2`)

- **Wave ID:** `wave-4`
- **Architecture Contract:** [ADR 014](../../../decisions/014-custom-occt-wasm-and-wave-4-architecture.md) (Custom `occt-wasm`, `M5.1` Assemblies & `P-18` JS Reclamation), [R7](../../../research/R7-custom-occt-wasm-and-p07.md), [ADR 007](../../../decisions/007-horology-and-assemblies.md) (Assemblies & Spikes), [ADR 009](../../../decisions/009-live-browser-and-ci-verification.md), [ADR 011](../../../decisions/011-competitive-benchmarks-and-parity-gates.md), [ADR 012](../../../decisions/012-multi-team-wave-architecture.md), [ADR 013](../../../decisions/013-test-strength-gates.md) (§7.1 `P-07 <= 500 ms` exit gate before `M5.1` close), and [`.agents/rules/05-swarm-preference.md`](../../../../.agents/rules/05-swarm-preference.md).
- **Prerequisite Base:** Verified green `main` after Wave 3 close (`a6babe1`), `docs/plan-wave-4` merge, **AND** the small Pre-Wave 4 Seam Prep PR (`chore/wave-4-seam-prep`, Section 2 below) verified green on `main` before Wave 4 worktrees branch.
- **Default Execution Mode:** **Mode A — Native Mega-Swarm** (spawn 3 named builder workers `builder-track-a`, `builder-track-b`, `builder-track-c`, each in `workspace: "share"`, plus independent `verifier` in `workspace: "inherit"`). Mode B (`npm run wave:worktrees`) remains supported as an optional multi-chat alternative.
- **UI Isolation Guarantee:** **ONLY Track C (`M4-UI-2`) touches `packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/**`, `packages/app/perf/**`, `packages/app/handson/**`, and `docs/handson/**`.** Track B is 100% headless (`Layer 2: N/A`). Track A touches ONLY the 3 build/header config files at `packages/app/{vite.config.ts,vite.perf.config.ts,pwa-sw-plugin.ts}` for Stage 2 COOP/COEP headers (zero edits to `packages/app/src/**` or `docs/handson/**`). Track C owns mandatory ADR `009`/`013` Layer 2 hands-on visual verification (`08-m34c-surface-hpgl-instanced` + full `01`–`08` regression, `01`–`07` goldens byte-identical).
- **Zero Cross-Track Runtime Coupling Guarantee:**
  - **Track A (`INFRA-WASM-1`)** works independently inside `wasm/**`, `.github/workflows/build-occt-wasm.yml`, `.gitignore`, `packages/kernel/{package.json,src/adapter/occt-wasm-kernel.ts,src/port/brep-kernel.ts,tests/infra-wasm-1-*.test.ts}`, `package-lock.json`, and `packages/app/{vite.config.ts,vite.perf.config.ts,pwa-sw-plugin.ts}`.
  - **Track B (`M5.1-ASM`)** consumes ONLY `chore/wave-4-seam-prep`'s already-merged `BRepKernel` methods (`locateShape`, `getWasmHeapBytes`, `exportXcafStep`, `importXcafStep`, `getVolume`, `getCenterOfMass`, `getInertia`) inside `packages/assembly/**` and `packages/interchange/{src/3d/xcaf-assembly.ts,tests/3d/m5-1-*.test.ts}` — **zero edits to `packages/kernel/**`**!
  - **Track C (`M4-UI-2`)** consumes **exclusively already-merged `main` APIs** (`M3.4c-DOC` features, `M4.1` surfacing & 5 `U-02` analysis tools, `M4.4` `exportToHpgl` & `validateClickerDieBatch`, plus standalone Three.js `AssemblyViewportRenderer` & real OCCT-tessellated prototypes from `@sjcad/kernel` for `A-03`/`P-10`). Interactive Assembly Tree / BOM / Mate UI and 2D Sketcher Spline UI cleanly defer to Wave 5.

---

## 1. Track Summary & Exit Gates

| Track | Slice ID | Class | Branch | Primary Package(s) | ADR 011 / Owner Gates | Target Context | Brief |
| :--- | :--- | :---: | :--- | :--- | :--- | :---: | :--- |
| **Track A** | `INFRA-WASM-1` | `kernel-only` *(+ Vite/SW COOP/COEP headers only)* | `feat/wave-4-track-a` | `wasm/**`, `.github/workflows/build-occt-wasm.yml`, `@sjcad/kernel` (`adapter`, `port`, `package.json`), `packages/app/{vite*,pwa-sw-plugin}.ts` | **`P-07 <= 500 ms` med** (lifts ADR `013` §7.1 waiver!), **`P-02 <= 800 ms`**, **`P-18 <= 4.8 MB` WASM** (`<= 5.0 MB` gate), **`P-13 = 0`**, `E-01` offline COOP/COEP PASS, `fillSurface "G2"` OCCT fix, `surfaceCurvature` TS fix, `xcafAddComponentMatrix`/`Ref`, `XCAFDoc_DimTolTool` `X-04` spike | `~55–62%` *(clean `1a`/`1b` checkpoint allowed at 70%)* | [track-a-infra-wasm-1.md](./track-a-infra-wasm-1.md) |
| **Track B** | `M5.1-ASM` | `kernel-only` | `feat/wave-4-track-b` | `@sjcad/assembly` + `@sjcad/interchange` (`3d`) | **`A-06 <= 1e-6`** (parallel-axis mass/CoM/inertia), **`A-07 <= 1e-6 mm`** (BOM + multi-level XCAF STEP AP242 round-trip + ADR `007` Spike #1 & #2), **`P-12 <= 2.5 GB`** (500-part peak WASM heap), **`P-14 <= 20 s / <= 60 s`** (500-part STEP export/import), **`A-04`** (2,000-part `DECLARED-GAP` report), **`P-13 = 0`**; unblocks **`MG-5`** | `~50–58%` | [track-b-m5-1-assemblies-and-xcaf.md](./track-b-m5-1-assemblies-and-xcaf.md) |
| **Track C** | `M4-UI-2` | **`UI-touching`** *(sole `packages/app/src/**` & `docs/handson/**` owner)* | `feat/wave-4-track-c` | `@sjcad/app` (`src`, `tests`, `e2e`, `perf`, `handson`) | **`P-18 <= 0.500 MB` JS** (reclaims `~32–40 KB` Brotli first via Worker-side serialization/params + lean subpaths), **`A-03` & `P-10 >= 30 FPS`** (real OCCT-tessellated 500-part `THREE.InstancedMesh` benchmark!), `M3.4c` 6 solid PMs, `M4.1` all 5 `U-02` overlays (incl. `OR-03` draft map) + NURBS inspector, `M4.4` HPGL + multi-die batch (`OR-02`/`OR-11`), `E-01`, `E-05`, `P-17 = 0`, **`Q-05`** (`01`–`08` PASS, `01`–`07` goldens byte-identical) | `~55–63%` | [track-c-m4-ui-2-and-instanced-viewport.md](./track-c-m4-ui-2-and-instanced-viewport.md) |

---

## 2. Pre-Wave 4 Seam Prep PR (`chore/wave-4-seam-prep` — Coordinator Prerequisite on `main`)

Before spawning Wave 4 builders, `@coordinator` lands one small, strictly verified PR (`chore/wave-4-seam-prep`) directly on `main` (~60 LOC, zero behavior regressions):
1. **`"sideEffects": false` on all 6 headless packages:** Add `"sideEffects": false` to `packages/{kernel,interchange,leather,assembly,horology,cam}/package.json`.
2. **Lean `@sjcad/kernel` subpath exports (`packages/kernel/package.json`):** Add `"./precision"` (`./src/precision/precision-profile.ts`), `"./datum"` (`./src/datum/datum-geometry.ts`), `"./sketch-schema"` (`./src/sketch/sketch-schema.ts`), `"./sketch-modify"` (`./src/sketch/sketch-modify.ts`), and `"./parameter-types"` (`./src/parameters/parameter-types.ts`), keeping `"."` and `"./sketch-project-text"` unchanged.
3. **`@sjcad/assembly` workspace dep (`packages/app/package.json` + `package-lock.json`):** Add `"@sjcad/assembly": "*"` to `packages/app/package.json` and refresh `package-lock.json` (zero external npm deps) so Track C never needs to touch `package.json` or `package-lock.json`.
4. **Additive `M5.1` `BRepKernel` Port Seam (`packages/kernel/src/port/brep-kernel.ts` & `packages/kernel/src/adapter/occt-wasm-kernel.ts` + 1 unit test):**
   - `locateShape(shapeId: ShapeId, matrix3x4: AffineMatrix3x4): ShapeId` — wraps existing `this.#occt.located(handle, [...matrix3x4])` with finite 12-element validation and registered handle cleanup (O(1) topology sharing).
   - `getWasmHeapBytes(): number` — returns `this.#disposed ? 0 : this.#occt.getRawModule().HEAPU32.buffer.byteLength` (exact WASM linear heap bytes for `P-12`).
   - Optional pure-assembly container support on `XcafExportNode` (`readonly shapeId?: ShapeId | undefined`, `readonly assembly?: boolean | undefined`): handle `shapeId === undefined` (when `children?.length > 0`) across `#validateXcafNodes`, `exportXcafStep` (root via `this.#occt.makeCompound([])` + `xcafDoc.addShape(emptyC, { name, assembly: true })`), **and** `#addXcafChildren` (nested subassemblies via `this.#occt.makeCompound([])` + `xcafDoc.addChild(parentLabel, emptyC, { name, location })`) inside `checkpoint()`/`releaseSince(mark)` (empirically verified on `occt-wasm@5.18.1`), so `M5.1` exports arbitrary multi-level `root -> subassembly -> part` hierarchies cleanly without dummy geometry; existing callers passing `shapeId` remain 100% unchanged.
5. **Verify `chore/wave-4-seam-prep`:** `npm run verify` green (`0` regressions, `P-13 = 0`, `P-18` PASS, `boundaries.test.ts` `5/5`).

---

## 3. Disjoint File Ownership Matrix (Zero Pairwise Overlap Proven)

Every file path below belongs to **at most one** Wave 4 track. Any edit outside a track's assigned allowlist fails pre-merge `@verifier` audit.

| Track | Owned Source & Config Allowlist | Owned Test, Golden & Handoff Allowlist |
| :--- | :--- | :--- |
| **Track A** (`INFRA-WASM-1`) | `wasm/**` *(new directory: `upstream.json`, `patches/occt/**`, `patches/facade/**`, `scripts/build-local.sh`, `THIRD_PARTY_NOTICES.md`)*<br>`.github/workflows/build-occt-wasm.yml` *(new `workflow_dispatch`-only workflow)*<br>`.gitignore` *(add `.wasm-toolchain/` only)*<br>`packages/kernel/package.json` *(sole owner: `occt-wasm` pinned `.tgz` URL only)*<br>`package-lock.json` *(sole Wave 4 lockfile owner)*<br>`packages/kernel/src/port/brep-kernel.ts` *(strictly additive `X-04` DimTol / XCAF matrix-ref optional types only)*<br>`packages/kernel/src/adapter/occt-wasm-kernel.ts` *(custom `occt-wasm` init, pthread pool config, `xcafAddComponentMatrix`/`Ref`, `X-04` spike, `surfaceCurvature`/`fillSurface G2` verification)*<br>`packages/app/vite.config.ts` *(Stage 2 COOP/COEP `server.headers`/`preview.headers` & pthread worker asset config only)*<br>`packages/app/vite.perf.config.ts` *(Stage 2 COOP/COEP `preview.headers` only)*<br>`packages/app/pwa-sw-plugin.ts` *(Stage 2 COOP/COEP cached-response header preservation + pthread worker precache only)* | `packages/kernel/tests/infra-wasm-1-*.test.ts`<br>`docs/handoffs/sessions/*-wave-4-track-a.md` |
| **Track B** (`M5.1-ASM`) | `packages/assembly/src/assembly-schema.ts` *(new)*<br>`packages/assembly/src/assembly-dag.ts` *(new)*<br>`packages/assembly/src/mass-properties.ts` *(new)*<br>`packages/assembly/src/bom.ts` *(new)*<br>`packages/assembly/src/assembly-benchmark.ts` *(new)*<br>`packages/interchange/src/3d/xcaf-assembly.ts` *(new)* | `packages/assembly/tests/m5-1-*.test.ts`<br>`packages/interchange/tests/3d/m5-1-xcaf-assembly.test.ts`<br>`docs/handoffs/sessions/*-wave-4-track-b.md` |
| **Track C** (`M4-UI-2`) | `packages/app/src/**`<br>`packages/app/perf/viewport-bench.ts`<br>`packages/app/perf/run-browser-perf.ts` | `packages/app/tests/**`<br>`packages/app/e2e/m4-ui-2.spec.ts`<br>`packages/app/handson/scripts/08-m34c-surface-hpgl-instanced.handson.ts`<br>`docs/handson/scripts/08-m34c-surface-hpgl-instanced.md`<br>`docs/handson/goldens/08-m34c-surface-hpgl-instanced/**`<br>`docs/handson/reports/*-wave-4-track-c-*.md`<br>`docs/handoffs/sessions/*-wave-4-track-c.md` |

### Forbidden Shared Files (Coordinator-Only During Wave 4)
**NO Wave 4 builder track may modify any of the following files:**
- `docs/architecture/NORTH-STAR.md` *(immutable charter)*
- `docs/handoffs/CURRENT-STATE.md`
- `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/**`
- `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
- `packages/kernel/src/index.ts`, `packages/assembly/src/index.ts`, `packages/interchange/src/index.ts`, `packages/interchange/src/3d/index.ts` *(shared package barrels — Coordinator wires re-exports in `chore/wave-4-close`; track tests import from new module paths directly)*
- `packages/kernel/src/{document,features,parameters,surfacing,sketch,topology,datum,precision,quality,bench}/**`, `packages/kernel/scripts/**`, `packages/kernel/tests/boundaries.test.ts`, `packages/kernel/tests/bench-perf.ts` *(P-07 fixture stays 100% untouched & unweakened!)*
- `packages/assembly/src/{se3,mate-residuals}.ts`, `packages/assembly/package.json`
- `packages/interchange/src/2d/**`, `packages/interchange/src/3d/{cax-if-postprocessor,mesh-watertight,setup-sheet,shrink-presets,step-roundtrip,stl-exporter,threemf-exporter,zip-writer}.ts`, `packages/interchange/package.json`
- `packages/leather/**`, `packages/horology/**`, `packages/cam/**`
- `packages/app/package.json`, `packages/app/playwright.config.ts`, `packages/app/handson/harness.ts`
- `packages/app/src/sketch/**` *(frozen in Wave 4; 2D spline UI queues cleanly into Wave 5)*
- `docs/handson/goldens/01-*/**` through `docs/handson/goldens/07-*/**` *(locked Ubuntu 24.04.5 LTS baselines — must remain byte-identical)*
- Root `package.json`, `eslint.config.mjs`, `scripts/check-bundle-size.mjs` *(`P-18` limits immutable!)*, `.github/workflows/ci.yml`, `.github/workflows/mutation.yml`

> **Disjointness Proof (`∩ = ∅`):**
> - **Build/WASM/Lockfile/Kernel (`wasm/**`, `.github/workflows/build-occt-wasm.yml`, `.gitignore`, `packages/kernel/**`, `package-lock.json`, `packages/app/{vite.config,vite.perf.config,pwa-sw-plugin}.ts`):** Track A exclusively. Tracks B & C touch zero files in this set. Pairwise intersection = `∅`.
> - **Assemblies & 3D XCAF (`packages/assembly/src/{assembly-*,mass-properties,bom}.ts`, `packages/assembly/tests/m5-1-*`, `packages/interchange/src/3d/xcaf-assembly.ts`, `packages/interchange/tests/3d/m5-1-*`):** Track B exclusively (barrels `src/index.ts` & `src/3d/index.ts` Coordinator-only). Tracks A & C touch zero files in this set. Pairwise intersection = `∅`.
> - **Workbench UI, Perf Harness & Layer 2 (`packages/app/src/**` excl. `src/sketch/**`, `packages/app/{tests,e2e,perf,handson}/**`, `docs/handson/**` excl. `01`–`07` goldens):** Track C exclusively. Tracks A & B touch zero files in this set. Pairwise intersection = `∅`.

---

## 4. Recommended Merge Order & Post-Wave Close

0. **Merge 0 — Pre-Wave 4 Seam Prep (`chore/wave-4-seam-prep`):** `"sideEffects": false` across all 6 headless packages + lean `@sjcad/kernel` subpath exports + `"@sjcad/assembly": "*"` in `packages/app/package.json` + additive `locateShape`, `getWasmHeapBytes`, and pure-assembly `XcafExportNode` port seam. Verified green on `main` before Wave 4 builders branch.
1. **Merge 1 — Track B (`feat/wave-4-track-b`, `M5.1-ASM`):** Lands headless `@sjcad/assembly` DAG, BOM, parallel-axis inertia (`A-06`), `@sjcad/interchange` multi-level XCAF STEP AP242 round-trip (`A-07`, ADR `007` Spikes #1–#2), and 500-part benchmark (`P-12`, `P-14`, `A-04`, `P-13 = 0`). Zero UI changes, fast green CI.
2. **Merge 2 — Track C (`feat/wave-4-track-c`, `M4-UI-2`):** Lands `P-18` JS deduplication (`~32–40 KB` Brotli reclaimed), `M3.4c` 6 solid PMs, `M4.1` 5 surface analysis overlays + NURBS inspector, `M4.4` HPGL + multi-die batch export, `M5.1` `AssemblyViewportRenderer` (`THREE.InstancedMesh`) + real 500-part OCCT `A-03`/`P-10` benchmark, and Layer 2 `01`–`08` PASS (`01`–`07` goldens untouched).
3. **Merge 3 — Track A (`feat/wave-4-track-a`, `INFRA-WASM-1`):** Lands `wasm/**`, `.github/workflows/build-occt-wasm.yml`, custom pinned `occt-wasm` `.tgz` (`sha512`), `occt-wasm-kernel.ts` integration (`P-07 <= 500 ms` med, `P-02 <= 800 ms`, `P-18 <= 4.8 MB` WASM, `fillSurface "G2"` + `surfaceCurvature` fixes, `xcafAddComponentMatrix`/`Ref`, `X-04` DimTol spike), and Stage 2 COOP/COEP headers in `packages/app/{vite.config,vite.perf.config,pwa-sw-plugin}.ts`. Merging Track A after Tracks B & C guarantees Track A's PR CI tests the custom pthread WASM + COOP/COEP against ALL Wave 4 assembly & UI suites!
4. **Merge 4 — Coordinator Wave-4 Close (`chore/wave-4-close`):**
   - Wire Coordinator-only barrel re-exports in `packages/assembly/src/index.ts`, `packages/interchange/src/3d/index.ts`, `packages/interchange/src/index.ts`, and `packages/kernel/src/index.ts` (any additive `X-04` / XCAF types from Track A).
   - Wire Track B's dynamic `runM51AssemblyBenchmarks()` (`packages/assembly/src/assembly-benchmark.ts`) into `packages/kernel/scripts/run-benchmarks.mjs` so real measured desktop values for **`P-12` (`GB`)**, **`P-14` (`ms`)**, and **`A-04` (`2000` report-only)** dynamically ingest into `docs/benchmarks/SCORECARD.md` and participate cleanly in `compareBenchmarkRegression` (never hardcoded ceilings!).
   - Run full `npm run verify` + `npm run test:coverage` + desktop `npm run bench -- --check-regression` (auto-ingesting **`P-07 <= 500 ms` PASS** — lifting the ADR `013` §7.1 waiver! — plus **`A-03` real, `A-04` report, `A-06`, `A-07`, `P-10` real, `P-12`, `P-14`**, and confirming `P-18` JS `<= 0.500 MB` & WASM `<= 5.000 MB`, `E-01` offline COOP/COEP PASS).
   - Re-verify Layer 2 `npm run test:handson` (`01`–`08` PASS under COOP/COEP headers if Stage 2 pthread build landed).
   - Update `docs/benchmarks/SCORECARD.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md` (marking `INFRA-WASM-1` and `M5.1` complete -> **`MG-5` unblocked**!), and advance `docs/prompts/NEXT-CHAT.md` to **Wave 5 Planning (`M5.2` 3D Mates/Interference + `M5.3` Sheet Metal/HLR + Wave 5 Assembly/Sketch-Spline UI)**.

---

## 5. Launch Commands

### Mode A — Native Mega-Swarm *(Default per `.agents/rules/05-swarm-preference.md`)*
Start a fresh Gemini session from `docs/prompts/NEXT-CHAT.md` (after `chore/wave-4-seam-prep` merges green to `main`):
- Coordinator sets Swarm title `"Wave 4: INFRA-WASM-1, M5.1 Assemblies & M4-UI-2"`, spawns 3 disjoint builders (`builder-track-a`, `builder-track-b`, `builder-track-c`) each with `workspace: "share"`, and populates `.system_generated/swarm/plan.json`.
- Upon track completion, Coordinator spawns independent `verifier` (`workspace: "inherit"`) to enforce ADR `009`/`011`/`012`/`013`/`014` gates (Layer 1 `npm run verify`, Track C Layer 2 `01`–`08` desktop visual QA, Track A desktop `P-07 <= 500 ms` + `E-01` COOP/COEP + `P-18 <= 4.8 MB` WASM audit, strict Disjoint Ownership diff check, and Layer 3 GitHub Actions CI), merges PRs in Section 4 order (`B -> C -> A -> chore/wave-4-close`).

### Mode B — Optional Parallel Chats (`npm run wave:worktrees`)
```bash
npm run wave:worktrees create wave-4 track-a --base main
npm run wave:worktrees create wave-4 track-b --base main
npm run wave:worktrees create wave-4 track-c --base main
npm run wave:worktrees status
```
