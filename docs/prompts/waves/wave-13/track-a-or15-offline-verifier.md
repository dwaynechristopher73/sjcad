# Wave 13 Phase 13A — Track A (`W13-OR15-OFFLINE-VERIFIER`, `feat/wave-13-track-a`) — Headless `OR-15` Offline Virtual Machine Verifier, Independent Re-Parsers, SHA-256 Certificates & Coupons

## Context
Read these files in order before editing code:
- `docs/architecture/NORTH-STAR.md` *(100% immutable charter; canonical mm precision profiles `horology`/`machining`/`leather`)*
- `docs/decisions/025-wave-13-v1-2-architecture.md` *(§3 acyclic `@sjcad/interchange` + `@sjcad/cam` `OR-15` architecture & `"./verify"` subpath seam)*
- `docs/research/R16-wave-13-hover-help-vm-verifier-and-shrink-advisor.md` *(§3.1–3.6 exact TypeScript contracts, 15 presets, independent byte re-parsers, FIPS-180-4 SHA-256 cert, 1:1 overlay SVG, 1-click coupons, and `20/20` adversarial tamper matrix)*
- `docs/analysis/A9-wave-13-p18-headroom-and-v1-2-metrology.md` *(§1.4 `<= 475,800 B` cap; §2.3 `MAX_VERIFY_TRIANGLES = 2_000_000`; §3.1 `>= 55–60%` mutation-ready pure-TS tests; §4.1–4.4 shop safety thresholds; §5 Brief `H9-T1`, `H9-T2`, `H9-T3`)*
- `docs/prompts/waves/wave-13/WAVE-13-MANIFEST.md` *(Phase 13A Disjoint File Ownership Matrix: `A ∩ B = A ∩ C = ∅`)*

