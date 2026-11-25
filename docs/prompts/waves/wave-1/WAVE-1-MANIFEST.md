# Wave 1 Manifest — Headless Interchange, Torture Benchmarks, AOT Vertical Math & Sketch Core

- **Wave ID:** `wave-1`
- **Architecture Contract:** [ADR 012](../../../decisions/012-multi-team-wave-architecture.md) (Multi-Team Parallel Wave Architecture)
- **Prerequisite Base:** Clean `main` after `HARDEN-FIX-1` merges green and lifts the ADR `013` feature hold (`INFRA-MODULAR-1` `f8308ad`, `INFRA-BENCH-2` `b21d1e3`, and all ADR `013` hardening/perf slices `HARDEN-0`..`PERF-1b` + `HARDEN-FIX-1` already on `main`).
- **UI Safety Guarantee:** **ZERO files in `packages/app/**` are touched by any Wave 1 track.**
- **Active Tracks Notice (`2026-11-24`):** **Track C (`INFRA-BENCH-2`) is ALREADY COMPLETED & MERGED on `main` (PR #22 `b21d1e3`).** Only **4 active tracks (`Track A`, `Track B`, `Track D`, `Track E`)** execute in Wave 1.
  - **Post-`PERF-1a`/`PERF-1b`/`HARDEN-FIX-1` Preservation Notes:**
    - **Track B** (additive XCAF methods in `occt-wasm-kernel.ts`) must preserve `PERF-1b`'s `#edgeAdjacencyCache` and `HARDEN-FIX-1`'s `#surfaceFlagsCache`/`#registeredHandles` invalidation + `#runBooleanWithSimplifyFallback`.
    - **Track E** (`packages/kernel/src/sketch/**`) must preserve `PERF-1a`'s `sparse-linear-algebra.ts` & `S-05` sparse solver fast path (`150-var <= 4 ms`, `400-var <= 16 ms`).

---

## 1. Track Summary & Exit Gates

| Track | Slice ID | Status | Branch | Primary Package(s) | ADR 011 / Owner Gates | Brief |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| **Track A** | `M3.2` | **ACTIVE** | `feat/wave-1-track-a` | `@sjcad/interchange` (`2d`) | `K-08` (SVG/DXF), `X-06`, `X-07`, `X-08`, `X-11` (DXF), `G-06`, `OR-02`, `OR-07`, `OR-10`, `OR-11` | [track-a-m3-2-interchange-2d.md](./track-a-m3-2-interchange-2d.md) |
| **Track B** | `M3.3` | **ACTIVE** | `feat/wave-1-track-b` | `@sjcad/interchange` (`3d`) + thin `@sjcad/kernel` XCAF port | `X-01`, `X-02`, `X-04` (setup sheet), `X-09`, `X-10`, `X-11` (STEP), `G-05`, `OR-03`, `OR-04` | [track-b-m3-3-interchange-3d.md](./track-b-m3-3-interchange-3d.md) |
| ~~**Track C**~~ | ~~`INFRA-BENCH-2`~~ | **DONE** (`b21d1e3`) | ~~`feat/wave-1-track-c`~~ | `@sjcad/kernel` (`quality/pdq-checker.ts`, `bench` + scripts) | Already merged in PR #22 (`b21d1e3`) — **do not re-spawn** | [track-c-infra-bench-2.md](./track-c-infra-bench-2.md) |
| **Track D** | `AOT-MATH-1` | **ACTIVE** | `feat/wave-1-track-d` | `@sjcad/leather`, `@sjcad/horology`, `@sjcad/assembly` | `OR-01`, `OR-13`, `L-01`/`L-02` math, `H-04`, `H-05`, `H-01`–`H-03` involute math, `A-02` `SE(3)` math | [track-d-aot-vertical-math.md](./track-d-aot-vertical-math.md) |
| **Track E** | `M3.4a-CORE` | **ACTIVE** | `feat/wave-1-track-e` | `@sjcad/kernel` (`sketch`) | `S-02` (`symmetric`, `collinear`), `S-03` (non-spline entities & modify ops), `G-01` core | [track-e-m3-4a-sketch-core.md](./track-e-m3-4a-sketch-core.md) |

---

## 2. Disjoint File Ownership Matrix (Zero Pairwise Overlap Proven)

Every file path below belongs to **at most one** Wave 1 track. Any edit outside a track's assigned allowlist fails pre-merge verification.

| Track | Owned Source & Config Allowlist | Owned Test & Handoff Allowlist |
| :--- | :--- | :--- |
| **Track A** (`M3.2`) | `packages/interchange/src/2d/**`<br>`packages/interchange/package.json` *(sole `clipper2-ts` dep owner)*<br>`package-lock.json` *(sole Wave 1 lockfile owner)* | `packages/interchange/tests/2d/**`<br>`docs/handoffs/sessions/*-wave-1-track-a.md` |
| **Track B** (`M3.3`) | `packages/interchange/src/3d/**`<br>`packages/kernel/src/port/brep-kernel.ts` *(additive XCAF port methods only)*<br>`packages/kernel/src/adapter/occt-wasm-kernel.ts` *(additive XCAF adapter methods only)* | `packages/interchange/tests/3d/**`<br>`docs/handoffs/sessions/*-wave-1-track-b.md` |
| **Track C** (`INFRA-BENCH-2`) | `packages/kernel/src/bench/pdq-checker.ts`<br>`packages/kernel/src/bench/corpus-manifest.ts`<br>`packages/kernel/scripts/fetch-corpora.mjs` | `packages/kernel/tests/bench-group-f-x-torture.test.ts`<br>`packages/kernel/tests/bench-pdq.test.ts`<br>`docs/handoffs/sessions/*-wave-1-track-c.md` |
| **Track D** (`AOT-MATH-1`) | `packages/leather/src/**`<br>`packages/horology/src/**`<br>`packages/assembly/src/**` | `packages/leather/tests/**`<br>`packages/horology/tests/**`<br>`packages/assembly/tests/**`<br>`docs/handoffs/sessions/*-wave-1-track-d.md` |
| **Track E** (`M3.4a-CORE`) | `packages/kernel/src/sketch/**` | `packages/kernel/tests/sketch-m3-4a*.test.ts`<br>`docs/handoffs/sessions/*-wave-1-track-e.md` |

### Forbidden Shared Files (Coordinator-Only During Wave 1)
**NO Wave 1 builder track may modify any of the following files:**
- `docs/architecture/NORTH-STAR.md` *(immutable charter)*
- `docs/handoffs/CURRENT-STATE.md`
- `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/**`
- `docs/prompts/active-session.md` and `docs/roadmap/MASTER-ROADMAP.md`
- `packages/app/**` *(100% untouched by Wave 1)*
- `packages/kernel/src/index.ts` and `packages/interchange/src/index.ts` *(shared package root barrels — Coordinator wires re-exports in the post-wave integration commit; Track A/B/C/E tests import directly from their subpath barrels `../src/2d/index.js`, `../src/3d/index.js`, `../src/bench/pdq-checker.js`, `../src/sketch/...`)*
- `packages/kernel/src/document/**`, `packages/kernel/src/bench/metric-registry.ts`, `packages/kernel/tests/boundaries.test.ts`, root `package.json`, `scripts/**`

> **Disjointness Proof:**
> - `packages/interchange`: Track A owns `src/2d/**`, `tests/2d/**`, `package.json`; Track B owns `src/3d/**`, `tests/3d/**`. Root `src/index.ts` is Coordinator-only. Intersection = `∅`.
> - `packages/kernel`: Track B owns only additive XCAF methods in `src/port/brep-kernel.ts` & `src/adapter/occt-wasm-kernel.ts`; Track C owns only new files in `src/bench/` (`pdq-checker.ts`, `corpus-manifest.ts`), `scripts/fetch-corpora.mjs`, and `tests/bench-group-f-x-torture.test.ts` + `tests/bench-pdq.test.ts`; Track E owns only `src/sketch/**` and `tests/sketch-m3-4a*.test.ts`. Root `src/index.ts` and `src/document/**` are Coordinator-only. Intersection = `∅`.
> - `packages/leather`, `packages/horology`, `packages/assembly`: Track D exclusively. Intersection with Tracks A/B/C/E = `∅`.
> - `package-lock.json`: Track A exclusively (Tracks B–E add zero npm dependencies). Intersection = `∅`.
> - `packages/app/**`: Unassigned across all 5 tracks. Intersection = `∅`.

---

## 3. Recommended Merge Order & Post-Wave Close

1. **Merge 1 — Track A (`feat/wave-1-track-a`):** Sole owner of `packages/interchange/package.json` & `package-lock.json` (`clipper2-ts`). Landing first locks dependency state cleanly for CI.
2. **Merge 2 — Track B (`feat/wave-1-track-b`):** Adds `packages/interchange/src/3d/**` and thin additive XCAF methods on `BRepKernel` / `OcctWasmBRepKernel`.
3. ~~**Merge 3 — Track C (`feat/wave-1-track-c`):**~~ **ALREADY MERGED** (`INFRA-BENCH-2`, PR #22 `b21d1e3`).
4. **Merge 3 — Track D (`feat/wave-1-track-d`):** Pure-math engines across `@sjcad/leather`, `@sjcad/horology`, and `@sjcad/assembly`.
5. **Merge 4 — Track E (`feat/wave-1-track-e`):** Headless advanced sketch entities, modify ops, and `symmetric`/`collinear` solver constraints.
6. **Merge 5 — Coordinator Wave-1 Close (`chore/wave-1-close`):**
   - Wire root re-exports in `packages/interchange/src/index.ts` (`./2d/index.js`, `./3d/index.js`) and `packages/kernel/src/index.ts` (`sketch-modify`, XCAF types; `pdq-checker` is already wired on `main`).
   - Run full `npm run verify` + `npm run bench` (updating `docs/benchmarks/SCORECARD.md` and `docs/benchmarks/results/`).
   - Update `docs/handoffs/CURRENT-STATE.md` and `docs/roadmap/MASTER-ROADMAP.md`, then advance `docs/prompts/NEXT-CHAT.md` to **`INFRA-BENCH-3`**.

---

## 4. Ready-to-Paste Worktree Provisioning Commands (Mode B — 4 Active Tracks)

Run from the main repo root once `HARDEN-FIX-1` merges green to `main`:

```bash
npm run wave:worktrees create wave-1 track-a --base main
npm run wave:worktrees create wave-1 track-b --base main
npm run wave:worktrees create wave-1 track-d --base main
npm run wave:worktrees create wave-1 track-e --base main
npm run wave:worktrees status
```

Each track runs inside `../sjcad-wave-1-track-<letter>` on branch `feat/wave-1-track-<letter>`. For Mode A (one Mega-Swarm), see [../README.md](../README.md).
