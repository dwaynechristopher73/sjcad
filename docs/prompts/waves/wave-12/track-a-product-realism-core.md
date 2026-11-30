# Wave 12 Phase 12A — Track A (`W12-PRODUCT-REALISM-CORE`, `feat/wave-12-track-a`) — Headless 3D Belts, Cast Buckles, PBR Tannery Swatches & Sculpted `HG-1`/`HG-3` Watch Geometry

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; precision profiles `leather` `5e-2 mm` & `horology` `1e-4 mm`)*
- `docs/decisions/022-wave-12-v1-1-architecture.md` *(§1 `R14b` rename; §3 `hide-library.ts` `physicsProfileId` FK & headless realism builders)*
- `docs/research/R15-wave-12-product-realism-knowledge-and-corpus-remediation.md` *(§2.1–2.3 exact `43eafd7` delta audit, `brep-3d-helpers.ts`, exact 17-to-13 `physicsProfileId` FK mapping)*
- `docs/analysis/A8-wave-12-p18-reclamation-and-v1-1-metrology.md` *(§2.3 `W12-R6a` helper sharing; §4 DLP casting & Horology CNC audit; §5 Brief `H8-T1`, `H8-T2`)*
- `docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md` *(Phase 12A Disjoint File Ownership `A ∩ B = A ∩ C = B ∩ C = ∅`)*
- Source snapshot to port cleanly via read-only `git show 43eafd7:<path>` *(never merge `43eafd7` directly — it contains colliding `R14`, `INBOX.md`, barrel, and app edits)*.

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-12-track-a` (branched off post-Stage-0 `main` concurrently with Track B and Track C, `workspace: "share"`).
- **Context Budget:** Target `45–55%` context; hard stop & clean WIP handoff at `70%` (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-a.md`).
- **Writable Allowlist (only edit/create these paths):**
  - `docs/research/R14b-product-realism-belts-buckles-straps-watches.md` *(new — ported & renamed from `43eafd7:docs/research/R14-product-realism-belts-buckles-straps-watches.md`)*
  - `packages/leather/src/hide-library.ts`
  - `packages/leather/src/patterns/brep-3d-helpers.ts` *(new — shared 3D B-Rep frame/extrude helpers factoring boilerplate from belt & buckle builders)*
  - `packages/leather/src/patterns/belt-3d-builder.ts` *(new)*
  - `packages/leather/src/patterns/buckle-3d-builder.ts` *(new)*
  - `packages/leather/tests/patterns/belt-and-buckle-3d.test.ts` *(new)*
  - `packages/leather/vitest.stryker.config.ts` *(add `'tests/patterns/belt-and-buckle-3d.test.ts'` to `exclude` so OCCT WASM never spawns inside Stryker worker pools)*
  - `packages/horology/src/horology-parts/watch-case-builder.ts` *(new)*
  - `packages/horology/src/kinematics/hg3-movement.ts`
  - `packages/horology/src/index.ts` *(export `./horology-parts/watch-case-builder.js`)*
  - `packages/horology/tests/watch-case-and-movement-3d.test.ts` *(new)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-a.md`
- **Read-Only Reference:** `packages/leather/src/patterns/belt-template.ts`, `packages/kernel/src/port/brep-kernel.ts`, `packages/interchange/src/3d/{stl-exporter,threemf-exporter,shrink-presets,mesh-watertight}.ts`.
- **Strictly Forbidden:** `packages/leather/src/index.ts`, `packages/leather/src/patterns/index.ts`, `packages/leather/src/{materials,dfm,stitching}/**`, `packages/leather/src/patterns/{belt-sizing-engine,multi-layer-physics}.ts`, `packages/leather/stryker.config.json`, `packages/app/**` *(including `packages/app/public/knowledge/**`)*, `packages/kernel/**`, `packages/interchange/**`, `.github/**`, `scripts/**`, `docs/architecture/NORTH-STAR.md`, Coordinator-Only files.

---

## Goal
Based on the architecture, `R15` §2, `A8` Brief `H8-T2`, and disjoint allowlist above, port and harden the 100% headless 3D Product Realism core from `43eafd7` (`hide-library.ts` PBR swatches linked to `LEATHER_PHYSICS_CATALOG` via `physicsProfileId`, sculpted 3D belts & 4 cast buckle styles, sculpted `Ø40 mm` `HG-1` watch case, and upgraded curved-bridge 17-jewel `HG-3` movement) with zero barrel collisions, **`P-18 <= 470,000 B`** (`+0 B` app/worker wiring, `+0 B` WASM), `P-13 = 0` WASM handle leaks, and full `H8-T2` metrology + `X-10` watertight verification.

## Technical Specification

1. **Research Rename (`R14b`):**
   - Port `43eafd7:docs/research/R14-product-realism-belts-buckles-straps-watches.md` to `docs/research/R14b-product-realism-belts-buckles-straps-watches.md` and update its header ID from `R14` to **`R14b`** so `main`'s locked `R14-wave-11-scorecard-closure-and-v1-ga.md` has zero prefix collision.

2. **`packages/leather/src/hide-library.ts` — 17 Swatches + 6 Hardware Finishes + `physicsProfileId` FK (`R15` §2.3):**
   - Preserve Stage 0's externalized `OWNER_HIDE_LIBRARY` / `OWNER_TANNERIES` loader cleanly.
   - Add `LeatherColorId`, `LeatherColorSwatch`, `LEATHER_COLOR_SWATCHES` (17 swatches packed as compact tuples so `cad.worker` stays `<= 470,000 B`), `BuckleHardwareFinishId`, `BUCKLE_HARDWARE_FINISHES` (6 metallic finishes), `getLeatherColorSwatch()`, and `getBuckleHardwareFinish()`.
   - Include required **`readonly physicsProfileId: string`** on every `LeatherColorSwatch` (single source of physics truth in Track B's `LEATHER_PHYSICS_CATALOG`; zero duplicated mechanical/DFM fields in `hide-library.ts`), using the exact 17-to-13 foreign-key mapping in `R15` §2.3:
     - `horween-english-tan-dublin`, `horween-natural-cxl`, `horween-brown-latigo`, `horween-black-latigo` -> `'horween-veg-retan-full-grain'`
     - `horween-color8-cordovan` -> `'shell-cordovan-fg'`
     - `wc-chestnut-bridle`, `wc-tan-bridle`, `wc-burgundy-bridle`, `wc-dark-brown-bridle` -> `'wickett-and-craig-veg-tan-bridle'`
     - `baker-australian-nut`, `baker-london-colour`, `baker-russet` -> `'oak-bark-bridle-fg'`
     - `hermes-gold`, `hermes-etoupe` -> `'box-calf-chrome-fg'`
     - `oxblood-hornback`, `navy-alligator`, `chocolate-lizard` -> `'buttero-veg-tan-fg'`

3. **3D Belt & Cast Buckle Builders (`brep-3d-helpers.ts`, `buckle-3d-builder.ts`, `belt-3d-builder.ts`):**
   - Extract shared frame constants (`XY_FRAME`, `XZ_FRAME`, `IDENTITY_MATRIX`) and pure B-Rep helpers (`polygonToCurveLoop`, `makeClosedFaceExtrude`, `placeSolidPart`) into `packages/leather/src/patterns/brep-3d-helpers.ts` (`W12-R6a`).
   - Port `buckle-3d-builder.ts` (`buildBuckle3D(kernel, spec)` for `'heel-bar' | 'center-bar' | 'roller' | 'watch-tang'`, supporting casting `draftDeg` and returning `parts` + `releaseAll()`) and `belt-3d-builder.ts` (`buildBuckledLoopBelt3D`, `buildBelt3DAssembly` for `'buckled-loop' | 'flat-pattern'`, deriving geometry directly from `buildBeltPattern()` and `buildBuckle3D()`).
   - Keep both modules 100% pure `BRepKernel` port calls (zero `occt-wasm`, DOM, or Three.js imports; strict `try/finally` handle release on all error paths).
   - Note: Do **not** export these in `packages/leather/src/patterns/index.ts` or `packages/leather/src/index.ts` (Track D owns shared barrels in Phase 12B); tests in `belt-and-buckle-3d.test.ts` import directly from `../../src/patterns/{belt-3d-builder,buckle-3d-builder}.js` and `../../src/hide-library.js`. Append `'tests/patterns/belt-and-buckle-3d.test.ts'` to `exclude` in `packages/leather/vitest.stryker.config.ts` so Stryker's glob `tests/**/*.test.ts` never spawns OCCT WASM inside worker pools.

4. **Sculpted Watch Case & Upgraded `HG-3` Movement (`watch-case-builder.ts`, `hg3-movement.ts`, `packages/horology/src/index.ts`):**
   - Port `watch-case-builder.ts` (`buildWatchCase3D(kernel, spec)`: `Ø40 mm` stepped case middle, `Ø36.65 mm` movement bore, 4 curved lugs with coaxial `Ø0.85 mm` spring-bar bores, chamfered bezel, fluted crown+tube, exhibition caseback with 6 wrench notches; and `buildWatchMovement3D(kernel, zOffsetMm)`).
   - Port `hg3-movement.ts` upgrades (`sculptedBridgeCCWLoop()` curved fillets + bowed perimeter, `buildBalanceWheelSolid()` 3-spoke balance wheel) while keeping all existing `HG-3` kinematic tests (`A-08`, `H-04`) 100% green.
   - Export `./horology-parts/watch-case-builder.js` from `packages/horology/src/index.ts`.

5. **Brief `H8-T2` Metrology & Watertight Test Coverage (`belt-and-buckle-3d.test.ts`, `watch-case-and-movement-3d.test.ts`):**
   - Verify `allValid === true` and strict `P-13 = 0` (`getActiveShapeCount() === 0 && getWasmShapeCount() === 0`) after `releaseAll()` across all `4` buckle styles, both belt modes, `watch-case`, and `hg3-movement`.
   - Assert flat-pattern belt length matches `L = F + S + T` within `<= 5e-2 mm` (`leather` profile) with clean pierced sizing holes/slots.
   - Assert `MG-4` buckle `innerWindowWidthMm = strapWidthMm + strapClearanceMm` (`<= 1e-3 mm`), casting `draftDeg >= 2.0°` validation, `OR-03` shrink scale ratio fidelity (`<= 1e-6`), and `X-10` watertight `STL`/`3MF` export (`0` open/non-manifold edges, `0` inverted normals, `3MF` `unit="millimeter"`, volume delta `<= 1e-3` rel).
   - Assert `HG-1` `Ø36.65 mm` case bore seats `HG-3` `Ø36.60 mm` mainplate with exact `0.025 mm` radial clearance, `0` solid interference, `horology` `1e-4 mm` precision, and `K-08` `STEP AP242` round-trip volume error `<= 1e-6` rel.
   - Include negative-control traps: zero-thickness strap MUST fail validation with `0` leaked WASM handles, and an oversized `Ø36.70 mm` movement MUST flag solid interference against the `Ø36.65 mm` case bore.

## Non-Goals
- Do not edit `packages/leather/src/index.ts`, `packages/leather/src/patterns/index.ts`, `packages/app/**`, `packages/kernel/**`, or `packages/interchange/**`.
- Do not wire Worker RPCs, Three.js viewport rendering, UI dropdowns, or Playwright E2E (Phase 12B Track D owns all app integration).
- Do not add `belt-3d-builder.ts`, `buckle-3d-builder.ts`, or `watch-case-builder.ts` to StrykerJS pure-TS `mutate` globs (`BRepKernel`-coupled per `ADR 021` §6).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-12-track-a.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H8` `H8-T1`, `H8-T2` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** All `4` buckle styles, both belt modes, `Ø40 mm` watch case (`0.025 mm` radial movement clearance), and `HG-3` movement pass `belt-and-buckle-3d.test.ts` and `watch-case-and-movement-3d.test.ts` with `allValid === true`, `X-10` watertight `STL`/`3MF`, `K-08` `STEP AP242` `<= 1e-6` rel volume, `P-13 = 0`, `npm run verify` & `npm run test:coverage` green, and `P-18 <= 470,000 B` (`3` `.js` assets, `+0 B` WASM); certified by **both `@jay` and `@hamilton` (`H8-T1`, `H8-T2`)**.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track A's allowlist (`A ∩ B = A ∩ C = ∅`), `packages/leather/src/{index,patterns/index}.ts` and `packages/app/**` have `0` diffs, `boundaries.test.ts` confirms `0` DOM/Three/`occt-wasm` imports in Track A modules, and every `LeatherColorSwatch` carries a valid `physicsProfileId` FK with zero duplicated physics properties.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Negative-control tests prove zero-thickness strap input throws cleanly with `0` leaked WASM handles and an oversized `Ø36.70 mm` movement triggers interference detection against the `Ø36.65 mm` watch case seat.