### File Ownership Boundaries
- **Prerequisite:** Stage 0 (`chore/wave-13-seam-prep`, `P-18 <= 475,000 B`) MUST be merged green onto `main` before branching. Runs in parallel with Tracks B and C.
- **Branch & Worktree:** `feat/wave-13-track-a` (branched off post-Stage-0 `main`, `workspace: "share"`).
- **Context Budget:** Target `52–62%` context; hard stop & clean WIP handoff at **`70%`** (`docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-a.md`) without compacting.
- **Writable Allowlist (EXACT — only edit/create these paths):**
  - `packages/interchange/package.json` *(`exports` field ONLY: add `"./verify": { "types": "./src/verify/index.ts", "import": "./src/verify/index.ts" }`; NEVER edit `"version"` or `"dependencies"`)*
  - `packages/interchange/src/verify/{offline-verifier-types,virtual-machine-catalog-data,virtual-machine-catalog,laser-2d-verifier,mesh-3dp-verifier,die-plotter-dro-dst-verifier,certificate,coupon-generator,index}.ts` *(new)*
  - `packages/interchange/tests/verify/{verify-2d-die-dro,verify-3dp-and-coupons,verify-certificate-and-catalog}.test.ts` *(new)*
  - `packages/cam/src/verify/{cnc-offline-verifier,index}.ts` *(new)*
  - `packages/cam/tests/verify/cnc-offline-verifier.test.ts` *(new — zero OCCT WASM imports!)*
  - `packages/app/public/knowledge/virtual-machines-v1.json` *(new — `+0 B` `P-18` JS)*
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-a.md`
- **Strictly Forbidden:** `packages/interchange/src/{index,2d/**,3d/**,batch/**}`, `packages/interchange/tests/{material-compensation*,smoke.test.ts}`, `packages/interchange/{stryker.config.json,vitest.stryker.config.ts}`, `packages/cam/src/index.ts`, `packages/cam/{stryker.config.json,vitest.stryker.config.ts}`, `packages/kernel/**`, `packages/app/src/**`, `packages/app/tests/**`, `packages/app/e2e/**`, `packages/app/public/knowledge/{hover-help,material-compensation,shop-catalogs,leather-knowledge}-v1.json`, `packages/app/knowledge-pack-vite-plugin.ts`, `packages/app/pwa-sw-plugin.ts`, `.github/**`, `scripts/**`, `docs/handson/**`, Coordinator-Only files.

---

## Goal
Based on the architecture, `R16` §3, `A9` §4–5, and disjoint allowlist above, deliver the complete 100% headless **`OR-15` Offline Virtual Machine Accuracy & Preflight Verifier** across `@sjcad/interchange/verify` and `@sjcad/cam/verify`, externalize its `15` virtual machine presets to `/knowledge/virtual-machines-v1.json` (`+0 B` JS), and prove all **`20/20` adversarial tamper-detection negative-control traps** with **`>= 92%` V8 line coverage** and mutation-ready pure-TS tests (`>= 55%` interchange / **`>= 60%` `@sjcad/cam`** kill-rate quality) while holding **`P-18 <= 475,800 B`**, **`+0 B` WASM**, **`dist/sw.js <= 2,750 B`**, **`P-13 = 0`**, and passing **`H9-T1`, `H9-T2`, `H9-T3`**.

## Technical Specification

1. **Acyclic Package Seam & Externalized Virtual Machine Catalog (`+0 B` JS):**
   - Add `"./verify": { "types": "./src/verify/index.ts", "import": "./src/verify/index.ts" }` to `packages/interchange/package.json` `exports` ONLY (never `"version"` or `"dependencies"`). `@sjcad/interchange` MUST NEVER import `@sjcad/cam` or `@sjcad/leather`.
   - Implement `offline-verifier-types.ts` (`R16` §3.2 exact contracts), `virtual-machine-catalog-data.ts` (pure declarative leaf containing all `15` shop machine presets from `R16` §3.4 — zero `node:fs`/`fetch`/DOM), `virtual-machine-catalog.ts` (`hydrateVirtualMachineCatalog`, `getVirtualMachinePreset`, `listVirtualMachinePresets`, `mergeCalibrationIntoPreset`), and `packages/app/public/knowledge/virtual-machines-v1.json` (1:1 parity verified by `verify-certificate-and-catalog.test.ts`).

2. **Independent Byte/Text Re-Parsers & All 4 Shop Classes (`@sjcad/interchange/src/verify/`):**
   - **NEVER trust pre-serialization vertex arrays or path structs** — every verifier parses raw emitted artifact text/bytes directly:
   - **`laser-2d-verifier.ts` (`VM-LASER-01..06`):** Independent `parseSvgGeometry` (`mm` width/height/viewBox, `<path>`, `<line>`, `<polyline>`, `<polygon>`, `<circle>`, `<rect>`) + DXF re-parse (`auditDxf` + `importDxfToSketch`). Enforce `<= 1e-3 mm` scale/kerf accuracy, `openGaps === 0` (`<= 1e-4 mm`), `duplicateCutSegments === 0`, thin-web ligament (`FAIL` `<= kerf`, `WARN` `< 2.5 * kerf`), inner-holes-before-outer order, **`DFM-L04` hard `FAIL` on any `laserCutSafe === false` ply** (PVC, Kydex, FKM, ePTFE, Neoprene, G10/FR4, Poron XRD, spring steel) + chrome-tan HEPA `WARN` via `evaluateLeatherCamSafety()`, and virtual bed fit (`0°`/`90°`) with `OR-10` tiling guidance.
   - **`mesh-3dp-verifier.ts` (`VM-3DP-01..05`):** Independent binary/ASCII `STL` parser (`80`-byte header + `uint32` count + exact `84 + 50 * triCount` check) and `3MF` OPC ZIP XML parser reusing `readStoredZip()` (`zip-writer.ts`, verifying `unit="millimeter"`), bounded by `MAX_VERIFY_TRIANGLES = 2_000_000` (`Float64Array`/`Uint32Array`). Enforce `auditMeshWatertightness()` (`0` open/non-manifold/winding/degenerate defects, positive volume), bounds delta `<= max(1e-4 mm, 2 * chordTolMm)` against nominal × `OR-16` scale (rejecting $S^2$ double scaling!), chord `<= xyResolutionMm / 4`, printer build envelope & owner `2.5×4`/`3×5`/`4×6 in` flask `>= 10 mm` radial clearance, and wall/overhang/Z-staircase DFM.
   - **`die-plotter-dro-dst-verifier.ts` (`VM-DIE-01`, `VM-PLT-01`, `VM-DRO-01`, `VM-DST-01`):**
     - `VM-DIE-01`: Re-parse die DXF (`kerf === 0`, `0` open contours, bend radius `< 1.5 mm` `WARN`, exact tonnage via `tonnageFactorTonsPerInchToLbfPerMm()` `<= 1e-9 tons` parity vs `20T`/`40T` Herman Schwabe presses).
     - `VM-PLT-01`: Re-parse HPGL via `parseHpgl()` + `simulateDragKnifeTip()` (`<= 0.03 mm` tip, `<= 0.015 mm` swivel).
     - `VM-DRO-01`: Audit `ManufacturingSetupSheet` & Markdown/HTML DRO text (`<= 1e-4 mm` hole parity, Bridgeport `762×305×406 mm`, **`0` stray G/M-code tokens** outside metric thread specs).
     - `VM-DST-01`: Re-parse `.dst` via `parseTajimaDst()` (`512`-byte ASCII header, `0x00 0x00 0xF3` EOF, steps `<= ±12.1 mm`, `<= 0.10 mm` per-stitch & cumulative drift).

3. **Deterministic FIPS-180-4 SHA-256 Certificate, 1:1 Overlay SVG & 1-Click Calibration Coupons:**
   - **`certificate.ts`:** Pure-TS `sha256Hex(Uint8Array | string)` (zero `node:crypto`), `K-08` zero-timestamp LF-only JSON/Markdown/HTML `OfflineVerificationCertificateV1`, and `buildPrintableReferenceOverlaySvg()` (`50.00 mm` & `100.00 mm` calibration scale bars exact `<= 1e-4 mm`).
   - **`coupon-generator.ts`:** Pure builders for `laser-kerf-test-1` (`50×50 mm` plug+window `0` kerf), `mold-cast-bar-test-2` (`50×12×3/6 mm` Ø6 mm `2°` draft), `printer-xyz-cube-3dp` (`20 mm` cube w/ Ø10 Z/X bores & `45°` overhang), and `cnc-pocket-boss-test-6` (`50×50×12 mm`).

4. **Class 2 CNC 3/4/5-Axis Virtual Machine Verifier (`packages/cam/src/verify/cnc-offline-verifier.ts`):**
   - Import shared types/cert helpers from `'@sjcad/interchange/verify'` and `auditStepSyntax`/`verifyCaxIfValidationConsistency` from `'@sjcad/interchange'`.
   - Implement `VM-CNC-01..06`: `backPlotAndVerifyPostOutput()` across all 7 dialects (`<= 1e-4 mm` `horology` / `<= 1e-3 mm` `machining`, axis `<= 0.01°`, `6/6` safety checks), `ZMapSimulator` / `TriDexelSimulator` (`gougeVolumeMm3 === 0`, `maxGougeDepthMm <= 1e-3 mm`), `HolderCollisionDetector` (`holderCollisions === 0`, `rapidCrashes === 0`), travel/rotary/RPM/feed limits, STEP syntax & CAx-IF GVP (`<= 1e-4` rel, centroid `<= 1e-3 mm`), and `VM-CNC-06` mandatory `virtual-offline` Stage B `+50 mm` air-cut safety banner when uncalibrated.
   - **Critical `@sjcad/cam` Floor Protection:** Author dense boundary & adversarial negative-control pure-TS tests in `packages/cam/tests/verify/cnc-offline-verifier.test.ts` (zero OCCT WASM imports) targeting **`>= 60%` mutation kill rate** and `>= 92%` V8 line coverage.

## Non-Goals
- Do not edit root barrels (`packages/{interchange,cam}/src/index.ts`), `stryker.config.json`, `vitest.stryker.config.ts`, `knowledge-pack-vite-plugin.ts`, `cad.worker.ts`, UI files, or any `OR-14`/`OR-16` files (Track D integrates barrels, Stryker configs, Worker, and UI).

## Verification Protocol & Dual Build-Gate Sign-Off
```bash
npm run verify
npm run test:coverage
node scripts/check-bundle-size.mjs
git diff --name-only main..HEAD
```
Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-13-track-a.md`. PR merges **only** with **BOTH** `@jay` (`CERTIFIED PASS`) **AND** `@hamilton` (Brief `H9` `H9-T1`, `H9-T2`, `H9-T3` `METROLOGY & CONVERSION CERTIFIED PASS`).

## Definition of Done (3 Binary Pass/Fail Checks)
1. **Contract & Accuracy (`PASS/FAIL`):** All 11 machine classes pass clean round-trip verification (`K-08` byte-identical SHA-256 certificates across consecutive runs), all `4` calibration coupons & 1:1 printable overlay SVG match nominal dimensions within profile tolerance, `npm run verify` & `npm run test:coverage` (`>= 92%` lines on new modules) pass, `check-bundle-size.mjs` holds **`<= 475,800 B`** (`3` `.js` assets, `+0 B` WASM, `dist/sw.js <= 2,750 B`), and **both `@jay` and `@hamilton` (`H9-T1`, `H9-T2`, `H9-T3`)** certify PASS.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `git diff --name-only main..HEAD` stays strictly inside Track A's allowlist (`A ∩ B = A ∩ C = ∅`), `boundaries.test.ts` passes `5/5` (`0` DOM/`node:fs`/`fetch`/Three/`occt-wasm` in new headless `src/`, `0` `@sjcad/cam`/`@sjcad/leather` imports in `@sjcad/interchange`), and `packages/cam/tests/verify/cnc-offline-verifier.test.ts` spawns zero OCCT WASM.
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** All **`20/20` adversarial tamper-detection negative-control tests** (`R16` §3.6 — `+0.5%` scale tamper, stripped kerf, `0.05 mm` open gap, duplicate cut line, thin web, `DFM-L04` Kydex/PVC on CO₂ laser, bed overflow, `0.05 mm` CNC tip/gouge/rapid/travel/rotary breaches, STEP GVP corruption, deleted binary STL triangle, wrong `OR-16` scale, flask/build overflow, thin wall, non-zero die kerf / `> 40T` press, HPGL `+4 plu` tamper, stray DRO `G01`/`M03`, `.dst` bit-flip/EOF truncation) deterministically return `FAIL`.
