# Wave 22 Phase 22A — Track A (`W22-Q01-RATCHET-AND-Q04-SPLIT`, `feat/wave-22-track-a`) — Timeout-Safe `@sjcad/cam` `Q-01` Upward Ratchet (`60/49/40/33/61/42`), Proactive `Q-04` `6 -> 7` ESLint Split & `+0 B` WASM Corpus Zero-Regression Guard

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or mutation floors)*
- `docs/decisions/013-test-strength-gates.md` *(upward-only `Q-01` mutation floor ratchet policy)*
- `docs/decisions/034-wave-22-v1-11-architecture.md` *(§2 binding timeout-safe floor vector `60/49/40/33/61/42`, Reconciliation #3 deterministic `Q-04` `6 -> 7` ESLint split ruling, Reconciliation #4 exact line numbers in `w11-group-q-tools.test.ts`)*
- `docs/analysis/A18-wave-22-p18-headroom-and-v1-11-metrology.md` *(§2.1 live 2-vCPU CI run `48173995483` 6-package mutant-math & `marginToTimeoutRatio >= 1.00×` veto proving `@sjcad/cam 36% -> 42%` [`1.57×` TO] while vetoing `43%` [`0.63×`] and `interchange 50%` [`0.58×`]; §2.2 `Q-04` `6 -> 7` ESLint split timing & RSS budget; §4 Brief `H18-T1`, `H18-T2`)*
- `docs/prompts/waves/wave-22/WAVE-22-MANIFEST.md` *(Phase 22A Disjoint File Ownership Matrix: `Track A ∩ Track B = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w22-track-a` branched off **post-Stage-0A `origin/main`** (ONLY after Stage 0A `chore/wave-22-seam-prep` merges green onto `main`!).
- **Branch & Parallelism:** `feat/wave-22-track-a` (`workspace: "share"`), executing concurrently in parallel with `Track B` (`Track A ∩ Track B = ∅`, zero shared files).
- **Context Budget:** Target `35–48%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-22-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/cam/stryker.config.json` *(`thresholds.break: 36 -> 42` ONLY — do NOT edit `mutate`, `timeoutMS`, or `high`/`low`!)*
  - `scripts/run-lint.mjs` *(`LINT_GROUPS` `6 -> 7` deterministic split per Reconciliation #3; preserve `--max-warnings=0` on every group and `100%` file-walk parity!)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L337` `toHaveLength(6) -> toHaveLength(7)`, `L343` `6 -> 7 LINT_GROUPS`, `L524` `cam: 36 -> 42`, `L1397-1398` `41` Killed / `59` Survived, `L1414` `'thresholds.break 42.00%'`; hold `kernel 60`, `interchange 49`, `leather 40`, `horology 33`, `assembly 61`, and keep `97` shards / `111` total / `94` Ph. 2A / `18` split files unchanged!)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-22-track-a.md` *(`[NEW]`)*
- **Strictly Forbidden:** `packages/{kernel,interchange,leather,horology,assembly}/stryker.config.json` *(HOLD `60/49/40/33/61`!)*, `packages/kernel/src/**`, `packages/interchange/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/horology/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/cam/{src/**,tests/**,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 034` §2, `A18` §2.1–§2.2/§4, and Track A's exact allowlist above, lock Hamilton's binding timeout-safe `Q-01` upward floor vector **`60 / 49 / 40 / 33 / 61 / 42`** (`@sjcad/cam 36% -> 42%` at `1.57×` timeout pool; hold `60/49/40/33/61`), execute the proactive deterministic **`Q-04` ESLint `6 -> 7` parallel group split** (`< 10.5 s` target / `< 11.8 s` hard, peak RSS `< 5.0 GB << 7.0 GB`, `0` warnings, `100%` file-walk parity), verify desktop cached corpora zero-regression parity (`X-03 = 5/5`, `F-02 >= 1,692/1,725 = 98.09%`, `X-05 = 982/1,000 = 98.20%`, `00000754` guard intact, `P-13 = 0`), and preserve **`+0 B` `P-18` vs Stage 0A (`<= 482,500 B` Hard Cap / `<= 481,000 B` Target; `+0 B` WASM at `4,633,543 B`)**, passing **`H18-T1` + `H18-T2`**.

## Technical Specification

1. **Binding Timeout-Safe `ADR 013` Floor Ratchet (`60 / 49 / 40 / 33 / 61 / 42` — `marginToTimeoutRatio >= 1.00×`):**
   - Edit ONLY `packages/cam/stryker.config.json::thresholds.break` (`L42`) from `36` to **`42`** (`+250.94` muts = `1.57×` timeout pool of `160`; do NOT raise to `43%` [`0.63×` VETOED!] and do NOT touch `mutate`, `timeoutMS`, or `high`/`low`!).
   - Leave `packages/{kernel,interchange,leather,horology,assembly}/stryker.config.json` **100% untouched** (`60 / 49 / 40 / 33 / 61`; `@sjcad/interchange 50%` is VETOED at `0.58× < 1.00×` on unchanged baseline!).

2. **Proactive Deterministic `Q-04` ESLint `6 -> 7` Parallel Group Split (`scripts/run-lint.mjs` — `ADR 034` Reconciliation #3):**
   - **Step 0 — Live Per-Group Uncontended Desktop Timing (Mandatory First):** Run a one-liner importing `runParallelLint` from `./scripts/run-lint.mjs` on uncontended desktop printing `[r.id, r.durationMs]` sorted descending to empirically identify the active `11.14 s` critical-path straggler.
   - **Deterministic Split Decision:**
     - **Primary Target (`app-suites` slowest, expected per `A18` §2.2 & `eslint.config.mjs:132-151`):** Replace `LINT_GROUPS[5]` (`app-suites`, `scripts/run-lint.mjs:54-64`) with:
       1. **`app-unit-tests`**: `['packages/app/tests', '--max-warnings=0']`
       2. **`app-e2e-handson-perf`**: `['packages/app/e2e', 'packages/app/handson', 'packages/app/perf', 'packages/app/vite.perf.config.ts', '--max-warnings=0']`
     - **Fallback Target (ONLY if live uncontended desktop timing measures `domain-interchange-leather` strictly slower than `app-suites`):** Replace `LINT_GROUPS[2]` (`domain-interchange-leather`, `scripts/run-lint.mjs:31-34`) with:
       1. **`domain-interchange`**: `['packages/interchange', '--max-warnings=0']`
       2. **`domain-leather`**: `['packages/leather', '--max-warnings=0']`
   - Update the JSDoc comments in `scripts/run-lint.mjs` (`L12`, `L115`) to state `7` disjoint workspace ESLint groups (`ADR 034`).
   - Measure `/usr/bin/time -v npm run lint` AND live per-group durations post-split on uncontended desktop confirming **`< 10.5 s` target (`< 11.8 s` hard)**, peak RSS **`< 5.0 GB << 7.0 GB`**, and **`0` warnings**!

3. **Synchronize `packages/kernel/tests/w11-group-q-tools.test.ts` (Keep `97` Shards / `111` Files Unchanged in Phase 22A!):**
   - `L337`: `expect(runLintMod.LINT_GROUPS).toHaveLength(6)` -> `toHaveLength(7)`.
   - `L343`: `'proves the 6 LINT_GROUPS ...'` -> `'proves the 7 LINT_GROUPS ...'` (verifies `0` omitted and `0` duplicated files across all `556+` linted files!).
   - `L524`: `cam: 36` -> `cam: 42` inside `lockedFloors` (keeping `kernel: 60`, `interchange: 49`, `leather: 40`, `horology: 33`, `assembly: 61`).
   - `L1388-1414`: update the `@sjcad/cam` CLI negative control to feed **`41` Killed / `59` Survived** (`L1397-1398`) and assert exit code `1` with stderr containing **`'thresholds.break 42.00%'`** (`L1414`), leaving `@sjcad/interchange 48% < 49.00%` (`L1416-1441`) intact!
   - Leave `97` shards, `94` Phase 2A pure modules, `111` total mutated files, `horology-pure` (`L754-761`), `horologyExpectedFiles` (`L1704`), and `18` split files **100% unchanged** (Phase 22B Track C expands `97 -> 99` shards / `113` pure modules after Track B merges!).

4. **Desktop Cached Corpora Zero-Regression Verification (`H18-T2`, `+0 B` WASM):**
   - Run cached desktop `replay-corpora.mjs` (without committing `.corpus-cache/`) proving `X-03 = 5/5 <= 1e-6`, `F-02 >= 1,692/1,725 (98.09%)` (`F02_MAX_VOL_REL_ERROR = 1e-5` locked), `X-05 = 982/1,000 (98.20%)` (`00000754` `1e12 mm` guard intact, `0` WASM crashes, `0` leaks, `P-13 = 0`), and `git ls-files .corpus-cache/` returns `0`.

## Non-Goals
- Do not raise `@sjcad/cam` to `43%` (`0.63×` VETOED) or `@sjcad/interchange` to `50%` (`0.58×` VETOED).
- Do not add `interchange-3d-pmi-annotations` or `horology-pmi-link` shards, or edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/interchange/**`, `packages/horology/**`, `packages/kernel/src/**`, `packages/app/**`, or `wasm/**`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
/usr/bin/time -v npm run lint
node --input-type=module -e "import { runParallelLint } from './scripts/run-lint.mjs'; const t0 = performance.now(); const { exitCode, results } = await runParallelLint(); console.log('exitCode=' + exitCode + ' totalMs=' + (performance.now()-t0).toFixed(1)); for (const r of [...results].sort((a,b) => b.durationMs - a.durationMs)) console.log(r.id.padEnd(28), r.durationMs.toFixed(1) + ' ms');"
npm run verify
node scripts/check-bundle-size.mjs
# Run cached desktop corpora replay (X-03, F-02, X-05) without committing .corpus-cache/
git ls-files .corpus-cache/
git diff --name-only origin/main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-22-track-a.md` recording the `60/49/40/33/61/42` floor audit, before/after live per-group ESLint durations + wall-clock (`< 10.5 s` target / `< 11.8 s` hard) + peak RSS (`< 5.0 GB`), desktop `X-03`/`F-02`/`X-05` counts (`00000754` guard intact, `P-13 = 0`), and exact `P-18` bytes (`+0 B` vs Stage 0A, `<= 482,500 B` Hard Cap / `<= 481,000 B` Target, `+0 B` WASM). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H18` `H18-T1` + `H18-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts`, `/usr/bin/time -v npm run lint` (`7` groups, `< 10.5 s` target / `< 11.8 s` hard, peak RSS `< 5.0 GB`, `0` warnings), full `npm run verify`, desktop cached corpora (`X-03 5/5`, `F-02 >= 98.09%`, `X-05 = 98.20%`, `00000754` refused, `P-13 = 0`), and `node scripts/check-bundle-size.mjs` (`<= 482,500 B` Hard Cap / `<= 481,000 B` Target, `+0 B` vs Stage 0A, `3` `.js` assets, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,750 B`) all pass with `lockedFloors = {60, 49, 40, 33, 61, 42}` (`97` shards / `111` files unchanged); certified by **both `@jay` and `@hamilton` (`H18-T1`, `H18-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` touches strictly Track A's 4 allowlisted paths (`Track A ∩ Track B = ∅`), `packages/{kernel,interchange,leather,horology,assembly}/stryker.config.json` & `packages/kernel/src/**` & `.github/workflows/mutation.yml` have zero diffs, `git ls-files .corpus-cache/` returns `0`, and all immutable locks are untouched.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` proves (a) `7` `LINT_GROUPS` cover `100%` of `eslint.config.mjs` files with `0` omitted and `0` duplicated; (b) `@sjcad/cam = 41%` exits `1` citing `thresholds.break 42.00%` and `@sjcad/interchange = 48%` exits `1` citing `thresholds.break 49.00%`; and (c) Step 0 live per-group timings honestly justify the chosen split target (`app-suites` primary or `domain-interchange-leather` fallback).
