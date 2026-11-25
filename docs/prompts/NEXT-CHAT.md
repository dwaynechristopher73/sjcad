# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream (Wave 1 Tracks A/B/D/E **100% MERGED GREEN** on `main` `7b06588`) | **Base `main`:** clean `main` (`7b06588` + checkpoint commit) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: Execute **Wave 1 Close-Out (`chore/wave-1-close`)** & Advance to **`INFRA-BENCH-3`**

All 4 active Wave 1 Multi-Team tracks passed independent `@verifier` audits and GitHub Actions CI and are merged into `main` (`7b06588`) with **62 unique files and 0 overlaps**:
- **PR #30 (`29d34f1`, CI `45595652646`):** Track A (`M3.2` 2D SVG/DXF + `clipper2-ts@2.0.1-19` + DXF import)
- **PR #31 (`8bbe9f8`, CI `45595692883`):** Track B (`M3.3` CAx-IF STEP AP242 + shrink STL/3MF + Bridgeport DRO setup sheets + additive XCAF port)
- **PR #32 (`55a4991`, CI `45595721177`):** Track D (`AOT-MATH-1` `@sjcad/leather`, `@sjcad/horology`, `@sjcad/assembly` pure-TS math)
- **PR #33 (`7b06588`, CI `45595729635`):** Track E (`M3.4a-CORE` headless sketch entities, immutable modify ops, `symmetric`/`collinear` solver)

Execute **Merge 5 — Coordinator Wave-1 Close (`chore/wave-1-close`)** per **`docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md` §3**:
1. **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`, and `docs/handoffs/sessions/2026-11-25-wave-1-coordinator-checkpoint.md`.
2. **Sync Dependencies & Branch:** Confirm post-merge `main` CI Run `45597277240` is green, create branch `chore/wave-1-close` off `main`, and run `npm ci` so local `node_modules` has `clipper2-ts@2.0.1-19`.
3. **Wire Root Barrel Re-Exports:**
   - `packages/interchange/src/index.ts`: Re-export `./2d/index.js` and `./3d/index.js` cleanly (preserving existing `INTERCHANGE_PACKAGE_META` & contracts with zero name collisions).
   - `packages/kernel/src/index.ts`: Re-export Track B's new additive XCAF types from `./port/brep-kernel.js`, Track E's new sketch schema/profile types (`SketchEllipseEntity`, `SketchSymmetricConstraint`, `SketchCollinearConstraint`, `ExtendedSketch*`, `createEllipseSketchPrimitives`, `ExtractSketchProfilesOptions`), and all `./sketch/sketch-modify.js` exports.
4. **Benchmark Harness Ingestion & Full Verification Gate:**
   - Inspect `packages/kernel/scripts/run-benchmarks.mjs`: if it currently only scans `packages/kernel/tests/**`, wire clean multi-package Vitest JSON ingestion for `@sjcad/interchange`, `@sjcad/leather`, `@sjcad/horology`, and `@sjcad/assembly` so the newly landed ADR `011` metric tests (`K-08`, `X-01`, `X-02`, `X-06`–`X-11`, `L-01`, `H-04`, `H-05`, `A-02`, `S-02`, `S-03`) are honestly measured in `SCORECARD.md` (zero fabrication, zero tolerance weakening).
   - Run full **`npm run verify`** (`typecheck` `7/7`, `lint` `0` warnings, `test:unit` all `7` packages, `build`, `check:bundle` `P-18`, `test:e2e`) and **`npm run test:coverage`**.
   - Run desktop **`npm run bench`** (confirming `P-03 <= 50 ms` p95, `P-07 <= 1,100 ms` med, `S-05 <= 4/16 ms`, `P-13` `0` leaks, and `regression: PASS`) and commit the updated `docs/benchmarks/results/<date>-<sha>-desktop.json` & regenerated `docs/benchmarks/SCORECARD.md`.
5. **Independent `@verifier`, PR Merge & Queue Advance:**
   - Have `@verifier` audit `chore/wave-1-close`, open PR, confirm GitHub Actions CI (`coverage` + `verify`) green, and merge to `main`.
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, and `docs/handoffs/sessions/2026-11-25-wave-1-close.md`, then invoke `@planner` (or emit the bounded `INFRA-BENCH-3` brief in `docs/prompts/queued-infra-bench-3.md` / `docs/prompts/active-session.md`) and advance **`docs/prompts/NEXT-CHAT.md`** to **`INFRA-BENCH-3`**.
