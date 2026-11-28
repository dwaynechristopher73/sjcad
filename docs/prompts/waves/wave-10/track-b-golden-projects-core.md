# Wave 10 Phase 10A — Track B (`W10-GOLDEN-PROJECTS-CORE`, `feat/wave-10-track-b`) — Headless 13 Golden Projects Acceptance Core (`MG-4`, `HG-1`, `LG-5 <-> HG-1`, `LG-2..5`, `MG-1..3`, `HG-2..3`)

## Context
Read these files before writing tests:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; `horology`/`machining`/`leather` profiles; zero weakened tolerances)*
- `docs/architecture/OWNER-INPUTS.md` *(§2–§5 shop machines, alloys, leather specs, and all 13 Golden Projects)*
- `docs/decisions/020-wave-10-golden-projects-configurations-and-s06.md` *(§4 13 Golden Projects acceptance matrix & workspace DAG rules)*
- `docs/research/R13-wave-10-golden-projects-configurations-and-s06.md` *(§3.1–§3.3 & §3.5 exact specs for `MG-4`, `HG-1`, `LG-2..5`, `MG-1..3`, `HG-2..3`)*
- `docs/analysis/A6-wave-10-p18-headroom-memory-and-golden-metrology.md` *(§4 shop alignment table & §5.2 Brief `H6` metrology gates)*
- `docs/prompts/waves/wave-10/WAVE-10-MANIFEST.md` *(Phase 10A Disjoint Ownership `A ∩ B = ∅`, `+0 B` runtime delta)*

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-10-track-b` (branched off clean `c7b6cad` `main`, `workspace: "share"`).
- **Slice Class:** `headless/test-only` *(strictly `+0 B` in `packages/app/dist/` — `evaluateCastingFlaskFit` already exists at `packages/interchange/src/3d/setup-sheet.ts:557`!)*.
- **Context Budget:** Target `50–62%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-track-b.md`).
- **Owned Allowlist (only create these test & handoff files):**
  - `packages/interchange/tests/golden/mg4-cast-buckle.test.ts` *(new)*
  - `packages/interchange/tests/golden/mg1-mg3-acceptance.test.ts` *(new)*
  - `packages/horology/tests/golden/hg1-watch-case.test.ts` *(new)*
  - `packages/horology/tests/golden/mg2-hg2-hg3-acceptance.test.ts` *(new)*
  - `packages/leather/tests/golden/lg-full-acceptance.test.ts` *(new)*
  - `packages/app/tests/w10-hg1-lg5-pairing.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-track-b.md`
- **Forbidden Files (enforces `A ∩ B = ∅` & `+0 B` runtime):** ALL `packages/*/src/**`, `packages/kernel/**`, `packages/interchange/tests/batch/**`, `packages/leather/tests/golden/lg1-belt-batch-export.test.ts`, `packages/app/{e2e,handson,public}/**`, `packages/app/tests/w10-configurations.test.ts`, `scripts/**`, `package.json`, `package-lock.json`, `packages/*/package.json`, `docs/{architecture,decisions,benchmarks,roadmap,prompts,handson}/**`, `docs/handoffs/CURRENT-STATE.md`.

---

## Goal
Based on the architecture, shop metrology specs, and strict test-only boundaries above, close all remaining headless blank-document-to-shop-file acceptance gaps across `MG-4` (cast belt buckle), `HG-1` (multi-part watch case + `LG-5 <-> HG-1` lug-clearance pairing), `LG-2..5` (wallet, 3D-unrolled gusseted bag, Squish/SquishBack holster, dress & heavy watch straps), `MG-1..3` (sheet-metal calibrated K-factor, two-stage reducer STEP/BOM, Bridgeport DRO fixture plate), and `HG-2..3` (horology gear pair & 6497-class movement package) with **`+0 B`** runtime bundle change, **`P-13 = 0`** WASM handle leaks, and zero cross-package dependency violations.

## Technical Specification

1. **`MG-4` Cast Belt Buckle (`packages/interchange/tests/golden/mg4-cast-buckle.test.ts`, `@sjcad/{kernel,interchange}`):**
   - Build a parametric buckle from a blank `DocumentSession` (`machining` profile, driven by `parameters` + `parameterBindings` tested across both `31.75 mm` `1.25 in` and `38.1 mm` `1.5 in` `strapWidth` values): outer frame extrude (`62 × (strapWidth + 14) × 6 mm`), inner window cut, crossbar/prong notch, `draft` (`>= 2.5°` `+Z` pull, `CASTING_DRAFT_PRESETS_RAD.investmentBrassHardware` at `draft-builder.ts:18`), and `1.2 mm` edge `fillet`.
   - Assert `analyzeDraftAngle()` (`minDraftAngleDeg: 2.0`, `pullDirection: [0, 0, 1]`) reports `undercutFaceCount === 0` (`U-02`); assert `evaluateCastingFlaskFit()` (`setup-sheet.ts:557`) fits an owner perforated flask (`2.5×4` or `3×5 in`) with `radialClearanceMm >= 10.0`.
   - Export `AP242` STEP + binary `STL` (`exportStl`) + `3MF` (`exportThreeMf`, `unit="millimeter"`) with shrink scale for `C83600` (`1.0156`), `C65500` (`1.0156`), and custom `ShopCalibrationProfileV1` override (`1.0142`) at chord tolerance `<= 0.010 mm`. Assert `auditMeshWatertightness()` (`0` open/non-manifold edges, `X-10` PASS), scaled bbox parity `<= 1e-5 mm` vs `L_cad × S_total`, `K-08` byte determinism, and `P-13 = 0` leaks.

2. **`HG-1` Multi-Part Watch Case (`packages/horology/tests/golden/hg1-watch-case.test.ts`, `@sjcad/{kernel,interchange,assembly,horology}`):**
   - Build all 3 parts in `horology` profile (`1e-4 / 1e-6 mm`): (a) **CaseMiddle** (`revolve` `OD 39.00 mm`, movement bore `ID 36.65 mm`, height `8.20 mm` + 4 parametric lugs via `extrude`/`mirror` yielding exact `20.00 ± 1e-4 mm` and `22.00 ± 1e-4 mm` inner lug opening + `Ø0.85 mm` coaxial spring-bar bores + `0.40 mm` fillet + `Ø4.20 mm` crown bore + cast-pattern `draft >= 2.0°`), (b) **Bezel** (`revolve` `OD 39.00 mm`, `ID 33.40 mm`, `12`-count `circularPattern`), (c) **Caseback** (`revolve` `OD 38.20 mm`, `M35 × 0.5` modeled thread groove, `6`-count `circularPattern`).
   - Assert `K-01 <= 1e-5 mm` STEP round-trip survival & `checkShapePdq()` `0` violations, `U-02` draft PASS on cast pattern, `evaluateCastingFlaskFit()` fits `2.5×4`/`3×5 in` flask (`>= 10 mm` radial wall), `AP242` XCAF assembly STEP (`exportAssemblyToXcafStep`, 3 named bodies, `X-01`/`X-02`/`K-08`), `OR-03` shrink `STL`/`3MF` (`316L` `1.0215`, `C65500` `1.0156`, chord `<= 0.008 mm`, `X-10` `0` open edges, `<= 1e-5 mm` scale parity), and `P-13 = 0`.

3. **Cross-Vertical `HG-1 <-> LG-5` Pairing (`packages/app/tests/w10-hg1-lg5-pairing.test.ts`, headless Vitest importing `@sjcad/{kernel,leather}`):**
   - Build `HG-1` lug geometry (`20.00 mm` and `22.00 mm` openings) alongside `buildWatchStrapPatterns` (`LG-5`, `STANDARD_SPRING_BAR_DIAMETER_MM = 1.5`, strap `lugWidthMm = caseLugOpeningMm - 0.30`, i.e., `19.70 mm` dress & `21.70 mm` heavy). Assert `caseLugOpeningMm - strapLugEndWidthMm ∈ [0.20, 0.40] mm` (`0.30 mm`), spring-bar fold tunnel accommodates `Ø1.50 mm` bar with `[0.20, 0.40] mm` clearance, `0` interference, and `P-13 = 0`.

4. **Leather `LG-2..5` Blank-Doc-to-Shop-File (`packages/leather/tests/golden/lg-full-acceptance.test.ts`, `@sjcad/{kernel,interchange,leather}`):**
   - **`LG-2`:** All 3 `OR-12` wallet styles (`bifold` turned-edge, `slim` raw-edge, custom) asserting `1:1` inter-panel stitch-hole pairing (`L-05`), `L-01 <= 0.01 mm`, `L-02 <= 1e-3 mm`, closed SVG/DXF (`auditDxf PASS`), multi-die clicker DXF, HPGL, and nested hide SVG.
   - **`LG-3`:** Blank 3D developable dopp-kit body -> `unrollSurface` (`U-03` area rel `<= 1e-6`, edge `<= 0.05 mm`) -> `buildGussetPattern` (`L-05 <= 0.05 mm` perimeter & `1:1` stitch-hole pairing) -> hardware markers -> cut/stitch SVG/DXF/clicker/HPGL.
   - **`LG-4`:** Blank 3D double-curved holster surface -> `unrollSurface` (`Squish` `leather-vegtan` `U-04`/`U-05`, `0` inverted tris, symmetry `<= 1e-6`) -> 2D stitch/trim curves -> `squishBackCurve` (`U-06 <= 0.05 mm`) -> SVG/DXF/HPGL (`X-14 <= 0.05 mm`).
   - **`LG-5`:** Both `20/18` dress & `22/20` heavy straps verifying `SKIVE` + `STITCH` layers, `Ø2.0 mm` hole HPGL `DRAG_KNIFE_TIGHT_RADIUS` warning, and `[0.20, 0.40] mm` lug clearance contract.

5. **Unified `MG-1..3` & `HG-2..3` Acceptance Closures:**
   - **`packages/interchange/tests/golden/mg1-mg3-acceptance.test.ts`:** `MG-1` hopper flat-pattern DXF/SVG parity with both default & calibrated `kFactorOverride` (`U-07 <= 1e-6 mm`, `X-06` `0` DXF errors, `K-08`); `MG-3` blank `DocumentSession` (`Box` + `Hole` features within Bridgeport `762×305×406 mm` travel) -> `MachiningSetupPackage` -> `AP242` STEP + HLR SVG + Bridgeport DRO MD/JSON (`<= 1e-5 mm` hole parity, **`0` G-code tokens**), `P-13 = 0`.
   - **`packages/horology/tests/golden/mg2-hg2-hg3-acceptance.test.ts`:** `MG-2` vendor STEP bearing round-trip (`X-04`) + XCAF AP242 assembly + BOM JSON/CSV + `H7/g6` fits (`H-05`) + `0` clashes (`A-05`); `HG-2` continuity (`H-01`/`H-03`/`-0.010 mm` jewel press-fit/`H-06`); `HG-3` (`Ø36.60×4.50 mm`, `17` jewels) AP242 XCAF + BOM + `H-04 <= 1e-9` + `A-08` `4×36` sweep `0` overlap, `P-13 = 0`.

## Non-Goals
- Do not modify any runtime `src/` file, `packages/kernel/**`, `LG-1` 31-size batch export (owned by Track C in Phase 10B), or Playwright/Layer 2 files.

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-10-track-b.md`. PR merges ONLY with **BOTH** `@jay` (`CERTIFIED PASS`) AND `@hamilton` (Brief `H6` `A6` §5.2 `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** `npm run verify` passes (`0` errors/skipped, `boundaries.test.ts` `5/5`, `P-13 = 0` across every test), closing `MG-4`, `HG-1`, `HG-1 <-> LG-5` (`[0.20, 0.40] mm`), `LG-2..5`, `MG-1..3`, and `HG-2..3` against every Brief `H6` (`A6` §5.2) tolerance, certified by **both `@jay` and `@hamilton`**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track B's 7-path allowlist (`A ∩ B = ∅`, `0` edits to `src/` or `packages/kernel/**`), and `check-bundle-size.mjs` confirms **`+0 B`** delta (`483,325 B` unchanged).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Deliberately violating `MG-4` draft (`< 2°`) flags undercuts in `analyzeDraftAngle()`, an oversized pattern triggers `evaluateCastingFlaskFit()` `recommendedFlaskId === null` warning, and `MG-3` DRO Markdown/JSON asserts strictly `0` `G0`/`G1`/`M3` tokens.
