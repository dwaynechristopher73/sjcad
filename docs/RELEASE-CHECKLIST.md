# SJ Cad `v1.0.0` GA Release Sign-Off Checklist

> **Canonical Release Contract:** Grounded in [ADR 021](./decisions/021-wave-11-scorecard-closure-and-v1-ga.md), [R14](./research/R14-wave-11-scorecard-closure-and-v1-ga.md) §4.1 & §5.4, and [A7](./analysis/A7-wave-11-p18-ci-budget-and-v1-ga-metrology.md) §6.2 (**Brief `H7` Final Metrology Veto Gate**).
>
> Every item below is a **hard binary pass/fail gate**. **NO `v1.0.0` GA tag** may be cut until **BOTH** `@jay-verifier` (`CERTIFIED PASS`) **AND** `@hamilton-analyst` (`Brief H7` `METROLOGY & CONVERSION CERTIFIED PASS`) sign off on the clean release commit on `main`.

---

## 1. Version Synchronization, Dependencies & Release Docs (`R14` §4.1)

- [x] Root `package.json` and all `7` workspace manifests (`packages/{kernel,interchange,leather,horology,assembly,cam,app}/package.json`) report exact `"version": "1.0.0"`.
- [x] `package-lock.json` is cleanly synchronized via `npm install --package-lock-only` with **`0`** unapproved runtime dependency additions or version upgrades.
- [x] `CHANGELOG.md` contains the complete `## [1.0.0]` release section and preserves the honest copyright/license notice.
- [x] `README.md` reflects `v1.0.0`, `npm run start`, `106/112` Scorecard (`78/80` Parity PASS + `25/25` Lead PASS + `A-04` + `2` Owner-Dispositioned `ADR 021` §7 external-corpus rows), and the exact `7` Declared Gaps (`S-06` removed).
- [x] `docs/USER-GUIDE.md` reflects `v1.0.0`, `npm run start`, and Configurations & Design Tables (`OR-05`) 31-size batch export.
- [x] **Owner License Choice Confirmed Before Tag (`R14` §5.4):** Repository owner explicitly confirmed (`2026-11-29`) keeping the current private / all-rights-reserved notice (`no LICENSE file yet`) for `v1.0.0` GA.
- [x] `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs`, and `docs/handson/goldens/**` remain untouched and unweakened.

---

## 2. Quality, Bundle, Coverage, Mutation & Visual Verification Gates (`Q-01`..`Q-05`, `P-18`)

- [x] **Full Uncontended Desktop `npm run verify` PASS (`552efaf` / `7e35bad`):**
  - `7/7` TypeScript strict `typecheck` PASS (`0` errors, zero `TS2308`).
  - **`Q-04` Live ESLint:** `npm run lint` (`scripts/run-lint.mjs`) PASS with **`0` errors, `0` warnings**, **`!existsSync('eslint.baseline.mjs')`**, and **`0`** forbidden `eslint-disable` comments targeting `no-fallthrough`, `no-floating-promises`, or `no-misused-promises` in `packages/*/src/**` (`405` files in `14.54 s`).
  - `7/7` Vitest unit, property (`Q-03` fresh-seed `17/17`), anti-gaming ingestion (`bench-w11-ingestion.test.ts`), and `boundaries.test.ts` (`5/5`) + 6-package Single-Side Worker Guard PASS (**`815/815`** across `150` files, `0` failures, `0` skipped).
  - Vite production build PASS.
  - **`P-18` Brotli `q=11` Bundle Gate (`node scripts/check-bundle-size.mjs`):** Combined App JS **`491,492 B <= 492,000 B`** (`8,508 B` reserve below immutable `500,000 B` limit across strictly **`3`** `.js` assets: `cad.worker 291,160 B`, `index 177,382 B`, `occt-wasm 22,950 B`), Kernel WASM **`4,620,162 B`** (`<= 5,000,000 B`, `0` WASM rebuild), and `dist/sw.js = 2,353 B < 5,000 B`.
  - Playwright E2E (`E-01`, `E-03`, `E-05`, `w10-golden-projects.spec.ts`) PASS (**`30/30`**, `0` failures, `0` skipped, `0` console/page/WebGL errors).
