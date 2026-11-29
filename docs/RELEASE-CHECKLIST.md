# SJ Cad `v1.0.0` GA Release Sign-Off Checklist

> **Canonical Release Contract:** Grounded in [ADR 021](./decisions/021-wave-11-scorecard-closure-and-v1-ga.md), [R14](./research/R14-wave-11-scorecard-closure-and-v1-ga.md) §4.1 & §5.4, and [A7](./analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md) §6.2 (**Brief `H7` Final Metrology Veto Gate**).
>
> Every item below is a **hard binary pass/fail gate**. **NO `v1.0.0` GA tag** may be cut until **BOTH** `@jay-verifier` (`CERTIFIED PASS`) **AND** `@hamilton-analyst` (`Brief H7` `METROLOGY & CONVERSION CERTIFIED PASS`) sign off on the clean release commit on `main`.

---

## 1. Version Synchronization, Dependencies & Release Docs (`R14` §4.1)

- [ ] Root `package.json` and all `7` workspace manifests (`packages/{kernel,interchange,leather,horology,assembly,cam,app}/package.json`) report exact `"version": "1.0.0"`.
- [ ] `package-lock.json` is cleanly synchronized via `npm install --package-lock-only` with **`0`** unapproved runtime dependency additions or version upgrades.
- [ ] `CHANGELOG.md` contains the complete `## [1.0.0]` release section and preserves the honest copyright/license notice.
- [ ] `README.md` reflects `v1.0.0`, `npm run start`, `106/112` Scorecard target (`80/80` Parity, `25/25` Lead), and the exact `7` Declared Gaps (`S-06` removed).
- [ ] `docs/USER-GUIDE.md` reflects `v1.0.0`, `npm run start`, and Configurations & Design Tables (`OR-05`) 31-size batch export.
- [ ] **Owner License Choice Confirmed Before Tag (`R14` §5.4):** Repository owner has explicitly confirmed whether `v1.0.0` GA ships with the current all-rights-reserved notice (`README.md` / `CHANGELOG.md`) OR an owner-selected SPDX `LICENSE` file.
- [ ] `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, and `docs/handson/goldens/**` remain untouched and unweakened.

---

## 2. Quality, Bundle, Coverage, Mutation & Visual Verification Gates (`Q-01`..`Q-05`, `P-18`)

- [ ] **Full Uncontended Desktop `npm run verify` PASS:**
  - `7/7` TypeScript strict `typecheck` PASS (`0` errors, zero `TS2308`).
  - **`Q-04` Live ESLint:** `npm run lint` (`scripts/run-lint.mjs`) PASS with **`0` errors, `0` warnings**, **`!existsSync('eslint.baseline.mjs')`**, and **`0`** forbidden `eslint-disable` comments targeting `no-fallthrough`, `no-floating-promises`, or `no-misused-promises` in `packages/*/src/**`.
  - `7/7` Vitest unit, property (`Q-03` fresh-seed), anti-gaming ingestion, and `boundaries.test.ts` (`5/5`) + 6-package Single-Side Worker Guard PASS (`0` failures, `0` skipped).
  - Vite production build PASS.
  - **`P-18` Brotli `q=11` Bundle Gate (`node scripts/check-bundle-size.mjs`):** Combined App JS **`<= 492,000 B`** (`>= 8,000 B` reserve below immutable `500,000 B` limit across strictly **`3`** `.js` assets), Kernel WASM **`4,620,162 B`** (`<= 5,000,000 B`, `0` WASM rebuild), and `dist/sw.js < 5,000 B` (`2,353 B`).
  - Playwright E2E (`E-01`, `E-03`, `E-05`, `w10-golden-projects.spec.ts`) PASS (`0` failures, `0` skipped, `0` console/page/WebGL errors).
- [ ] **`Q-02` V8 Coverage Floors (`npm run test:coverage`):** PASS with `0/0` illusion guards green across all `6` headless packages (`>= 87.0%` lines / `>= 76.0%` branches / `>= 95.0%` funcs; per-package floors met) and `@sjcad/app` Tier-A (`>= 93.0%` lines / `>= 86.0%` branches / `>= 88.0%` funcs).
- [ ] **`Q-01` StrykerJS 9-Shard Phase 1 + 2A Matrix (`.github/workflows/mutation.yml`):** PASS (`totalRuntimeErrors === 0`, Phase 1 `@sjcad/kernel` `totalMutants >= 11,000` and score `>= 58%`, Phase 2A 5-package floors locked & passing, commit-stamped `docs/benchmarks/mutation/*-summary.json` committed, Stryker strictly excluded from PR `npm run verify`).
- [ ] **`Q-05` Layer 2 Visual Verification (`npm run test:handson` on desktop):** **`64/64 PASS`** across all `14/14` scripts (`01`–`14`), immutable `PIXEL_THRESHOLD = 0.15` & `MAX_DIFF_PIXEL_RATIO = 0.005`, `0` `window.__*` hooks, `0` `NEW` / `FAIL` steps, `0` console/page/WebGL errors, and fresh `PROVED_FAIL` negative-control proof verified.

---

## 3. `E-02` 3-OS Cross-Platform Determinism (`25/25` Lead Score)

- [ ] Live GitHub Actions `.github/workflows/cross-os-determinism.yml` passes across **`ubuntu-latest` (`linux`)**, **`macos-latest` (`darwin`)**, and **`windows-latest` (`win32`)** at the **exact same release commit**.
- [ ] `verify-e02-summary.mjs` (`requireSameCommit: true`, `requireSvgDxf: true`) confirms **100% byte-identical** SHA-256 digests and positive byte lengths across **`STEP AP214`**, **`STEP AP242`**, **`SVG` (`1:1 mm`)**, and **`DXF` (`AC1015`)**, matching headless Node `@sjcad/kernel` + `@sjcad/interchange` (`chromiumRunsIdentical === true`, `matchesNodeKernel === true`, distinct `Linux` / `Darwin` / `Windows_NT` kernel labels).
- [ ] Verified commit-stamped `docs/benchmarks/cross-os/e02-summary-<shortSha>.json` is committed cleanly.

---

## 4. Out-of-Git External Corpora (`X-03`, `X-05`, `F-02`, Optional `MG-5`)

- [ ] `git ls-files` confirms **`0`** external CAD assets committed to Git (`.corpus-cache/` gitignored).
- [ ] Uncached PR CI and `npm run verify` make **`0`** network calls and exit `0` honestly.
- [ ] Real 64-hex SHA-256 digests pinned in `packages/kernel/src/bench/corpus-manifest.ts` (`0` `PENDING_ONLINE_PIN` on replayed corpora) with valid `.license-ack.json` acknowledgments.
- [ ] **`X-03` (`nist-mbe-pmi`):** `100%` valid B-Rep import on all pinned NIST AP242 files, volume rel error **`<= 1e-6`**, `0` crashes, `P-13 = 0`.
- [ ] **`X-05` (`abc-step-1000`):** Exact `1,000` pinned ABC STEP models replayed in `50`-model subprocess chunks, `>= 99%` valid + tessellated, **`0` crashes**, `peakRss <= 2.5 GB`, `P-13 = 0`.
- [ ] **`F-02` (`fusion360-gallery`):** Exact `1,725` pinned test-split designs replayed via real `fusion-gallery-translator.ts` (`replayedShapeId !== refShapeId`, zero self-comparison), exact body-count parity & volume rel error **`<= 1e-5`**, `>= 99%` pass (or explicit owner-approved ADR disposition if unsupported Fusion ops exist), `0` crashes, `peakRss <= 2.5 GB`, `P-13 = 0`.
- [ ] Zero-CAD-asset commit-fresh `docs/benchmarks/corpora/<id>-summary.json` files committed cleanly.

---

## 5. `106 / 112` Scorecard Closure & Regression Lock

- [ ] Desktop `npm run bench -- --check-regression` closes **`106 / 112` total measured = `105 / 105` non-gap (`80/80` Parity + `25/25` Lead) + `1` report-only `A-04`**, **`0` FAIL**, **`0` regressions `> +25%`**, leaving strictly **`6` unmeasured `DECLARED-GAP` rows** (`A-09`, `H-07`, `X-04`, `X-12`, `C-11`, `D-02`).
- [ ] `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/*`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/INBOX.md`, and `docs/prompts/NEXT-CHAT.md` are updated strictly on `chore/wave-11-close`.

---

## 6. Mandatory `Brief H7` Metrology & 1:1 Physical Conversion Veto Gate (`A7` §6.2)

- [ ] **Sub-Unit Dimensional Accuracy Across All 3 North Star Profiles:**
  - **`horology` (`1e-4 mm` / `0.1 µm` B-Rep, `1e-6 mm` solver):** `K-01 <= 1e-5 mm`, `K-07` `m = 0.05 mm`, `S-01`/`S-06 <= 1e-6 mm`, `A-02 <= 1e-6 mm / rad`, `A-08 <= 1e-9` ratio & `<= 1e-6 mm` calendar lift (`0/144` overlap), `H-01 <= 1e-5 mm`, `H-03` `0` overlap & `<= 1e-5 mm³` STEP delta, `H-04 <= 1e-9`, `H-05` `100%` ISO 286, `HG-1` `20.00`/`22.00 ± 1e-4 mm` lugs.
  - **`machining` (`1e-3 mm` / `1 µm` B-Rep, `1e-5 mm` solver):** `K-02 <= 1e-10/1e-9`, `K-03 <= 1e-7`, `K-04 <= 1e-4 mm`, `K-05 <= 1e-11 rad`, `K-06` valid to `10 m`, `K-10 <= 1e-6`, `U-07 <= 1e-6 mm` (default + calibrated K-factor), `D-01 <= 1e-4 mm`, `A-05 <= 1e-5 mm³`, `A-07 <= 1e-6 mm`, `C-02`/`C-07 <= 1e-4/1e-3 mm`.
  - **`leather` (`5e-2 mm` / `0.05 mm` B-Rep, `1e-4 mm` solver):** `L-01 <= 0.01 mm` pitch, `L-02 <= 1e-3 mm` seam offset, `L-04` `0` defect overlaps & `±1°` backbone grain, `L-05 <= 0.05 mm` gusset, `U-03 <= 0.05 mm` (`<= 1e-6` area rel), `U-04` `0` inverted tris, `U-06 <= 0.05 mm`, `X-14 <= 0.05 mm`, `LG-5 <-> HG-1` lug & spring-bar clearance strictly inside `[0.20, 0.40] mm`.
- [ ] **1:1 Physical Shop File Conversion Fidelity (`OWNER-INPUTS.md` & `MEASUREMENT-KIT.md` Tests 1–6):**
  - **3D Printing & Investment Casting (`STL` / `3MF`):** `X-10` watertight `0` open/non-manifold edges, `unit="millimeter"`, `<= 0.010 mm` chord error, `OR-03` shrink `L_cad × S_total <= 1e-5 mm`, flask wall `>= 10.0 mm`, `U-02` `draft >= 2.0°` (`0` unflagged undercuts).
  - **CNC & Manual Mill (`AP242` STEP, DRO, G-Code):** `X-01` `0` syntax errors, `X-02 <= 1e-6`, `X-09 <= 1e-6 mm`, `X-13` `0` PDQ violations, `OR-04` Bridgeport DRO (`762×305×406 mm`, `<= 1e-5 mm`, **`0` G-code tokens**), `C-03` `100%` `G2/G3`, `C-04 <= 1°`, `C-05` `0` gouges, `C-06 <= +2°`, `C-07` all 8 dialects `6/6 OK`, `C-08` `100%` 5-class collision catch (`0` false positives).
  - **Laser, Plotter & Steel-Rule Clicker Die (`SVG` / `DXF` / `HPGL`):** `X-07 <= 1e-4 mm` 1:1 `mm` viewBox + LightBurn palette, `X-08 ±1e-4 mm` kerf + collapse guard, `X-06` `0` DXF R12/AC1015 audit errors, `OR-02`/`OR-11` `0.00 mm` kerf clicker-die DXF + cutting-rule length report, `OR-10` `1016×610 mm` tiled belt split (`<= 1e-4 mm` registration), `X-14` `40 plu/mm` HPGL + `C-10 <= 0.05 mm`, `K-08` byte-identical 31-size batch `.zip`.

---

## 7. Mandatory Dual Sign-Off & Annotated Release Tagging (Coordinator Stage Close Only)

- [ ] **Layer 3 GitHub Actions CI Green on `main`:** `verify`, `coverage`, `cross-os-determinism`, and `mutation` workflows green.
- [ ] **`@jay-verifier` Sign-Off:** `CERTIFIED PASS` recorded in Stage Close handoff.
- [ ] **`@hamilton-analyst` Sign-Off (`Brief H7`):** `METROLOGY & CONVERSION CERTIFIED PASS` recorded in Stage Close handoff.
- [ ] **Create & Push Annotated Release Tag (Strictly After All Gates Above Pass):**
  ```bash
  git checkout main && git pull --ff-only origin main
  git tag -a v1.0.0 -m "SJ Cad v1.0.0 GA — 106/112 (100% Non-Gap) Scorecard Closure"
  git push origin v1.0.0
  ```
