# Wave 15 Phase 15A — Track B (`W15-F02-CORPUS-REMEDIATION`, `feat/wave-15-track-b`) — Targeted `F-02` Pure-TS/Worker Remediation (`+0 B` `P-18`, `+0 B` WASM, `X-05` Honestly Frozen)

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; strict tolerances never weakened; `P-13 = 0` leak-free WASM handles)*
- `docs/decisions/027-wave-15-v1-4-architecture.md` *(§4 Targeted `F-02` Pure-TS/Worker Remediation, locked `F02_MAX_VOL_REL_ERROR = 1e-5`, landmark `25`-design `BRepGProp` Fusion-STEP tolerance ceiling under `ADR 021` §7, honest `X-05` freeze)*
- `docs/research/R18-wave-15-v1-4-scope.md` *(§3.3 exact `69`-failure triage table: `7` multi-profile/join boolean drop-outs, `4` negative-direction/`TwoSides` taper sign, `1` `EllipticalArc3D` sweep orientation, `5` multi-body/`bodyCount` mismatches, `25` symmetric-diff-zero `BRepGProp` ceiling, `22` upstream ceiling)*
- `docs/analysis/A11-wave-15-p18-reclamation-and-v1-4-metrology.md` *(§1.6 `+0 B` `P-18` budget; §2.3 `<= 2.5 GB` RSS / `P-13 = 0`; §4 Brief `H11-T1`, `H11-T3`)*
- `docs/prompts/waves/wave-15/WAVE-15-MANIFEST.md` *(Phase 15A Disjoint File Ownership Matrix: `A ∩ B = B ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisite:** Mandatory Stage 0 (`chore/wave-15-seam-prep`) MUST be merged green onto `main` (`P-18 <= 480,000 B`) before branching `feat/wave-15-track-b`. Runs in parallel with Tracks A and C (100% independent CI).
- **Branch & Worktree:** `feat/wave-15-track-b` (branched off post-Stage-0 `main`, `workspace: "share"`).
- **Context Budget:** Target `45–58%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-track-b.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/kernel/src/bench/fusion-gallery-translator.ts` *(MUST stay unexported from `packages/kernel/src/index.ts` -> `+0 B` `P-18`!)*
  - `packages/kernel/scripts/replay-corpora-worker.mjs` *(zero tolerance weakening, zero network calls)*
  - `packages/kernel/scripts/replay-corpora.mjs`
  - `packages/kernel/tests/bench-fusion-remediation.test.ts`
  - `packages/kernel/tests/bench-fusion-translator.test.ts`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-track-b.md`
- **Strictly Forbidden:** `packages/kernel/src/{index.ts,port/**,adapter/**,document/**,sketch/**}` *(note: `X-05` is frozen at `97.40%` — NEVER touch `occt-wasm-kernel.ts` or `brep-kernel.ts`!)*, `packages/kernel/{stryker.config.json,vitest.stryker.config.ts}`, `packages/kernel/tests/{w11-group-q-tools,mutation-hardening-w11,sketch3d}.test.ts`, `packages/{interchange,leather,horology,assembly,cam,app}/**`, `docs/manual/**`, `docs/handson/**`, `scripts/**`, `.github/**`, `wasm/**`, `.corpus-cache/**` (read-only desktop replay ONLY — NEVER `git add`), Coordinator-Only files.

---

## Goal
Based on the architecture, `ADR 027` §4, `R18` §3.3, `A11` §2.3/§4, and disjoint allowlist above, remediate the actionable pure-TS / worker `F-02` failure buckets (`bigMiss` multi-profile `booleanFuse` drop-outs, negative-direction / `TwoSides` `draftPrismShape` taper sign, `EllipticalArc3D` sweep orientation, and multi-body `bodyCount` matching) while keeping `F02_MAX_VOL_REL_ERROR = 1e-5` 100% immutable, `X-05` honestly frozen (`occt-wasm-kernel.ts` untouched), **`+0 B` strict `P-18` App JS delta**, **`+0 B` WASM**, **`P-13 = 0`**, **`0` `.corpus-cache/` CAD files in Git**, and passing **`H11-T1` & `H11-T3`**.

## Technical Specification

1. **Mandatory Step 0 Read-Only Desktop Diagnostic Spike (5-Minute Cap):**
   - If `.corpus-cache/` is present on the desktop host (NEVER download or commit anything), inspect the `17` `bigMiss` (`>= 1e-4`) + `5` `bodyCount` designs listed in `R18` §3.3 (`32871`, `141096`, `43562`, `118127`, `34568`, `23144`, `38953`, `57032`, `43010`, `136987`, `82614`, `49016`, `132148`, `132271`, `115637`, `134473`, `93023`) to confirm exact root causes before writing fixes. Record exact before/after failure-bucket counts in your session report (explicitly documenting the `25` symmetric-diff-zero Fusion-STEP `BRepGProp` tolerance-ceiling designs under `ADR 021` §7 without weakening `1e-5`).

2. **Sequential Multi-Profile / Join `booleanFuse` Recovery (`packages/kernel/scripts/replay-corpora-worker.mjs`):**
   - When a batch `booleanFuse(toolSolids[0], toolSolids.slice(1), BOOLEAN_FUZZY_TOL_MM)` or `Join` op drops volume (`volAfter < 0.99 * max(volBefore)`) or yields `solidCount === 0`, fall back to **sequential pairwise `booleanFuse`** retrying `fuzzy = 0 -> 1e-4 -> 1e-3`, followed by opt-in `healImportedShape` (`toleranceMm <= 1e-3`) only when invalid, releasing **100% of temporary handles inside `try/finally` (`P-13 = 0`)**.
   - Never drop valid bodies silently and never relax `F02_MAX_VOL_REL_ERROR = 1e-5` (`L54`, `L867`).

3. **Negative-Direction / `TwoSides` `draftPrismShape` Taper-Sign Fix (`packages/kernel/scripts/replay-corpora-worker.mjs`):**
   - Audit `L284-285` (`kernel.draftPrismShape(faceId, vec, -taperRad)`) against Step 0 findings when `vec` is anti-parallel to the face's `TopoDS_Face` orientation normal (`signedDistMm < 0`, e.g., `TwoSides` second side `z2 = -dist2` and negative `oneSide` `d1 < 0`).
   - Apply the exact verified sign convention without regressing any of the `1,656` passing `v1.3.0` designs.

4. **`EllipticalArc3D` Sweep Orientation & Multi-Body `bodyCount` Matching (`fusion-gallery-translator.ts` & `replay-corpora-worker.mjs`):**
   - Keep `unitScaleToMm = 10` exact and keep `fusion-gallery-translator.ts` **unexported** from `packages/kernel/src/index.ts` (`+0 B` `P-18`).
   - Fix `EllipticalArc3D` (`fusion-gallery-translator.ts:2371`) `start_angle`/`end_angle` vs `major_axis`/`reference_vector` right-handedness where complementary `2π - sweep` arcs occur (`49016_cd1b47bf_0005`).
   - Fix tangent-touching multi-body `newBody` UUID splitting / compound solid counting and nested `is_outer` profile deduplication (`132148_a107f53e_0000` et al.) as verified by Step 0, keeping `X-03 <= 1e-6`, `F02_MAX_VOL_REL_ERROR = 1e-5`, and `X-05` replay logic strictly non-regressing (`<= 2.5 GB` peak RSS, `P-13 = 0`).

5. **Deterministic Offline Unit & Regression Tests (Zero Network Calls in CI):**
   - Expand `packages/kernel/tests/bench-fusion-remediation.test.ts` (and `bench-fusion-translator.test.ts` if needed) with deterministic offline synthetic fixtures proving:
     1. Sequential multi-profile `booleanFuse` recovery on coplanar/tangent multi-solid extrusions (`volRel <= 1e-8`, `P-13 = 0`);
     2. Positive-direction, negative-direction, and `TwoSides` tapered frustums matching exact analytical frustum volume $V = \frac{h}{3}(A_1 + A_2 + \sqrt{A_1 A_2})$ within `<= 1e-8` rel (`P-13 = 0`);
     3. `EllipticalArc3D` minor/major handedness producing exact expected arc sweep (and negative-control test verifying complementary arc is NOT emitted);
     4. Explicit barrel guard verifying `fusion-gallery-translator.ts` remains unexported from `packages/kernel/src/index.ts`.

## Non-Goals
- Do not touch `packages/kernel/src/adapter/occt-wasm-kernel.ts` or `packages/kernel/src/port/brep-kernel.ts` (`X-05` is honestly frozen at `97.40%` under `ADR 021` §7!).
- Do not touch `packages/kernel/src/index.ts`, `stryker.config.json`, `vitest.stryker.config.ts`, `w11-group-q-tools.test.ts`, `wasm/**`, or any file outside Track B's allowlist.
- Do not commit any `.corpus-cache/` CAD files or weaken `F02_MAX_VOL_REL_ERROR = 1e-5` / `X-03 <= 1e-6`.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git ls-files .corpus-cache/
git diff --name-only main..HEAD
```
*(Plus read-only desktop corpus replay of `X-03`, `F-02`, and `X-05` if `.corpus-cache/` is present on host, logging exact counts, lifts, zero regressions vs `1,656` / `974`, crashes, peak RSS, and `P-13 = 0` in your session report.)*
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-15-track-b.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H11` `H11-T1`, `H11-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** All offline Vitest suites (`bench-fusion-remediation.test.ts`, `bench-fusion-translator.test.ts`, `K-01..K-11`, `P-13`), `npm run verify`, and `npm run test:coverage` pass; `node scripts/check-bundle-size.mjs` reports strictly **`+0 B` vs Stage 0 (`<= 480,000 B`)**, `3` `.js` assets, `4,620,162 B` WASM (`+0 B`), `dist/sw.js <= 2,750 B`; desktop replay (when cached) proves `X-03 = 5/5 PASS <= 1e-6`, non-regressing `F-02 > 1,656/1,725` (`>= 96.00%`, `0` regressions, `0` crashes, `<= 2.5 GB` RSS), and unchanged `X-05 >= 974/1,000` (`<= 4` crashes, `0` leaks); certified by **both `@jay` and `@hamilton` (`H11-T1`, `H11-T3`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's allowlist (`A ∩ B = B ∩ C = ∅`), `occt-wasm-kernel.ts` and `packages/kernel/src/index.ts` have zero diffs, `git ls-files .corpus-cache/` returns `0` files, `F02_MAX_VOL_REL_ERROR = 1e-5` is unchanged, and `boundaries.test.ts` passes `5/5`.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Offline tests prove (a) negative-direction & `TwoSides` tapered frustums match analytical frustum volume to `<= 1e-8` rel (catching any inverted taper sign immediately), (b) malformed/degenerate `EllipticalArc3D` or empty profile inputs fail cleanly with `P-13 = 0` live WASM handles, and (c) the `25` symmetric-diff-zero Fusion-STEP `BRepGProp` tolerance-ceiling designs are documented honestly without weakening `1e-5`.