- [x] **`Q-02` V8 Coverage Floors (`npm run test:coverage`):** PASS with `0/0` illusion guards green across all `6` headless packages (**`88.73%` lines >= 87.0% / `78.37%` branches >= 76.0% / `95.46%` funcs >= 95.0%**; per-package floors met: `kernel 86.65%`, `interchange 90.74%`, `leather 89.54%`, `horology 89.39%`, `assembly 91.22%`, `cam 92.02%`) and `@sjcad/app` Tier-A (**`93.83%` lines >= 93.0% / `86.10%` branches >= 86.0% / `88.10%` funcs >= 88.0%**).
- [x] **`Q-01` StrykerJS 13-Shard Phase 1 + 2A Matrix:** PASS (`totalRuntimeErrors === 0`, `62,281` total mutants; Phase 1 `@sjcad/kernel` `19,733` mutants **`59.09% >= 58%`**, Phase 2A 5-package floors locked & passing: `interchange 36.38% >= 36%`, `leather 36.56% >= 36%`, `horology 33.33% >= 33%`, `assembly 59.50% >= 59%`, `cam 25.46% >= 25%`; committed `docs/benchmarks/mutation/2026-11-30-16b16a7-summary.json`; Stryker strictly excluded from PR `npm run verify`).
- [x] **`Q-05` Layer 2 Visual Verification (`npm run test:handson` on desktop):** **`64/64 PASS`** across all `14/14` scripts (`01`–`14`), immutable `PIXEL_THRESHOLD = 0.15` & `MAX_DIFF_PIXEL_RATIO = 0.005`, `0` `window.__*` hooks, `maxObservedDiffRatio = 0.4451% <= 0.5%`, `0` `NEW` / `FAIL` steps, `0` console/page/WebGL errors, and fresh `PROVED_FAIL` negative-control proof verified (`docs/handson/reports/latest-handson-summary.json` + `2026-11-29-wave-11-close-8b469f6.md`).

---

## 3. `E-02` 3-OS Cross-Platform Determinism (`25/25` Lead Score)

