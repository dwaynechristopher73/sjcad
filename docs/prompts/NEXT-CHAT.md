# SJ Cad — Single Canonical Next-Chat Launch Prompt

> **How to Launch:** Start a brand-new Gemini chat and send:
> ```markdown
> Run `docs/prompts/NEXT-CHAT.md` on SJ Cad.
> ```
> **Queue Status:** Active Primary Stream | **Base `main`:** clean `main` (post-PR #23 `HARDEN-4` `49cf82c` & PR #22 `INFRA-BENCH-2` `b21d1e3`) | **Sole Writer:** Primary Coordinator / `@planner` (per `.agents/rules/04-next-chat-prompt.md`).

---

## Assignment: `HARDEN-3` — Fresh-Seed Property-Based Tests (`fast-check`) for Sketch Solver & Booleans

You are operating as the **SJ Cad Primary Coordinator** executing **`HARDEN-3`** from clean `main` (`49cf82c` + close-out docs commit — both prerequisites `INFRA-BENCH-2` and `HARDEN-4` are merged!):

- **Slice Brief:** `docs/prompts/queued-harden-3.md`
- **Target Git Branch:** `feat/harden-3-property-based-tests`
- **Classification:** `kernel-only` (property tests & `fast-check` devDependency only; ADR `009` / `013` Layer 2 explicitly `N/A (kernel-only slice)`)
- **Active Precision Profiles:** `horology`, `machining`, `leather`
- **ADR `013` Metric Exit Gates:** **`Q-03`** (`100%` pass on fresh seed every run, `{ seed, path, counterexample }` printed on failure, permanent `regressions.test.ts`), **`P-13`** (`0` leaked JS & WASM handles), **`Q-04`** (`0` ESLint errors/warnings under newly merged `npm run lint`).

### Read First (Mandatory Startup)
1. `docs/architecture/NORTH-STAR.md` *(immutable charter — byte-identical)*
2. `docs/handoffs/CURRENT-STATE.md`
3. `docs/prompts/INBOX.md` *(ingest any `Pending Injected Notes`; note open Defects #1–#3 remain queued for `@planner` triage before ADR `013` hold lift)*
4. `docs/decisions/013-test-strength-gates.md` (§4, §8, §9 `Q-03`, Defect-Discovery Rule)
5. `docs/prompts/queued-harden-3.md`
6. `packages/kernel/tests/helpers/robustness-generators.ts` *(reusable seeded sketch & B-Rep generators from `INFRA-BENCH-2`)*

### Execution & Verification Protocol
1. Confirm `git status` is clean on latest `main` and create branch `feat/harden-3-property-based-tests`.
2. Install `"fast-check": "^4.10.2"` in `packages/kernel/package.json` (`devDependencies`) / `package-lock.json` (verify `0` new vulnerabilities & `0` duplicate `vite`/`vitest` majors).
3. Build `packages/kernel/tests/property/`:
   - `generators.ts`: wrap/reuse `packages/kernel/tests/helpers/robustness-generators.ts` cleanly without duplicating logic or altering `S-07`/`F-04`.
   - `sketch-solver.prop.test.ts`: fresh-seed `fc.assert(...)` (pass `seed` ONLY when `process.env['SJCAD_FC_SEED']` is explicitly set) proving **SE(2) rigid-body invariance**, **constraint-order permutation invariance**, **solve idempotency**, and **uniform scale equivariance** across `horology`/`machining`/`leather`.
   - `booleans.prop.test.ts`: fresh-seed `fc.assert(...)` proving **commutativity** (`V(A∪B) ≈ V(B∪A)`, `V(A∩B) ≈ V(B∩A)`), **inclusion-exclusion volume conservation**, **subtraction partition**, `isValidShape === true`, and strict **`P-13` zero JS/WASM handle leaks** (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`), sized so total new property-suite runtime stays **`< 25 s`** on desktop.
   - `regressions.test.ts`: permanent fixed-seed regression suite with mandatory header and `>= 2` deterministic `{ seed, path, endOnFailure: true }` boundary fixtures.
   - **Zero edits to `packages/kernel/src/**` or `packages/app/**`!** If a fresh-seed property test exposes a real bug in `packages/kernel/src/`, follow ADR `013`'s Defect-Discovery Rule: never weaken the invariant or hide the seed — record `{ seed, path, counterexample }` in `docs/prompts/INBOX.md` & the handoff report.
   - Note: check `packages/kernel/vitest.stryker.config.ts` if `booleans.prop.test.ts` (uses OCCT WASM) should be excluded from pure-TS StrykerJS Phase 1!
4. Run the new property suites **3 consecutive times** to prove fresh seeds generate distinct inputs and pass cleanly with `0` leaks.
5. **Layer 1:** Run full `npm run verify` (`typecheck -> lint -> test:unit -> build -> check:bundle -> test:e2e`) + `npm run test:coverage` — confirm `0` ESLint errors/warnings, `0` skipped tests, `P-13` `0` leaks, `P-18` `0 B` bundle bloat, and `12/12` Playwright E2E.
6. **Layer 2:** Record `N/A (kernel-only slice)`.
7. **Independent Verification & Layer 3 CI:** Certify with `@verifier` (confirming fresh-seed execution, novel invariants beyond `S-07`/`F-04`, zero `src/` edits, `P-13` `0` leaks, and byte-identical `NORTH-STAR.md`), open PR, watch `.github/workflows/ci.yml` (`verify` + `coverage`) pass, and merge to `main`.
8. **Close-Out (Hard 70% Context Ceiling — Zero Compaction):**
   - Keep `M3.2` and Wave 1 feature tracks **ON HOLD** per ADR `013`.
   - Update `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/handoffs/sessions/<YYYY-MM-DD>-harden-3.md`, `docs/prompts/INBOX.md`, and advance **`docs/prompts/NEXT-CHAT.md`** to **`HANDSON-1a`** (`docs/prompts/queued-handson-1a.md`, absorbing PR #19's live-watch & remote-capture rules from `INBOX.md`), then end with the fixed 1-line launcher (`Run \`docs/prompts/NEXT-CHAT.md\` on SJ Cad.`).
