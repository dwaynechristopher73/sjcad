# Wave 24 Phase 24A — Track A (`W24-Q01-RATCHET-AND-Q04-SPLIT`, `feat/wave-24-track-a`) — Timeout-Safe `Q-01` Upward Ratchet (`@sjcad/leather 40% -> 42%`, `60/50/42/41/61/42`), Proactive `Q-04` `8 -> 9` ESLint Split & `+0 B` WASM Corpus Zero-Regression Guard

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or mutation floors)*
- `docs/decisions/013-test-strength-gates.md` *(upward-only `Q-01` mutation floor ratchet policy)*
- `docs/decisions/036-wave-24-v1-13-architecture.md` *(§1 post-Stage-0A `+0 B` `P-18` lock `<= Stage 0A` [max `484,500 B`], `+0 B` frozen WASM `4,633,543 B`; §2 binding timeout-safe floor vector `60/50/42/41/61/42`, Reconciliation #3 proactive `Q-04` `8 -> 9` ESLint split ruling, Reconciliation #6 exact verified line numbers in `w11-group-q-tools.test.ts`)*
- `docs/analysis/A20-wave-24-p18-headroom-and-v1-13-metrology.md` *(§2.1 live 2-vCPU CI run `48532861364` 6-package mutant-math & `marginToTimeoutRatio >= 1.00×` ruling proving `@sjcad/leather 40% -> 42%` [`+294.22` muts = `1.1019×` TO, `killed`-only `42.1749% > 42.00%`!] while vetoing `leather 43%` [`0.52×`], `cam 43%` [`0.63×`], `interchange 51%` [`0.40×`], `horology 42%` [`+0.81 pp`], `assembly 62%` [`0.19×`]; §2.2 `Q-04` `8 -> 9` ESLint split timing & `availableParallelism()` CI PSS guard `4.151 GB << 5.5 GB`; §4.2 Brief `H20-T1`, `H20-T3`)*
- `docs/prompts/waves/wave-24/WAVE-24-MANIFEST.md` *(Phase 24A Disjoint File Ownership Matrix: `Track A ∩ Track B = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w24-track-a` branched off **post-Stage-0A `origin/main`** (ONLY after Stage 0A `chore/wave-24-seam-prep` merges green onto `main`!).
- **Branch & Parallelism:** `feat/wave-24-track-a` (`workspace: "share"`), executing concurrently in parallel with `Track B` (`Track A ∩ Track B = ∅`, zero shared files).
- **Context Budget:** Target `35–48%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these 4 paths):**
  - `packages/leather/stryker.config.json` *(`L55`: `thresholds.break: 40 -> 42` ONLY — do NOT edit `mutate`, `timeoutMS`, or `high`/`low`!)*
  - `scripts/run-lint.mjs` *(`L42-50`: replace `domain-horology-asm-cam` with `domain-horology-asm` + `domain-cam`, expanding `LINT_GROUPS` `8 -> 9`; preserve `L134` `Math.min(LINT_GROUPS.length, Math.max(4, availableParallelism()))` CI PSS guard & `--max-warnings=0`; update JSDoc `L13`, `L125`)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`L337` `toHaveLength(8) -> toHaveLength(9)`, `L343` `8 -> 9 LINT_GROUPS`, `L521` `leather: 40 -> 42`, append `@sjcad/leather` CLI negative control right after `L1480` feeding `41` Killed / `59` Survived in `src/stitch-line.ts` asserting exit code `1` & `'thresholds.break 42.00%'`; hold `kernel 60`, `interchange 50`, `horology 41`, `assembly 61`, `cam 42`, and `101` shards / `115` total / `98` Ph. 2A / `18` split files unchanged!)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-track-a.md` *(`[NEW]`)*
- **Strictly Forbidden:** `packages/{kernel,interchange,horology,assembly,cam}/stryker.config.json` *(HOLD `60/50/41/61/42`!)*, `packages/kernel/src/**`, `packages/leather/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/cam/**`, `packages/interchange/**`, `packages/horology/**`, `packages/assembly/**`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 036` §2, `A20` §2.1–§2.2/§4.2, and Track A's exact 4-file allowlist above, lock Hamilton's binding timeout-safe `Q-01` upward floor vector **`60 / 50 / 42 / 41 / 61 / 42`** (`@sjcad/leather 40% -> 42%` at `1.1019×` TO + `killed`-only `42.1749% > 42.00%`; hold `60/50/41/61/42`), execute the proactive **`Q-04` ESLint `8 -> 9` parallel group split** (`domain-horology-asm-cam` -> `domain-horology-asm` + `domain-cam`, preserving `L134` `availableParallelism()` CI PSS guard `<= 4` children -> `4.151 GB << 5.5 GB`, `< 10.8 s` target / `< 11.8 s` hard, single-process max RSS `< 2.0 GB`, `0` warnings, `100%` file-walk parity), verify desktop cached corpora zero-regression parity (`X-03 = 5/5`, `F-02 >= 1,692/1,725 = 98.09%`, `X-05 = 982/1,000 = 98.20%`, `00000754` guard intact, `P-13 = 0`), and preserve **`+0 B` `P-18` (`<= Stage 0A`, max `484,500 B`, `+0 B` WASM at `4,633,543 B`)**, passing **`H20-T1` + `H20-T3`**.

## Technical Specification

1. **Binding Timeout-Safe `ADR 013` Floor Ratchet (`60 / 50 / 42 / 41 / 61 / 42` — `marginToTimeoutRatio >= 1.00×`):**
   - Edit ONLY `packages/leather/stryker.config.json::thresholds.break` (`L55`) from `40` to **`42`** (`+2 pp` jump: `+294.22` muts = `1.1019×` TO, `killed`-only `42.1749% > 42.00%`; `43%` is VETOED at `0.52×`!).
   - Leave `packages/{kernel,interchange,horology,assembly,cam}/stryker.config.json` **100% untouched** (`60 / 50 / 41 / 61 / 42`; `cam 43%` [`0.63×`], `interchange 51%` [`0.40×`], `horology 42%` [`+0.81 pp`], and `assembly 62%` [`0.19×`] are VETOED!).

2. **Proactive `Q-04` ESLint `8 -> 9` Parallel Group Split (`scripts/run-lint.mjs` — `ADR 036` Reconciliation #3):**
   - **Step 0 — Baseline Per-Group Uncontended Desktop Timing:** Run `runParallelLint()` before editing to record baseline `#1` straggler `domain-horology-asm-cam` (`10,653 ms` at `v1.12.0`).
   - Replace `LINT_GROUPS[4]` (`domain-horology-asm-cam`, `scripts/run-lint.mjs:42-50`) with two strictly disjoint groups (`8 -> 9` total):
     1. **`domain-horology-asm`**: `['packages/horology', 'packages/assembly', '--max-warnings=0']`
     2. **`domain-cam`**: `['packages/cam', '--max-warnings=0']`
   - **Strictly preserve `scripts/run-lint.mjs:134`:** `const maxConcurrency = Math.min(LINT_GROUPS.length, Math.max(4, availableParallelism()));` (`<= 4` simultaneous children on 2-vCPU CI runners -> `+0 B` CI PSS delta, `~4.151 GB << 5.5 GB << 7.0 GB`!).
   - Update JSDoc comments in `scripts/run-lint.mjs` (`L13`, `L125`) to state `9` disjoint workspace ESLint groups (`ADR 036`).
   - Measure `/usr/bin/time -v npm run lint`, live per-group durations, AND peak physical PSS across children via `/proc/<pid>/smaps_rollup` (both desktop `9`-way and CI-bounded `4`-way) confirming **`< 10.8 s` target (`< 11.8 s` hard)**, single-process max RSS **`< 2.0 GB`**, CI-bounded (`concurrency=4`) physical PSS **`< 5.5 GB << 7.0 GB`**, and **`0` warnings**!

3. **Synchronize `packages/kernel/tests/w11-group-q-tools.test.ts` (Hold `101` Shards / `115` Files Unchanged in Phase 24A!):**
   - `L337`: `expect(runLintMod.LINT_GROUPS).toHaveLength(8)` -> `toHaveLength(9)`.
   - `L343`: `'proves the 8 LINT_GROUPS ...'` -> `'proves the 9 LINT_GROUPS ...'` (verifies `0` omitted and `0` duplicated files across all `573+` linted files!).
   - `L521`: `leather: 40` -> `leather: 42` inside `lockedFloors` (keeping `kernel: 60`, `interchange: 50`, `horology: 41`, `assembly: 61`, `cam: 42`).
   - Right after `L1480` (`expect(lowHorologyCli.stderr).toContain('thresholds.break 41.00%')`), append an explicit **`@sjcad/leather` CLI negative control** feeding **`41` Killed / `59` Survived** (in `src/stitch-line.ts` under `mutation-report-leather-patterns-stitch`) asserting `expect(lowLeatherCli.status).toBe(1)` and `expect(lowLeatherCli.stderr).toContain('thresholds.break 42.00%')`!
   - Hold `101` shards (`L515-516`, `L723`, `L734`, `L741`, `L1486`, `L1549`), `98` Phase 2A pure modules (`L612`), `115` total mutated files (`L904`), `18` split files (`L905`), `buildComplete101ShardInputs` (`L1492`/`L1548`), and `horologyExpectedFiles` (`L1743` `5`) **100% unchanged** (Phase 24B Track C expands `101 -> 103` shards / `117` pure modules after Track B merges!).

4. **Desktop Cached Corpora Zero-Regression Verification (`H20-T3`, `+0 B` WASM):**
   - Run cached desktop `replay-corpora.mjs` (without committing `.corpus-cache/`) proving `X-03 = 5/5 <= 1e-6`, `F-02 >= 1,692/1,725 (98.09%)` (`F02_MAX_VOL_REL_ERROR = 1e-5` locked), `X-05 = 982/1,000 (98.20%)` (`00000754` `1e12 mm` guard intact, `0` WASM crashes, `0` leaks, `P-13 = 0`), and `git ls-files .corpus-cache/` returns `0`.

## Non-Goals
- Do not raise `@sjcad/leather` to `43%` (`0.52×` VETOED), `@sjcad/cam` to `43%` (`0.63×` VETOED), `@sjcad/interchange` to `51%` (`0.40×` VETOED), `@sjcad/horology` to `42%` (`+0.81 pp` VETOED), or `@sjcad/assembly` to `62%` (`0.19×` VETOED).
- Do not add `cam-workholding-setups` or `cam-probing-pickup` shards, or edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/cam/**`, `packages/kernel/src/**`, `packages/app/**`, or `wasm/**`.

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
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-track-a.md` recording the `60/50/42/41/61/42` floor audit, before/after live per-group ESLint durations + wall-clock (`< 10.8 s` target / `< 11.8 s` hard) + single-process RSS (`< 2.0 GB`) & physical PSS (desktop `9`-way and CI-bounded `4`-way `< 5.5 GB`), desktop `X-03`/`F-02`/`X-05` counts (`00000754` guard intact, `P-13 = 0`), and exact `P-18` bytes (`+0 B` vs Stage 0A, max `484,500 B`, `+0 B` WASM). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H20` `H20-T1` + `H20-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts`, `/usr/bin/time -v npm run lint` (`9` groups, `< 10.8 s` target / `< 11.8 s` hard, single-process max RSS `< 2.0 GB`, CI-bounded `4`-way physical PSS `< 5.5 GB << 7.0 GB`, `0` warnings), full `npm run verify`, desktop cached corpora (`X-03 5/5`, `F-02 >= 98.09%`, `X-05 = 98.20%`, `00000754` refused, `P-13 = 0`), and `node scripts/check-bundle-size.mjs` (`<= Stage 0A` `+0 B`, max `484,500 B`, `3` `.js` assets, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,800 B`) all pass with `lockedFloors = {60, 50, 42, 41, 61, 42}` (`101` shards / `115` files unchanged); certified by **both `@jay` and `@hamilton` (`H20-T1`, `H20-T3`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` touches strictly Track A's 4 allowlisted paths (`Track A ∩ Track B = ∅`), `packages/{kernel,interchange,horology,assembly,cam}/stryker.config.json` & `packages/cam/**` & `packages/kernel/src/**` & `.github/workflows/mutation.yml` have zero diffs, `git ls-files .corpus-cache/` returns `0`, and all immutable locks are untouched.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` proves (a) `9` `LINT_GROUPS` cover `100%` of `eslint.config.mjs` files with `0` omitted and `0` duplicated; (b) `scripts/run-lint.mjs:134` preserves `availableParallelism()` CI concurrency cap (`<= 4` active children); and (c) `@sjcad/leather = 41%` (`41/59`) exits `1` citing `'thresholds.break 42.00%'` alongside existing `interchange 50.00%`, `horology 41.00%`, and `cam 42.00%` CLI negative controls.