- [x] Live GitHub Actions `.github/workflows/cross-os-determinism.yml` run [`46330665712`](https://github.com/dwaynechristopher73/sjcad/actions/runs/46330665712) passes across **`ubuntu-latest` (`linux`)**, **`macos-latest` (`darwin`)**, and **`windows-latest` (`win32`)** at the exact commit **`7e35bad`**.
- [x] `verify-e02-summary.mjs` (`requireSameCommit: true`, `requireSvgDxf: true`) confirms **100% byte-identical** SHA-256 digests and positive byte lengths across **`STEP AP214`**, **`STEP AP242`**, **`SVG` (`1:1 mm`)**, and **`DXF` (`AC1015`)**, matching headless Node `@sjcad/kernel` + `@sjcad/interchange` (`chromiumRunsIdentical === true`, `matchesNodeKernel === true`, distinct `Linux` / `Darwin` / `Windows_NT` kernel labels).
- [x] Verified commit-stamped `docs/benchmarks/cross-os/e02-summary-7e35bad.json` is committed cleanly.

---

## 4. Out-of-Git External Corpora (`X-03`, `X-05`, `F-02`, Optional `MG-5`)

- [x] `git ls-files .corpus-cache/` confirms **`0`** external CAD assets committed to Git (`.corpus-cache/` gitignored).
- [x] Uncached PR CI and `npm run verify` make **`0`** network calls and exit `0` honestly.
- [x] Real 64-hex SHA-256 digests pinned in `packages/kernel/src/bench/corpus-manifest.ts` (`0` `PENDING_ONLINE_PIN` on replayed corpora) with valid `.license-ack.json` acknowledgments.
- [x] **`X-03` (`nist-mbe-pmi`):** **`5/5 PASS`** (`100%` valid B-Rep import on all pinned NIST AP242+AP203 models, `max volRel = 8.41903e-7 <= 1e-6`, `max areaRel = 4.40e-7`, `max centroid = 1.18e-3 mm`, `0` crashes, `P-13 = 0`).
- [x] **`X-05` (`abc-step-1000`):** Exact `1,000` pinned ABC STEP models replayed in `50`-model subprocess chunks: **`966/1,000 (96.6%)`** valid + tessellated, `8` upstream OCCT WASM crashes/timeouts, `peakRss = 1.523 GB <= 2.5 GB`, `P-13 = 0` — honestly reported as `FAIL` under Owner-Approved **[ADR 021 §7](./decisions/021-wave-11-scorecard-closure-and-v1-ga.md#7-owner-approved-external-corpus-empirical-disposition-for-v100-ga-f-02--x-05-adr-013-7-precedent)** with zero tolerance weakening.
- [x] **`F-02` (`fusion360-gallery`):** Exact `1,725` pinned test-split designs replayed via real `fusion-gallery-translator.ts` (`replayedShapeId !== refShapeId`, zero self-comparison): **`1,577/1,725 (91.42%)`** exact body-count parity & `volRel <= 1e-5` (`replayed = 1,671`, **`0` crashes**, `peakRss = 0.564 GB <= 2.5 GB`, `P-13 = 0`) — honestly reported as `FAIL` under Owner-Approved **ADR 021 §7** with zero tolerance weakening.
- [x] Zero-CAD-asset commit-fresh `docs/benchmarks/corpora/{nist-mbe-pmi,abc-step-1000,fusion360-gallery}-summary.json` files committed cleanly.

---

## 5. `106 / 112` Scorecard Closure & Regression Lock

- [x] Desktop `npm run bench` (`552efaf`) closes **`106 / 112` total measured = `105 / 105` non-gap measured (`78/80` Parity PASS + `25/25` Lead PASS `100%` + `2` Owner-Dispositioned `ADR 021` §7 external-corpus rows `F-02`/`X-05`) + `1` report-only `A-04`**, **`22/22` regression PASS vs Wave 10 baseline `36110ef`** (`0` regressions `> +25%`), leaving strictly **`6` unmeasured `DECLARED-GAP` rows** (`A-09`, `H-07`, `X-04`, `X-12`, `C-11`, `D-02`).
- [x] `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/2026-11-30-552efaf-desktop.json`, `docs/handoffs/CURRENT-STATE.md`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/INBOX.md`, and `docs/prompts/NEXT-CHAT.md` are updated strictly on `chore/wave-11-close`.

---

## 6. Mandatory `Brief H7` Metrology & 1:1 Physical Conversion Veto Gate (`A7` §6.2)

- [x] **Sub-Unit Dimensional Accuracy Across All 3 North Star Profiles:**
  - **`horology` (`1e-4 mm` / `0.1 µm` B-Rep, `1e-6 mm` solver):** `K-01 <= 1e-5 mm`, `K-07` `m = 0.05 mm`, `S-01`/`S-06 <= 1e-6 mm`, `A-02 <= 1e-6 mm / rad`, `A-08 <= 1e-9` ratio & `<= 1e-6 mm` calendar lift (`0/144` overlap), `H-01 <= 1e-5 mm`, `H-03` `0` overlap & `<= 1e-5 mm³` STEP delta, `H-04 <= 1e-9`, `H-05` `100%` ISO 286, `HG-1` `20.00`/`22.00 ± 1e-4 mm` lugs.
  - **`machining` (`1e-3 mm` / `1 µm` B-Rep, `1e-5 mm` solver):** `K-02 <= 1e-10/1e-9`, `K-03 <= 1e-7`, `K-04 <= 1e-4 mm`, `K-05 <= 1e-11 rad`, `K-06` valid to `10 m`, `K-10 <= 1e-6`, `U-07 <= 1e-6 mm` (default + calibrated K-factor), `D-01 <= 1e-4 mm`, `A-05 <= 1e-5 mm³`, `A-07 <= 1e-6 mm`, `C-02`/`C-07 <= 1e-4/1e-3 mm`.
  - **`leather` (`5e-2 mm` / `0.05 mm` B-Rep, `1e-4 mm` solver):** `L-01 <= 0.01 mm` pitch, `L-02 <= 1e-3 mm` seam offset, `L-04` `0` defect overlaps & `±1°` backbone grain, `L-05 <= 0.05 mm` gusset, `U-03 <= 0.05 mm` (`<= 1e-6` area rel), `U-04` `0` inverted tris, `U-06 <= 0.05 mm`, `X-14 <= 0.05 mm`, `LG-5 <-> HG-1` lug & spring-bar clearance strictly inside `[0.20, 0.40] mm`.
- [x] **1:1 Physical Shop File Conversion Fidelity (`OWNER-INPUTS.md` & `MEASUREMENT-KIT.md` Tests 1–6):**
  - **3D Printing & Investment Casting (`STL` / `3MF`):** `X-10` watertight `0` open/non-manifold edges, `unit="millimeter"`, `<= 0.010 mm` chord error, `OR-03` shrink `L_cad × S_total <= 1e-5 mm`, flask wall `>= 10.0 mm`, `U-02` `draft >= 2.0°` (`0` unflagged undercuts).
  - **CNC & Manual Mill (`AP242` STEP, DRO, G-Code):** `X-01` `0` syntax errors, `X-02 <= 1e-6`, `X-09 <= 1e-6 mm`, `X-13` `0` PDQ violations, `OR-04` Bridgeport DRO (`762×305×406 mm`, `<= 1e-5 mm`, **`0` G-code tokens**), `C-03` `100%` `G2/G3`, `C-04 <= 1°` (`0.2596°`), `C-05` `0` gouges, `C-06 <= +2°` (`1.5°`), `C-07` all 8 dialects `6/6 OK`, `C-08` `100%` 5-class collision catch (`0` false positives).
  - **Laser, Plotter & Steel-Rule Clicker Die (`SVG` / `DXF` / `HPGL`):** `X-07 <= 1e-4 mm` 1:1 `mm` viewBox + LightBurn palette, `X-08 ±1e-4 mm` kerf + collapse guard, `X-06` `0` DXF R12/AC1015 audit errors, `OR-02`/`OR-11` `0.00 mm` kerf clicker-die DXF + cutting-rule length report, `OR-10` `1016×610 mm` tiled belt split (`<= 1e-4 mm` registration), `X-14` `40 plu/mm` HPGL + `C-10 <= 0.05 mm`, `K-08` byte-identical 31-size batch `.zip`.

---

## 7. Mandatory Dual Sign-Off & Annotated Release Tagging (Coordinator Stage Close Only)

- [ ] **Layer 3 GitHub Actions CI Green on `chore/wave-11-close` PR #106 & `main`:** `verify`, `coverage`, and `cross-os-determinism` (`46330665712`) green.
- [x] **`@jay-verifier` Sign-Off:** **`CERTIFIED PASS`** recorded in `docs/handoffs/sessions/2026-11-30-wave-11-close.md`.
- [x] **`@hamilton-analyst` Sign-Off (`Brief H7`):** **`METROLOGY & CONVERSION CERTIFIED PASS`** recorded in `docs/handoffs/sessions/2026-11-30-wave-11-close.md`.
- [ ] **Create & Push Annotated Release Tag (Strictly After All Gates Above Pass):**
  ```bash
  git checkout main && git pull --ff-only origin main
  git tag -a v1.0.0 -m "SJ Cad v1.0.0 GA — 106/112 (100% Non-Gap Measured) Scorecard Closure"
  git push origin v1.0.0
  ```
