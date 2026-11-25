# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream | **Base `main`:** clean `main` (code at PR #28 `PERF-1b` `22e1f55` + `@planner` ADR `013` triage docs) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: Execute `HARDEN-FIX-1` (`feat/harden-fix-1-defects-1-to-4`) & Lift ADR `013` Feature Hold

Execute the bounded remediation slice defined in **`docs/prompts/queued-harden-fix-1.md`** from clean `main`.

- **Slice ID & Branch:** `HARDEN-FIX-1` on `feat/harden-fix-1-defects-1-to-4`
- **Classification:** `UI-touching` (`autosave-store.ts` & `sketch-session.ts` touch `@sjcad/app` runtime -> mandatory Layer 2 desktop hands-on regression `01`–`05`, `27/27 PASS` at `0.0000%` diff, `0` golden PNG changes, committed report)
- **Scope (Defects #1–#4 Only):**
  1. **Defect #1 (`packages/kernel/src/topology/topology-naming.ts`):** Replace sparse `new Array<string | undefined>(len)` with `.fill(undefined)` at all 4 builder sites (`buildSweepTopologyTags`, `buildLoftTopologyTags`, `buildPathSweepTopologyTags`, `propagateTopologyTags`) + add 1-untagged & 2+-untagged regression tests in `topology-naming.test.ts` and note resolution in `docs/benchmarks/mutation/surviving-mutants.md` §2.
  2. **Defect #2 (`packages/app/src/persistence/autosave-store.ts`):** Prevent sync `indexedDB.open()` throw from poisoning `dbPromise` + flip `packages/app/tests/autosave-store.test.ts` (~L415–430).
  3. **Defect #3 (`packages/app/src/sketch/sketch-session.ts`):** Increment `#commitGeneration` alongside `#solveGeneration` in `startNewSketch()`, `startEditSketch()`, and `closeSession()` + flip `packages/app/tests/sketch-session.test.ts` (~L289–338).
  4. **Defect #4 (`packages/kernel/src/adapter/occt-wasm-kernel.ts`):** Validate `isValid(evo.result)` on `simplifyAngularTolerance > 0` boolean paths and cleanly release + fall back to `simplifyAngularTolerance: 0` on invalid results (guarding desktop `P-03 <= 50 ms` p95 and `P-07 <= 1,100 ms` med per ADR `013` §7.1) + flip `packages/kernel/tests/property/regressions.test.ts` (~L202–303) and re-enable `'sphere'` in `overlappingHistorySimplifyPairArb` (`generators.ts`).
- **Mandatory Startup Reads:** `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/prompts/INBOX.md`, `docs/decisions/013-test-strength-gates.md` (§6, §7.1–§7.2), and **`docs/prompts/queued-harden-fix-1.md`**.
- **3-Layer Verification & Hold-Lift Close-Out:**
  1. `booleans.prop.test.ts` (`3×` fresh seeds, `0` leaks), desktop `P-03 <= 50 ms` p95 & `P-07 <= 1,100 ms` med, and full **Layer 1 `npm run verify`** (`Q-04` `0` warnings, `P-18` PASS, `P-13` `0` leaks, `0` skipped tests).
  2. **Layer 2 desktop `npm run test:handson -- --trace`** (`27/27 PASS`, `0.0000%` diff, `0` golden PNG changes, committed `docs/handson/reports/<YYYY-MM-DD>-harden-fix-1-<shortsha>.md`).
  3. **Layer 3 GitHub Actions CI** (`coverage` + `verify`) green on PR + independent `@verifier` `PASS`.
  4. Merge PR to `main`, mark Defects #1–#4 processed in `docs/prompts/INBOX.md`, mark **ADR `013` Feature Hold LIFTED** in `CURRENT-STATE.md` & `MASTER-ROADMAP.md`, write `docs/handoffs/sessions/<YYYY-MM-DD>-harden-fix-1.md`, and advance **`docs/prompts/NEXT-CHAT.md`** to launch **Wave 1 Multi-Team Mode** (`docs/prompts/waves/wave-1/WAVE-1-MANIFEST.md`: active Tracks **A `M3.2`**, **B `M3.3`**, **D `AOT-MATH-1`**, **E `M3.4a-CORE`** in parallel; followed by `INFRA-BENCH-3`).
