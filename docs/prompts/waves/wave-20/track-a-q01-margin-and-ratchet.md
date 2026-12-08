# Wave 20 Phase 20A — Track A (`W20-Q01-MARGIN-AND-RATCHET`, `feat/wave-20-track-a`) — `Q-01` Natural 2-Way File-Boundary Split (`93 -> 94` Shards, `100% <= 40 min`) & Safe `@sjcad/interchange` Upward Ratchet (`46% -> 48%`)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; zero weakened tolerances or mutation floors)*
- `docs/decisions/013-test-strength-gates.md` *(upward-only `Q-01` mutation floor ratchet policy)*
- `docs/decisions/032-wave-20-v1-9-architecture.md` *(§3 `93 -> 94` natural file-boundary split of `interchange-2d-drawing-gdt`, Reconciliation #4 exact line/count parity, strictly `1` upward ratchet `@sjcad/interchange 46% -> 48%`, holding `60/40/33/61/35`)*
- `docs/analysis/A16-wave-20-p18-wasm-and-v1-9-metrology.md` *(§3.2 live 2-vCPU CI run `47872655051` 6-package mutant-weighted margin table proving why `@sjcad/leather` MUST stay at `40%`; §5 Brief `H16-T1`, `H16-T4`)*
- `docs/prompts/waves/wave-20/WAVE-20-MANIFEST.md` *(Phase 20A Disjoint File Ownership Matrix: `Track A ∩ Track B = ∅`)*

### File Ownership Boundaries & Workspace Isolation
- **Critical Workspace Isolation:** NEVER read or modify `/home/dac/projects/sjcad`. Execute exclusively inside clean isolated worktree `/tmp/sjcad-w20-track-a` branched off post-Stage-0B `origin/main` (ONLY after Stage 0A and Stage 0B merge green).
- **Branch & Parallelism:** `feat/wave-20-track-a` (`workspace: "share"`), executing concurrently in parallel with `Track B` (`A ∩ B = ∅`, zero shared files).
- **Context Budget:** Target `35–48%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `.github/workflows/mutation.yml` *(`93 -> 94` shards: split `interchange-2d-drawing-gdt` at natural file boundary into `interchange-2d-drawing-gdt` + `interchange-2d-drawing-multisheet`; update `94-Shard Phase 1 + 2A`, `all 94 parallel shards`, `Merge 94 Shards & Enforce Package Thresholds`)*
  - `scripts/run-mutation-summary.mjs` *(`93 -> 94` canonical shard registry matching `mutation.yml` 1:1)*
  - `packages/interchange/stryker.config.json` *(`thresholds.break: 46 -> 48` ONLY — do NOT edit `mutate`!)*
  - `packages/kernel/tests/w11-group-q-tools.test.ts` *(`94` shards, `106` total mutated files / `89` Phase 2A / `18` split files unchanged, `lockedFloors.interchange = 48` holding `60/40/33/61/35`, CLI negative control for `interchange = 47%` failing `thresholds.break 48.00%`)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-track-a.md` *(`[NEW]`)*
- **Strictly Forbidden:** `packages/{kernel,leather,horology,assembly,cam}/stryker.config.json` *(HOLD `60/40/33/61/35`!)*, `packages/kernel/{src/**,scripts/**,vitest.stryker*.config.ts}`, `packages/kernel/tests/{bench-registry,infra-wasm-1-custom-occt,infra-wasm-3-pmi-and-guards,step-healing}.test.ts`, `packages/interchange/{src/**,tests/**,vitest.stryker.config.ts}`, `packages/app/**`, `scripts/{check-bundle-size,run-lint}.mjs`, `docs/{manual,handson}/**`, `wasm/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 032` §3, `A16` §3.2/§5, and Track A's exact allowlist above, eliminate the sole `> 40 min` live CI shard (`interchange-2d-drawing-gdt`, `46.82 min` in run `47872655051`) via a clean natural 2-way file-boundary split (`93 -> 94` shards, `18` split files unchanged, `delta === 0` mutant parity, `0` `RuntimeError`s) and apply strictly `1` variance-safe upward `ADR 013` floor ratchet (`@sjcad/interchange 46% -> 48%`, holding `kernel 60%`, `leather 40%`, `horology 33%`, `assembly 61%`, `cam 35%`) at strictly **`+0 B` `P-18`** vs Stage 0B (`<= 480,000 B`), passing **`H16-T1` + `H16-T4`**.

## Technical Specification

1. **Natural 2-Way File-Boundary Split of `interchange-2d-drawing-gdt` (`93 -> 94` Shards, `0` New Split Files):**
   - Replace the 2-file entry in `.github/workflows/mutation.yml:271-275` (`mutate: 'src/2d/technical-drawing-gdt.ts,src/2d/technical-drawing-multisheet.ts'`) with two clean single-file shards (no `@anchor` line ranges needed; `splitFileCount` remains **`18`**!):
     - **`interchange-2d-drawing-gdt`**: `mutate: 'src/2d/technical-drawing-gdt.ts'` (`1,261 LOC`, `~25–27 min` projected)
     - **`interchange-2d-drawing-multisheet`**: `mutate: 'src/2d/technical-drawing-multisheet.ts'` (`1,034 LOC`, `~19–22 min` projected)
   - Update `.github/workflows/mutation.yml` labels cleanly (`L1` `(94-Shard Phase 1 + 2A)`, `L12` `all 94 parallel shards`, `L614` `Merge 94 Shards & Enforce Package Thresholds`).
   - Update `scripts/run-mutation-summary.mjs` `interchange.shards` (`L76`) inserting `'interchange-2d-drawing-multisheet'` right after `'interchange-2d-drawing-gdt'` (`22 -> 23` interchange shards; `93 -> 94` total shards).

2. **Strictly `1` Upward `ADR 013` Floor Ratchet (`@sjcad/interchange 46% -> 48%`, Hold `5/6` Floors):**
   - Edit ONLY `packages/interchange/stryker.config.json::thresholds.break` from `46` to **`48`** (keep `mutate` at `33` files, `timeoutMS: 5000`, `timeoutFactor: 2`, and `high: 80` / `low: 60` unchanged!).
   - Leave `packages/{kernel,leather,horology,assembly,cam}/stryker.config.json` **100% untouched** (`60 / 40 / 33 / 61 / 35` — specifically keeping `@sjcad/leather` at `40%` because live `41.08%` has only `+11` muts above `41%` vs its `72`-mut CI timeout swing!).

3. **Synchronize `packages/kernel/tests/w11-group-q-tools.test.ts` & Verify Local Stryker Parity:**
   - Update `w11-group-q-tools.test.ts`:
     - `lockedFloors.interchange: 46 -> 48` (keeping `kernel: 60`, `leather: 40`, `horology: 33`, `assembly: 61`, `cam: 35`).
     - `expectedShards`: insert `'interchange-2d-drawing-multisheet'` after `'interchange-2d-drawing-gdt'` (`93 -> 94` shards); keep `totalPureModules = 89`, `totalMutatedFiles = 106`, and `splitFileCount = 18` unchanged!
     - Update the `buildComplete93ShardInputs` helper & assertions to `94` shards covering all `106` files.
     - Update the CLI negative-control assertion (`L1384-1437`) so `@sjcad/interchange = 47%` (`< 48%`) fails with exit code `1` and stderr containing `thresholds.break 48.00%` (alongside `@sjcad/cam = 34% < 35%`).
   - Verify mutant-count parity (`delta === 0`) across `technical-drawing-gdt.ts` + `technical-drawing-multisheet.ts` via local Stryker runs on BOTH split shards confirming `0` `RuntimeError`s and `sum(splitMutants) === combinedMutants`.

## Non-Goals
- Do not edit any runtime source file (`packages/*/src/**`), any other package's `stryker.config.json`, `vitest.stryker*.config.ts`, `scripts/run-lint.mjs`, `metric-registry.ts`, `bench-registry.test.ts`, `wasm/**`, or `packages/app/**`.
- Do not add `interchange-3d-step-pmi` yet (Phase 20B Track C wires `94 -> 95` shards after Track B merges).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
export PATH="/home/dac/.local/bin:$PATH"
npx vitest run packages/kernel/tests/w11-group-q-tools.test.ts
# Run local Stryker on both split shards confirming delta === 0 and 0 RuntimeErrors
npm run verify
node scripts/check-bundle-size.mjs
git diff --name-only origin/main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-20-track-a.md` recording local Stryker mutant counts/kill rates/runtimes on both split shards, `delta === 0` proof, and exact `+0 B` `P-18` parity vs Stage 0B. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H16` `H16-T1` + `H16-T4` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `w11-group-q-tools.test.ts` and full `npm run verify` pass with `94` canonical shards (`interchange-2d-drawing-gdt` + `interchange-2d-drawing-multisheet`), `106` total mutated files (`89` Phase 2A), `18` split files unchanged, `lockedFloors = {60, 48, 40, 33, 61, 35}`, local Stryker `delta === 0` and `0` `RuntimeError`s on both split shards, and **`+0 B` `P-18`** vs Stage 0B (`<= 480,000 B`); certified by **both `@jay` and `@hamilton` (`H16-T1`, `H16-T4`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only origin/main..HEAD` touches strictly Track A's 5 allowlisted paths (`A ∩ B = ∅`), `packages/{kernel,leather,horology,assembly,cam}/stryker.config.json` have zero diffs (`@sjcad/leather` stays `40%`), and all immutable locks are untouched.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** `w11-group-q-tools.test.ts` CLI negative controls prove `@sjcad/interchange = 47%` exits `1` citing `thresholds.break 48.00%`, and Layer A / Layer B completeness guards reject missing `interchange-2d-drawing-multisheet` or duplicate shard IDs with exit code `1`.
