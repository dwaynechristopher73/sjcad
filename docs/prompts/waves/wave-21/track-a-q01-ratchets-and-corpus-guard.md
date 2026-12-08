# Wave 21 Phase 21A — Track A (`W21-Q01-RATCHETS-AND-CORPUS-GUARD`, `feat/wave-21-track-a`) — Timeout-Safe `Q-01` Upward Floor Ratchets (`60/49/40/33/61/36`) & `+0 B` WASM External Corpus Plateau Guard

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or mutation floors)*
- `docs/decisions/013-test-strength-gates.md` *(upward-only `Q-01` mutation floor ratchet policy)*
- `docs/decisions/021-wave-11-scorecard-closure-and-v1-ga.md` *(§7 diminishing-returns corpus freeze rule)*
- `docs/decisions/033-wave-21-v1-10-architecture.md` *(§2 binding timeout-safe floor vector `60/49/40/33/61/36`, Reconciliations #3/#4/#6 exact line numbers & `DEFAULT_CURVE_CHORD_TOL_MM = 5e-4 mm`)*
- `docs/analysis/A17-wave-21-p18-headroom-and-v1-10-metrology.md` *(§2.2 live 2-vCPU CI run `48082189319` 6-package mutant-math & `marginToTimeoutRatio >= 1.00×` veto proving why `@sjcad/interchange` stops at `49%` and `@sjcad/cam` at `36%`; §4 Brief `H17-T1`, `H17-T2`)*
- `docs/research/R24-wave-21-v1-10-scope.md` *(§4.3 forensic audit of `33/33` `F-02` & `18/18` `X-05` remaining misses)*
- `docs/prompts/waves/wave-21/WAVE-21-MANIFEST.md` *(Phase 21A Disjoint File Ownership Matrix: `Track A ∩ Track B = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w21-track-a` branched off post-plan `origin/main` (No Stage 0 required!).
- **Branch & Parallelism:** `feat/wave-21-track-a` (`workspace: "share"`), executing concurrently in parallel with `Track B` (`Track A ∩ Track B = ∅`, zero shared files).
- **Context Budget:** Target `35–48%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-21-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/interchange/stryker.config.json` *(`thresholds.break: 48 -> 49` ONLY — do NOT edit `mutate`!)*
  - `packages/cam/stryker.config.json` *(`thresholds.break: 35 -> 36` ONLY — do NOT edit `mutate`!)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`lockedFloors.interchange = 49` `L520`, `lockedFloors.cam = 36` `L524`, holding `kernel 60`, `leather 40`, `horology 33`, `assembly 61`; CLI negative controls `cam 35% < 36.00%` `L1395/1412` & `interchange 48% < 49.00%` `L1422/1439`; keep `95` shards / `107` total / `90` Ph. 2A / `18` split files unchanged!)*
  - *(Optional Step-0-gated ONLY if cached `F-02` `25` `nearMiss` check lifts `+1+` valid designs w/ `0` regressions, `<= 5%` slowdown, `+0 B` App JS, `+0 B` WASM, `P-13 = 0`, `F02_MAX_VOL_REL_ERROR = 1e-5` immutable)* `packages/kernel/src/bench/fusion-gallery-translator.ts` & `packages/kernel/tests/bench-fusion-remediation.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-21-track-a.md` *(`[NEW]`)*
- **Strictly Forbidden:** `packages/{kernel,leather,horology,assembly}/stryker.config.json` *(HOLD `60/40/33/61`!)*, `packages/kernel/src/adapter/occt-wasm-kernel.ts` *(FROZEN!)*, `packages/kernel/src/{port,bench/metric-registry,index}.ts`, `packages/cam/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/interchange/{src/**,tests/**,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/**`, `packages/app/**`, `docs/{manual,handson}/**`, `wasm/**`, `.corpus-cache/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 033` §2, `A17` §2.2/§4, `R24` §4.3, and Track A's exact allowlist above, enforce Hamilton's binding timeout-safe `Q-01` upward floor vector **`60 / 49 / 40 / 33 / 61 / 36`** (`@sjcad/interchange 48% -> 49%`, `@sjcad/cam 35% -> 36%`; holding `kernel 60%`, `leather 40%`, `horology 33%`, `assembly 61%`), verify desktop cached corpora zero-regression parity (`X-03 = 5/5`, `F-02 >= 1,692/1,725 = 98.09%`, `X-05` frozen `982/1,000 = 98.20%` with `0` edits to `occt-wasm-kernel.ts`), run the optional read-only Step 0 `DEFAULT_CURVE_CHORD_TOL_MM` (`5e-4 mm`) probe on cached `F-02` `nearMiss` designs, and hold **`P-18 <= 480,500 B`** (Target `<= 479,600 B`, `+0 B` WASM at `4,633,543 B`, `3` `.js` assets), passing **`H17-T1` + `H17-T2`**.

## Technical Specification

1. **Binding Timeout-Safe `ADR 013` Floor Ratchets (`60 / 49 / 40 / 33 / 61 / 36` — `marginToTimeoutRatio >= 1.00×`):**
   - Edit ONLY `packages/interchange/stryker.config.json::thresholds.break` from `48` to **`49`** (`+358.4` muts = `1.16×` timeout pool; do NOT raise to `50%` and do NOT touch `mutate`, `timeoutMS`, or `high`/`low`!).
   - Edit ONLY `packages/cam/stryker.config.json::thresholds.break` from `35` to **`36`** (`+223.2` muts = `1.50×` timeout pool; do NOT raise to `37%` and do NOT touch `mutate`, `timeoutMS`, or `high`/`low`!).
   - Leave `packages/{kernel,leather,horology,assembly}/stryker.config.json` **100% untouched** (`60 / 40 / 33 / 61`).

2. **Synchronize `packages/kernel/tests/w11-group-q-tools.test.ts` (Keep `95` Shards / `107` Files Unchanged in Phase 21A!):**
   - Update `lockedFloors` (`L518-525`): `interchange: 48 -> 49` (`L520`), `cam: 35 -> 36` (`L524`), keeping `kernel: 60`, `leather: 40`, `horology: 33`, `assembly: 61`.
   - Update the CLI negative-control assertions:
     - `L1395-1412`: feed `@sjcad/cam = 35%` (`35` Killed / `65` Survived) and assert exit code `1` with stderr containing `'thresholds.break 36.00%'`.
     - `L1422-1439`: feed `@sjcad/interchange = 48%` (`48` Killed / `52` Survived) and assert exit code `1` with stderr containing `'thresholds.break 49.00%'`.
   - Leave `95` shards, `90` Phase 2A pure modules, `107` total mutated files, and `18` split files **100% unchanged** (Phase 21B Track C expands `95 -> 97` shards / `111` pure modules after Track B merges!).

3. **Optional Read-Only Step 0 `F-02` `DEFAULT_CURVE_CHORD_TOL_MM` Probe & Desktop Cached Corpus Verification (`+0 B` WASM):**
   - **Step 0 (Read-Only Probe First):** Inspect `DEFAULT_CURVE_CHORD_TOL_MM = 5e-4` (`packages/kernel/src/bench/fusion-gallery-translator.ts:209`, used at `L1259`/`L1289`/`L3361`) against the `25` cached `F-02` `nearMiss` (`1e-5 < volRel <= 1e-4`) designs. Test whether tightening `DEFAULT_CURVE_CHORD_TOL_MM` (e.g. `1e-4` or `2e-5 mm`) converts any NURBS/ellipse `nearMiss` design to `<= 1e-5`!
     - **Keep Gate (Strict):** Edit `fusion-gallery-translator.ts` + `bench-fusion-remediation.test.ts` **ONLY IF** the full cached `F-02` replay proves strictly **`+1+` net valid design lifts**, **`0` regressions**, **`<= 5%` replay slowdown**, **`+0 B` App JS**, **`+0 B` WASM**, **`P-13 = 0`**, and **`F02_MAX_VOL_REL_ERROR = 1e-5` untouched**. If `0` net lifts or any regression occurs, keep `fusion-gallery-translator.ts` and `bench-fusion-remediation.test.ts` **100% untouched** and log the exact empirical probe numbers in the session handoff!
   - **Zero-Regression Desktop Cached Corpus Verification (`H17-T2`):** Run desktop cached `replay-corpora.mjs` proving `X-03 = 5/5 <= 1e-6`, `F-02 >= 1,692/1,725 (98.09%)` (`0` regressions, `F02_MAX_VOL_REL_ERROR = 1e-5` locked), `X-05 = 982/1,000 (98.20%)` (`0` regressions, `00000754` `1e12 mm` guard intact, `0` WASM crashes, `0` leaks), `git ls-files .corpus-cache/` returns `0`, and `0` edits to `occt-wasm-kernel.ts`.

## Non-Goals
- Do not raise `@sjcad/interchange` to `50%` or `@sjcad/cam` to `37%` (explicitly vetoed by Hamilton's `>= 1.00×` timeout-pool rule).
- Do not add `cam-millturn-*` shards or edit `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/cam/src/**`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`, `packages/app/**`, or `wasm/**`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
npm run verify
node scripts/check-bundle-size.mjs
# Run cached desktop corpora replay (X-03, F-02, X-05) without committing .corpus-cache/
git ls-files .corpus-cache/
git diff --name-only origin/main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-21-track-a.md` recording the `60/49/40/33/61/36` floor audit, Step 0 `DEFAULT_CURVE_CHORD_TOL_MM` probe results (kept or honestly rejected), desktop `X-03`/`F-02`/`X-05` counts (`00000754` guard intact, `P-13 = 0`), and exact `P-18` bytes (`<= 480,500 B`, `+0 B` WASM). PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H17` `H17-T1` + `H17-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts`, full `npm run verify`, desktop cached corpora (`X-03 5/5`, `F-02 >= 98.09%`, `X-05 = 98.20%`, `00000754` refused, `P-13 = 0`), and `node scripts/check-bundle-size.mjs` (`<= 480,500 B` App JS [Target `<= 479,600 B`], `3` `.js` assets, `4,633,543 B` `+0 B` WASM, `dist/sw.js <= 2,750 B`) all pass with `lockedFloors = {60, 49, 40, 33, 61, 36}` (`95` shards / `107` files unchanged); certified by **both `@jay` and `@hamilton` (`H17-T1`, `H17-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` touches strictly Track A's allowlisted paths (`Track A ∩ Track B = ∅`), `packages/{kernel,leather,horology,assembly}/stryker.config.json` & `packages/kernel/src/adapter/occt-wasm-kernel.ts` & `.github/workflows/mutation.yml` have zero diffs, `git ls-files .corpus-cache/` returns `0`, and all immutable locks are untouched.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` CLI negative controls prove `@sjcad/interchange = 48%` exits `1` citing `thresholds.break 49.00%` and `@sjcad/cam = 35%` exits `1` citing `thresholds.break 36.00%`, and Step 0 `DEFAULT_CURVE_CHORD_TOL_MM` results are reported honestly without ever relaxing `F02_MAX_VOL_REL_ERROR = 1e-5`.
