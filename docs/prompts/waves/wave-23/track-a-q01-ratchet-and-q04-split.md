# Wave 23 Phase 23A — Track A (`W23-Q01-RATCHET-AND-Q04-SPLIT`, `feat/wave-23-track-a`) — Timeout-Safe `Q-01` Upward Ratchets (`60/50/40/41/61/42`), Proactive `Q-04` `7 -> 8` ESLint Split & `+0 B` WASM Corpus Zero-Regression Guard

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or mutation floors)*
- `docs/decisions/013-test-strength-gates.md` *(upward-only `Q-01` mutation floor ratchet policy)*
- `docs/decisions/035-wave-23-v1-12-architecture.md` *(§1 `NO STAGE 0A/0B REQUIRED`, `+0 B` `P-18` lock `<= 484,762 B`, `+0 B` frozen WASM `4,633,543 B`; §2 binding timeout-safe floor vector `60/50/40/41/61/42`, Reconciliation #3 deterministic `Q-04` `7 -> 8` ESLint split ruling, Reconciliation #5 exact verified line numbers in `w11-group-q-tools.test.ts`)*
- `docs/analysis/A19-wave-23-p18-headroom-and-v1-12-metrology.md` *(§2.1 live 2-vCPU CI run `48295844058` 6-package mutant-math & `marginToTimeoutRatio >= 1.00×` ruling proving `@sjcad/interchange 49% -> 50%` [`1.0033×` TO, `killed`-only `50.0054% > 50%`!] and `@sjcad/horology 33% -> 41%` [`23.98×` TO, `+1.81 pp`] while vetoing `interchange 51%` [`0.40×`], `horology 42%` [`+0.81 pp`], `cam 43%` [`0.63×`], `leather 41%` [`0.04×`], `assembly 62%` [`0.19×`]; §2.2 `Q-04` `7 -> 8` ESLint split timing & `< 5.5 GB` physical PSS budget; §4 Brief `H19-T1`, `H19-T2`)*
- `docs/prompts/waves/wave-23/WAVE-23-MANIFEST.md` *(Phase 23A Disjoint File Ownership Matrix: `Track A ∩ Track B = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w23-track-a` branched directly off **post-plan `origin/main`** (NO Stage 0A/0B!).
- **Branch & Parallelism:** `feat/wave-23-track-a` (`workspace: "share"`), executing concurrently in parallel with `Track B` (`Track A ∩ Track B = ∅`, zero shared files).
- **Context Budget:** Target `35–48%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-23-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these 5 paths):**
  - `packages/interchange/stryker.config.json` *(`L57`: `thresholds.break: 49 -> 50` ONLY — do NOT edit `mutate`, `timeoutMS`, or `high`/`low`!)*
  - `packages/horology/stryker.config.json` *(`L27`: `thresholds.break: 33 -> 41` ONLY — do NOT edit `mutate`, `timeoutMS`, or `high`/`low`!)*
  - `scripts/run-lint.mjs` *(`LINT_GROUPS` `7 -> 8` deterministic split per Reconciliation #3; preserve `--max-warnings=0` on every group and `100%` file-walk parity!)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L337` `toHaveLength(7) -> toHaveLength(8)`, `L343` `7 -> 8 LINT_GROUPS`, `L520` `interchange: 49 -> 50`, `L522` `horology: 33 -> 41`, `L1398` + `L1426-1451` update `@sjcad/interchange` CLI negative control to `49`/`51` asserting `'thresholds.break 50.00%'` AND add `@sjcad/horology` CLI negative control `40`/`60` asserting `'thresholds.break 41.00%'`; keep `kernel 60`, `leather 40`, `assembly 61`, `cam 42`, and `99` shards / `113` total / `96` Ph. 2A / `18` split files unchanged!)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-23-track-a.md` *(`[NEW]`)*
- **Strictly Forbidden:** `packages/{kernel,leather,assembly,cam}/stryker.config.json` *(HOLD `60/40/61/42`!)*, `packages/kernel/src/**`, `packages/interchange/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/horology/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/leather/**`, `packages/assembly/**`, `packages/cam/**`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 035` §2, `A19` §2.1–§2.2/§4, and Track A's exact 5-file allowlist above, lock Hamilton's binding timeout-safe `Q-01` upward floor vector **`60 / 50 / 40 / 41 / 61 / 42`** (`@sjcad/interchange 49% -> 50%` at `1.0033×` TO + `killed`-only `50.0054% > 50%`, `@sjcad/horology 33% -> 41%` at `23.98×` TO; hold `60/40/61/42`), execute the proactive deterministic **`Q-04` ESLint `7 -> 8` parallel group split** (`< 10.8 s` target / `< 11.8 s` hard, single-process max RSS `< 2.0 GB`, total physical PSS `< 5.5 GB << 7.0 GB`, `0` warnings, `100%` file-walk parity), verify desktop cached corpora zero-regression parity (`X-03 = 5/5`, `F-02 >= 1,692/1,725 = 98.09%`, `X-05 = 982/1,000 = 98.20%`, `00000754` guard intact, `P-13 = 0`), and preserve **`+0 B` `P-18` (`<= 484,762 B`, `+0 B` WASM at `4,633,543 B`)**, passing **`H19-T1` + `H19-T2`**.

## Technical Specification

1. **Binding Timeout-Safe `ADR 013` Floor Ratchets (`60 / 50 / 40 / 41 / 61 / 42` — `marginToTimeoutRatio >= 1.00×`):**
   - Edit ONLY `packages/interchange/stryker.config.json::thresholds.break` (`L57`) from `49` to **`50`** (`+307.00` muts = `1.0033×` TO, `killed`-only `50.0054% > 50%`; `51%` is VETOED at `0.40×`!).
   - Edit ONLY `packages/horology/stryker.config.json::thresholds.break` (`L27`) from `33` to **`41`** (`+23.98` muts = `23.98×` TO, `+1.81 pp`; `42%` is VETOED at `+0.81 pp` / `10` muts!).
   - Leave `packages/{kernel,leather,assembly,cam}/stryker.config.json` **100% untouched** (`60 / 40 / 61 / 42`; `cam 43%` [`0.63×`], `leather 41%` [`0.04×`], and `assembly 62%` [`0.19×`] are VETOED!).

2. **Proactive Deterministic `Q-04` ESLint `7 -> 8` Parallel Group Split (`scripts/run-lint.mjs` — `ADR 035` Reconciliation #3):**
   - **Step 0 — Live Per-Group Uncontended Desktop Timing (Mandatory First):** Run a one-liner importing `runParallelLint` from `./scripts/run-lint.mjs` on uncontended desktop printing `[r.id, r.durationMs]` sorted descending to verify the active critical-path straggler against `domain-interchange-leather` (`10,637 ms` at `v1.11.0`, growing `+4` leather files in Wave 23) and co-critical `domain-horology-asm-cam` (`10,513 ms`).
   - **Deterministic Split Decision:**
     - **Primary Target (`domain-interchange-leather` slowest, expected per `A19` §2.2 & `R26` §2.3):** Replace `LINT_GROUPS[2]` (`domain-interchange-leather`, `scripts/run-lint.mjs:32-35`) with:
       1. **`domain-interchange`**: `['packages/interchange', '--max-warnings=0']`
       2. **`domain-leather`**: `['packages/leather', '--max-warnings=0']`
     - **Fallback Target (ONLY if live uncontended Step-0 desktop timing proves `domain-horology-asm-cam` strictly slower than `domain-interchange-leather`):** Replace `LINT_GROUPS[3]` (`domain-horology-asm-cam`, `scripts/run-lint.mjs:36-40`) with:
       1. **`domain-horology-asm`**: `['packages/horology', 'packages/assembly', '--max-warnings=0']`
       2. **`domain-cam`**: `['packages/cam', '--max-warnings=0']`
   - Update the JSDoc comments in `scripts/run-lint.mjs` (`L12`, `L119`) to state `8` disjoint workspace ESLint groups (`ADR 035`).
   - Measure `/usr/bin/time -v npm run lint`, live per-group durations, AND peak physical PSS sum across children (sampling `/proc/<pid>/smaps_rollup` during `npm run lint`) on uncontended desktop confirming **`< 10.8 s` target (`< 11.8 s` hard)**, single-process max RSS **`< 2.0 GB`**, total physical PSS **`< 5.5 GB << 7.0 GB`** CI ceiling, and **`0` warnings**!

3. **Synchronize `packages/kernel/tests/w11-group-q-tools.test.ts` (Keep `99` Shards / `113` Files Unchanged in Phase 23A!):**
   - `L337`: `expect(runLintMod.LINT_GROUPS).toHaveLength(7)` -> `toHaveLength(8)`.
   - `L343`: `'proves the 7 LINT_GROUPS ...'` -> `'proves the 8 LINT_GROUPS ...'` (verifies `0` omitted and `0` duplicated files across all `566+` linted files!).
   - `L520`: `interchange: 49` -> `interchange: 50`; `L522`: `horology: 33` -> `horology: 41` inside `lockedFloors` (keeping `kernel: 60`, `leather: 40`, `assembly: 61`, `cam: 42`).
   - `L1398` & `L1426-1451`: update the `@sjcad/interchange` CLI negative control to feed **`49` Killed / `51` Survived** and assert exit code `1` with stderr containing **`'thresholds.break 50.00%'`** (`L1451`), keep `@sjcad/cam` `41% < 42.00%` (`L1424`), AND append an explicit **`@sjcad/horology` CLI negative control** feeding **`40` Killed / `60` Survived** (into `mutation-report-horology-pure`) asserting exit code `1` with stderr containing **`'thresholds.break 41.00%'`**!
   - Leave `99` shards, `96` Phase 2A pure modules, `113` total mutated files (`L902`), `18` split files (`L903`), `buildComplete99ShardInputs` (`L1463`), and `horologyExpectedFiles` (`L1714` `5`) **100% unchanged** (Phase 23B Track C expands `99 -> 101` shards / `115` pure modules after Track B merges!).

4. **Desktop Cached Corpora Zero-Regression Verification (`H19-T2`, `+0 B` WASM):**
   - Run cached desktop `replay-corpora.mjs` (without committing `.corpus-cache/`) proving `X-03 = 5/5 <= 1e-6`, `F-02 >= 1,692/1,725 (98.09%)` (`F02_MAX_VOL_REL_ERROR = 1e-5` locked), `X-05 = 982/1,000 (98.20%)` (`00000754` `1e12 mm` guard intact, `0` WASM crashes, `0` leaks, `P-13 = 0`), and `git ls-files .corpus-cache/` returns `0`.

## Non-Goals
- Do not raise `@sjcad/interchange` to `51%` (`0.40×` VETOED), `@sjcad/horology` to `42%` (`+0.81 pp` VETOED), `@sjcad/cam` to `43%` (`0.63×` VETOED), `@sjcad/leather` to `41%` (`0.04×` VETOED), or `@sjcad/assembly` to `62%` (`0.19×` VETOED).
- Do not add `leather-specialty-patterns` or `leather-specialty-cutlist` shards, or edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/leather/**`, `packages/kernel/src/**`, `packages/app/**`, or `wasm/**`.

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
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-23-track-a.md` recording the `60/50/40/41/61/42` floor audit, before/after live per-group ESLint durations + wall-clock (`< 10.8 s` target / `< 11.8 s` hard) + single-process RSS (`< 2.0 GB`) & physical PSS (`< 5.5 GB`), desktop `X-03`/`F-02`/`X-05` counts (`00000754` guard intact, `P-13 = 0`), and exact `P-18` bytes (`+0 B` = `484,762 B`, `+0 B` WASM). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H19` `H19-T1` + `H19-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts`, `/usr/bin/time -v npm run lint` (`8` groups, `< 10.8 s` target / `< 11.8 s` hard, single-process max RSS `< 2.0 GB`, total physical PSS `< 5.5 GB << 7.0 GB`, `0` warnings), full `npm run verify`, desktop cached corpora (`X-03 5/5`, `F-02 >= 98.09%`, `X-05 = 98.20%`, `00000754` refused, `P-13 = 0`), and `node scripts/check-bundle-size.mjs` (`<= 484,762 B`, `+0 B`, `3` `.js` assets, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,750 B`) all pass with `lockedFloors = {60, 50, 40, 41, 61, 42}` (`99` shards / `113` files unchanged); certified by **both `@jay` and `@hamilton` (`H19-T1`, `H19-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` touches strictly Track A's 5 allowlisted paths (`Track A ∩ Track B = ∅`), `packages/{kernel,leather,assembly,cam}/stryker.config.json` & `packages/kernel/src/**` & `.github/workflows/mutation.yml` have zero diffs, `git ls-files .corpus-cache/` returns `0`, and all immutable locks are untouched.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` proves (a) `8` `LINT_GROUPS` cover `100%` of `eslint.config.mjs` files with `0` omitted and `0` duplicated; (b) `@sjcad/interchange = 49%` exits `1` citing `thresholds.break 50.00%`, `@sjcad/horology = 40%` exits `1` citing `thresholds.break 41.00%`, and `@sjcad/cam = 41%` exits `1` citing `thresholds.break 42.00%`; and (c) Step 0 live per-group timings honestly justify the chosen split target (`domain-interchange-leather` primary or `domain-horology-asm-cam` fallback).
