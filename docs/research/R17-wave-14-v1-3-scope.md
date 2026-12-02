# R17 — Wave 14 (`v1.3.0`) Research Specification: Manual Synchronization (`OR-18`), CI Tooling Hardening (`Q-04`/`Q-01`), Next-Tier Corpus Remediation (`F-02`/`X-05`), and Parametric Assembly Exploded Views (`G-11` #2)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-02`
- **Target Release:** **Wave 14 (`v1.3.0`)** — branched off verified `v1.2.0` (`origin/main` `d2cb024`, integrated code commit `016d724` / `8f231f9`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md), [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md), [`ADR 012`](../decisions/012-multi-team-wave-architecture.md), [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 020`](../decisions/020-wave-10-golden-projects-configurations-and-s06.md), [`ADR 021`](../decisions/021-wave-11-scorecard-closure-and-v1-ga.md), [`ADR 022`](../decisions/022-wave-12-v1-1-architecture.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md), [`ADR 025`](../decisions/025-wave-13-v1-2-architecture.md), [`R15`](./R15-wave-12-product-realism-knowledge-and-corpus-remediation.md), [`R16`](./R16-wave-13-hover-help-vm-verifier-and-shrink-advisor.md)
- **Immutable Locks Preserved:** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS Brotli `q=11` / `5,000,000 B` WASM), `packages/app/handson/harness.ts` (`0.15` / `0.005`), `packages/app/pwa-sw-plugin.ts`, and `wasm/**` (`occt-wasm@5.18.6-sjcad.1`, `4,620,162 B` `+0 B`) remain **100% immutable**. Zero corpus CAD files in Git; zero PR CI network calls.

---

## 1. Executive Recommendation

**Recommendation:** Execute **Wave 14 (`v1.3.0`)** as a lean, high-signal quality, accuracy-audit, corpus-lift, and `G-11` #2 assembly-visualization release that fits **strictly inside `v1.2.0`'s existing `7,271 B` `P-18` JS reserve** (`492,729 B` baseline -> projected `<= 495,500 B` hard cap, target `<= 494,500 B`, `>= 4,500 B` reserve below `500,000 B`; optional lightweight `copyTable` refresh safety valve requiring zero heavy Stage 0 architecture churn) across **4 concrete pillars**:

1. **Pillar 1 — Platform & Science Manual (`OR-18`, `ADR 024`) Full `v1.0.0 -> v1.3.0` Synchronization (`+0 B` `P-18` JS):**
   - Advance `docs/manual/formula-registry.json` from `platformVersion: "1.0.0"` (`41` formula families) to **`"1.3.0"` (`55` formula families = `+14` new `EQ-*` records: `13` covering Waves 10–13 + `1` `EQ-ASSY-005` for Wave 14 Exploded Views)**, update all `9` Markdown manual chapters (`00`–`08`, including updating Worker RPC count `45 -> 51+` and appending `9` new shop root-cause rows to Chapter 8), and expand `packages/app/tests/manual-science-audit.test.ts` with live quantitative assertions verifying every new equation against live headless exports to `1e-12..1e-6 mm`.
2. **Pillar 2 — CI Tooling Hardening (`Q-04` ESLint `4 -> 5` Split & `Q-01` StrykerJS `19 -> 25/26` Rebalance, `+0 B` `P-18` JS):**
   - Split the sole verified `Q-04` ESLint straggler (`packages/app`, `127` files / `76,939` LOC / **6 sequential `typeAwareBlock` tsconfigs** hitting `15.91 s` at `v1.2.0`) into `app-src` (`54` files, `2` tsconfigs) and `app-suites` (`73` files, `4` tsconfigs), yielding **`5` provably complete, pairwise-disjoint lint groups** across all `489` linted files targeting **`~9–11 s` (`< 12 s`)** wall-clock with zero dropped or double-linted files.
   - Rebalance `.github/workflows/mutation.yml` + `scripts/run-mutation-summary.mjs` from **`19 -> 26` shards** (`94 -> 95` pure-TS modules including `packages/assembly/src/exploded-view.ts`), splitting every heavy shard (`interchange-2d`, `kernel-solver-topo`, `kernel-document-schema`, `cam-pure`, `leather-unroll`, `leather-patterns`, and `assembly-pure`) so every single shard holds **`<= ~5,400` mutants (`<= ~25–35 min` on 2-vCPU CI vs `90 min` cap)** with `0` dropped files, `0` duplicates, `0` runtime errors, and optional upward-only floor ratchets (`interchange 36 -> 40`, `leather 36 -> 39`, `cam 25 -> 27`).
3. **Pillar 3 — Next-Tier `F-02` / `X-05` External Corpus Remediation (`+0 B` WASM, `+0 B` `P-18` App JS, Zero Tolerance Weakening):**
   - **Targeted `F-02` Breakthrough (`fusion-gallery-translator.ts` + `replay-corpora-worker.mjs`, `packages/kernel` only):** Direct read-only inspection of the `1,725` cached `r1.0.1` JSON designs uncovered a high-yield translator bug at `fusion-gallery-translator.ts:1928-1935`: `34` loops across **`30` real designs** emit an outer `Arc3D`/`Line3D` loop plus an inner `Circle3D` hole joined by a **solitary one-way `Line3D` slit bridge**, and `16` additional designs (`112376_edba6451_0004`, etc.) pack chained multi-hole `Circle3D + Arc3D + Line3D` loops — all rejected because `allCleanedAreLines` tests the entire `cleanedOpen` set instead of only unconsumed slit lines and lacks iterative degree-1 `Line3D` slit peeling. Replacing greedy open-segment chaining with **graph degree-1/bridge `Line3D` peeling + exact cycle extraction**, plus `Arc3D` small-sweep/reversal and `draftPrismShape` concave/sign diagnostics, yields a realistic **`+25 to +45` design lift (`93.33% -> ~94.8%–95.9%`)** with `0` tolerance weakening and `P-13 = 0` (`Unverified — needs spike` for exact post-fix count on desktop).
   - **Targeted `X-05` Bounded-Healing & Adaptive Deflection Guard (`occt-wasm-kernel.ts` + `replay-corpora-worker.mjs`, `+0 B` WASM):** Direct inspection of the `1,000` cached ABC STEPs proved **`3` true `0`-face wireframes** (`00000092`, `00000431`, `00000901`; while `00000612` uses `1,315` `FACE_SURFACE` entities) and **`64` massive assemblies (`> 5 MB` or `> 2,000` faces, up to `204.34 MB` / `29,990` faces / `40,233` `B_SPLINE_SURFACE`s)**. Adding face-count-aware healing caps + optional `sew()`/`healFace()`/`healWire()` stages on compact invalid shapes (`faceCount <= 2,000`) and coarse relative deflection (`0.005–0.01`) on ultra-large assemblies (`faceCount > 5,000`) targets **`+3 to +8` models (`97.1% -> ~97.4%–97.9%`)** and **`6 -> <= 2` crashes** while honestly documenting the true upstream OCCT/WASM ceiling (`3` wireframes + `70–204 MB` `wasm32` assemblies cannot reach `99%` without gaming).
4. **Pillar 4 — High-Leverage `G-11` #2 Daily-Shop Feature: Parametric Assembly Exploded Views (`<= +2,600 B` Br11 `P-18`, Zero Mutation of Canonical `SE(3)` Poses):**
   - Audit of `packages/app/src/ui/calibration-panel.ts:244-245` confirmed **Shop Calibration JSON Export/Import already shipped in Wave 9** (`cal-export-btn`, `cal-import-btn`). Among remaining `G-11` items (`Exploded views`, `3D sketch`, `direct face edit`), **Parametric Assembly Exploded Views (`G-11` #2)** delivers immediate daily-shop inspection value across `MG-2` (gear reducer), `MG-5` (Voron multi-level), `HG-1` (watch case), `HG-3` (17-jewel movement), and laminated leather buckle/belt assemblies while staying pure-TS in `@sjcad/assembly` + lean GPU instanced matrix updates + merged `THREE.LineSegments` explode trace lines in `AssemblyViewportRenderer` (`<= +2,600 B` total Br11 across `cad.worker` + `index`, **zero** main-thread `@sjcad/*` imports, **zero** mutation of canonical `SE(3)` poses for STEP/interference/BOM/mass/`OR-15` verification, deterministic undo/redo + `E-04` `v1` persistence, 100% `OR-14` `hover-help-v1.json` sync, and Layer 2 Script `17` visual verification with `0` `window.__*` hooks).

---

## 2. Candidate Evaluation Matrix

### 2.1 Pillar 1 — Platform & Science Manual (`OR-18`) Synchronization Strategy

| Candidate | Scope & Accuracy Fidelity | `P-18` JS Impact | Maintenance Burden | Verdict |
| :--- | :--- | :---: | :---: | :--- |
| **A. Full `v1.0.0 -> v1.3.0` Formula Registry (`41 -> 55` `EQ-*`), All 9 Chapters & Live Vitest Numerical Audit** | Closes 100% of Wave 10/12/13/14 math & shop-safety gaps (`OR-14..17`, Configurations, Exploded Views); every formula verified in CI | **`+0 B`** (`dist/manual.html` excluded from `dist/assets/*.js`) | Low (automated by `manual-science-audit.test.ts`) | **RECOMMENDED** |
| B. Prose-Only Chapter Updates (No New `EQ-*` Entries or Live Assertions) | Violates `ADR 024` §2.4 change-control contract; lets Wave 12/13 math silently drift | `+0 B` | High (silent drift) | Rejected |
| C. Split Manual into Separate Per-Wave Addenda | Fragments operator search in `/manual.html` and breaks single-source diagnostic playbook | `+0 B` | Medium | Rejected |

### 2.2 Pillar 2A — `Q-04` ESLint `4 -> 5` Parallel Group Split (`489` Linted Files, `296,629` LOC)

Direct audit of `eslint.config.mjs` and `scripts/run-lint.mjs` on `d2cb024` proves `489` linted files (`296,629` LOC) across `12` `typeAwareBlock` tsconfigs. Stage 0 (`2026-12-01-wave-13-stage-0.md:106`) measured `app` as the sole straggler (`~14.6 s` vs `7.8–10.0 s` for the other 3 groups) because `packages/app` loads **6 distinct TypeScript programs sequentially inside 1 Node process** (`tsconfig.json`, `tsconfig.worker.json`, `tsconfig.test.json`, `tsconfig.e2e.json`, `tsconfig.handson.json`, `tsconfig.perf.json`), pushing `v1.2.0` to `15.91 s`.

| Candidate 5-Group Split | Max Group Files / LOC | Max `tsconfig` Programs in 1 Process | Wall-Clock Target | Partition Proof | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **A. Split `app` -> `app-src` (`54` files, `2` tsconfigs) + `app-suites` (`73` files, `4` tsconfigs); keep `kernel-and-scripts`, `domain-interchange-leather`, `domain-horology-asm-cam`** | `142` files (`64.9k` LOC) / `134` files (`108.9k` LOC) | **`4`** (all small test suites: `27.9k` LOC total) vs `2` (`app-src`, `49.0k` LOC) | **`~9.5–11.5 s` (`< 12 s`)** *(Unverified — needs spike)* | Exact 100% disjoint cover of all `489` files | **RECOMMENDED** |
| B. Split `domain-interchange-leather` into `interchange` + `leather`, leave `app` whole | `127` files (`app`) | `6` (`app` straggler unchanged!) | `~15.9 s` (fails `< 12 s`!) | Exact | Rejected (misses bottleneck) |
| C. Split `kernel-and-scripts` into `kernel-src` + `kernel-tests`, leave `app` whole | `127` files (`app`) | `6` (`app` straggler unchanged!) | `~15.9 s` (fails `< 12 s`!) | Exact | Rejected (misses bottleneck) |

> **Audit Catch (`packages/app/knowledge-pack-vite-plugin.ts`):** Our scan found `16` unlinted `.ts` files in the repo (`12` `vitest*.config.ts`, `playwright.config.ts`, `vite.config.ts`, and `packages/app/knowledge-pack-vite-plugin.ts`). Unlike `pwa-sw-plugin.ts`, `occt-wasm-vite-plugin.ts`, and `three-browser-vite-plugin.ts`, `knowledge-pack-vite-plugin.ts` is not yet listed in `packages/app/tsconfig.json` or `eslint.config.mjs`. Wave 14 should optionally add `packages/app/knowledge-pack-vite-plugin.ts` to both `packages/app/tsconfig.json` and `eslint.config.mjs` (`app-src`, bringing linted files `489 -> 490`) if it passes with `0` warnings — tracked cleanly in `app-src`.

### 2.3 Pillar 2B — `Q-01` StrykerJS Shard Rebalance (`76,322` Mutants, `19` Current Shards)

| Candidate | Shard Count | Peak Shard Mutants (Est.) | CI `90 min` Margin | Package Floors | Verdict |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **A. Rebalance Heavy Shards (`19 -> 26` incl. `assembly` split for Exploded Views; `25` pre-Pillar-4)** | **`25 -> 26`** | **`<= 5,401`** (`kernel-document` single file; every multi-file shard `<= 4,900`) | **`> 2.5×`** (`~15–35 min << 90 min`) *(Unverified — needs spike)* | Upward-only (`interchange 36->40`, `leather 36->39`, `cam 25->27` optional) | **RECOMMENDED** |
| B. Keep `19` Shards As-Is | `19` | `~9,433` (`interchange-2d`), `~8,281` (`kernel-solver-topo`), `~6,804` (`cam-pure`) | Tight (`65–85 min` risk on 2-vCPU CI) | Unchanged | Rejected (timeout risk) |
| C. 1 File Per Shard (`95` Shards) | `95` | `5,401` | High GitHub Actions queue/install overhead (`95× npm ci`) | Unchanged | Rejected (CI waste) |

### 2.4 Pillar 3 — Next-Tier `F-02` / `X-05` External Corpus Remediation

| Candidate | Expected `F-02` Lift (`93.33%`) | Expected `X-05` Lift (`97.1%`, `6` crashes) | WASM / `P-18` Impact | Tolerance Integrity | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **A. Pure-TS `F-02` Graph Slit-Bridge Peeling + Cycle Decomposition & `X-05` Face-Count-Bounded Healing + Tiered `tessellateRelative`** | **`+25 to +45` designs (`~94.8%–95.9%`)** *(Unverified — needs spike)* | **`+3 to +8` models (`~97.4%–97.9%`), crashes `6 -> <= 2`** *(Unverified — needs spike)* | **`+0 B` WASM**, **`+0 B` App JS** (translator excluded from barrel; worker-only `replay-corpora-worker.mjs` + tiny `occt-wasm-kernel.ts` guard `<= +300 B`) | **100% locked** (`F-02 <= 1e-5`, `>= 99%`; `X-05 >= 99%`, `0` crashes) | **RECOMMENDED** |
| B. Custom `occt-wasm@5.18.6-sjcad.2` C++ `BRepMesh` Patch Rebuild | `0` | `+2 to +4` OOB models *(Unverified — needs spike)* | Violates `wasm/**` immutability lock in Wave 14 | Locked | Deferred to future dedicated `INFRA-WASM-2` wave |
| C. Relax `F-02` `volRel` (`1e-5 -> 1e-4`) or Exclude Hard ABC Files | Artificial | Artificial | `+0 B` | **FORBIDDEN** (violates `01-sjcad-invariants.md`) | Rejected |

### 2.5 Pillar 4 — High-Leverage `G-11` / Daily-Shop `v1.3.0` Feature Candidate (`7,271 B` `P-18` Reserve)

| Candidate | Vertical Value (`1. Leather, 2. Machinery, 3. Horology`) | Est. `P-18` JS Delta (Br11) | Architectural Cleanliness (`E-04`, `P-13`, `P-17`, Single-Side Guard) | Verdict |
| :--- | :--- | :---: | :--- | :--- |
| **A. Parametric Assembly Exploded Views (`G-11` #2)** | **High across all 3 verticals:** inspects laminated belt/buckle stacks, `MG-2` gear reducer, `MG-5` Voron subassemblies, `HG-1` watch case (`Bezel`/`Middle`/`Caseback`), & `HG-3` 17-jewel going train + exportable exploded snapshot view | **`+1,600 to +2,600 B`** (`492,729 -> ~494,300–495,300 B`; `<= 494,500 B` with light `copyTable` sync) | Pure-TS `@sjcad/assembly/src/exploded-view.ts` (`0` OCCT calls); **zero mutation of canonical `SE(3)` poses**; undo/redo + `E-04` `v1` additive persistence; GPU `InstancedMesh` matrix update + 1 merged `THREE.LineSegments` | **RECOMMENDED** |
| B. Shop Calibration JSON Import/Export | **Already shipped in Wave 9!** (`calibration-panel.ts:244-245` `cal-export-btn`/`cal-import-btn` + `shop-calibration-store.ts:parseShopCalibrationProfileJson`/`serializeShopCalibrationProfile`) | `N/A` | Already complete (only guided coupon-to-calibration quick-apply button could be minor polish, not a flagship feature) | Already Shipped |
| C. 3D Parametric Sketch (`G-11` #3) | Moderate (tubular frames / watch bridges) | **`+12,000 to +20,000 B`** (new 3D solver + 3D picking gizmos) | Breaches `500,000 B` `P-18` ceiling by `> 10 KB` without full Stage 0 reclamation | Deferred (`v1.4+`) |
| D. Direct Face Edit (`Move`/`Offset`/`Delete Face`, `G-11` #4) | Moderate (STEP edits) | **`+6,000 to +10,000 B`** (`occt.defeature` + face gizmo + topology re-tagging) | Breaches `7,271 B` reserve; high OCCT healing failure risk | Deferred (`v1.4+`) |

---

## 3. Exact Headless Kernel & Data Contracts

### 3.1 Pillar 1 — New `EQ-*` Formula Registry Entries (`docs/manual/formula-registry.json`, `41 -> 55`)

Every path and exported symbol below was directly verified in `/tmp/sjcad-plan-wave-14` (`d2cb024`). Updating `platformVersion` from `"1.0.0"` to `"1.3.0"` and adding these `14` records produces **zero ID collisions** with the `41` existing entries (`EQ-CORE-001..005`, `EQ-SKETCH-001..002`, `EQ-SURF-001..002`, `EQ-LEATH-001..006`, `EQ-ASSY-001..004`, `EQ-SM-001`, `EQ-MACH-001`, `EQ-HORO-001..008`, `EQ-INT-001..005`, `EQ-CAM-001..006`, `EQ-CAL-001`):

| New `EQ-*` ID | Chapter | Provenance | Verified `sourceFiles` | Verified `exportedSymbols` | Verified `verificationTests` |
| :--- | :---: | :---: | :--- | :--- | :--- |
| **`EQ-CORE-006`** | `01` | `exact-analytical` | `packages/kernel/src/parameters/configurations.ts` | `DocumentConfigurationTable`, `resolveConfigurationParameters`, `exportConfigurationsToCsv`, `parseConfigurationsFromCsv`, `generateBeltSizeFamilyConfigurations` | `packages/kernel/tests/configurations.test.ts`, `packages/interchange/tests/batch/configuration-batch-export.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-CORE-007`** | `02` | `exact-analytical` | `packages/app/src/ui/hover-help.ts` | `HOVER_HELP_STORAGE_KEY`, `HOVER_HELP_CATALOG_URL`, `resolveHelpEntry`, `stashNativeTitle`, `createHoverHelpController` | `packages/app/tests/hover-help-coverage.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-LEATH-007`** | `03` | `exact-analytical` | `packages/leather/src/patterns/multi-layer-physics.ts` | `CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD`, `LeatherLayerStackV2`, `computeDissimilarNeutralAxis`, `computeCurvedLaminationKinematics` | `packages/leather/tests/patterns/multi-layer-physics.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-LEATH-008`** | `03` | `exact-analytical` | `packages/leather/src/patterns/multi-layer-physics.ts` | `computeBombeDrapeExpansion`, `generateBombeLongitudinalProfile`, `computeDropInLinerNegativeEase`, `computeRembordeCornerNotch` | `packages/leather/tests/patterns/multi-layer-physics.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-LEATH-009`** | `03` | `exact-analytical` | `packages/leather/src/patterns/belt-sizing-engine.ts` | `DEFAULT_US_BUCKLE_FOLD_MM`, `DEFAULT_EU_BUCKLE_FOLD_MM`, `convertBeltDatum`, `computeContouredBeltArc`, `computeBeltBlankLayout`, `convertGlobalBeltSize` | `packages/leather/tests/patterns/belt-sizing-engine.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-LEATH-010`** | `03` | `exact-analytical` | `packages/leather/src/stitching/mating-parity.ts`, `packages/leather/src/stitching/generators.ts`, `packages/leather/src/stitching/stitch-lace-dfm.ts` | `solveMatingSeamParity`, `generateTurksHeadGeometry`, `computeSpiralLaceDiscRadius`, `computeStitchLaceBom` | `packages/leather/tests/stitching/stitch-lace-dfm.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-LEATH-011`** | `03` | `normative` | `packages/leather/src/dfm/leather-dfm.ts`, `packages/leather/src/stitching/stitch-lace-dfm.ts`, `packages/leather/src/materials/material-physics.ts` | `ALL_LEATHER_DFM_RULES`, `COBRA_CLASS_4_MAX_STACK_MM`, `validateLeatherStackDFM`, `validateStitchAndLaceFeature`, `isMaterialLaserSafe` | `packages/leather/tests/dfm/leather-dfm.test.ts`, `packages/leather/tests/stitching/stitch-lace-dfm.test.ts`, `packages/leather/tests/materials/material-physics.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-ASSY-005`** | `04` | `exact-analytical` | `packages/assembly/src/exploded-view.ts` *(Wave 14 Pillar 4)* | `EXPLODED_VIEW_SCHEMA_VERSION`, `evaluateExplodedView`, `generateAutoExplodedView`, `validateExplodedViewSpec` | `packages/assembly/tests/exploded-view.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-INT-006`** | `06` | `exact-analytical` | `packages/interchange/src/3d/material-compensation.ts`, `packages/kernel/src/document/feature-schema.ts` | `MATERIAL_STAGE_DELTA_MIN`, `MATERIAL_STAGE_DELTA_MAX`, `MATERIAL_NET_SCALE_MIN`, `MATERIAL_NET_SCALE_MAX`, `computeReciprocalScaleAxis`, `computeCompoundCompensationChain`, `evaluateMaterialCompensation`, `resolveMaterialCompensationConfig`, `normalizeMoldCompensationParams` | `packages/interchange/tests/material-compensation.test.ts`, `packages/kernel/tests/mold-compensation.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-INT-007`** | `06` | `normative` | `packages/interchange/src/2d/leather-cam-layers.ts`, `packages/interchange/src/2d/clicker-die.ts`, `packages/interchange/src/2d/tajima-dst-exporter.ts` | `LEATHER_CAM_LAYER_MAP`, `evaluateLeatherCamSafety`, `tonnageFactorTonsPerInchToLbfPerMm`, `DST_HEADER_BYTES`, `DST_UNITS_PER_MM`, `DST_MAX_STEP_UNITS`, `encodeTajimaDstRecord`, `exportTajimaDst`, `parseTajimaDst` | `packages/interchange/tests/leather-cam-layers.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-INT-008`** | `06` | `exact-analytical` | `packages/interchange/src/verify/laser-2d-verifier.ts`, `packages/interchange/src/verify/mesh-3dp-verifier.ts`, `packages/interchange/src/verify/die-plotter-dro-dst-verifier.ts` | `verifyLaser2DArtifact`, `MAX_VERIFY_TRIANGLES`, `verifyMesh3dpArtifact`, `verifyClickerDieArtifact`, `verifyKnifePlotterArtifact`, `verifyManualDroArtifact`, `verifyTajimaDstArtifact` | `packages/interchange/tests/verify/verify-2d-die-dro.test.ts`, `packages/interchange/tests/verify/verify-3dp-and-coupons.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-INT-009`** | `06` | `normative` | `packages/interchange/src/verify/certificate.ts`, `packages/interchange/src/verify/coupon-generator.ts`, `packages/interchange/src/verify/virtual-machine-catalog.ts` | `sha256Hex`, `buildOfflineVerificationCertificate`, `buildPrintableReferenceOverlaySvg`, `ALL_CALIBRATION_COUPON_IDS`, `generateCalibrationCoupon`, `listVirtualMachinePresets` | `packages/interchange/tests/verify/verify-certificate-and-catalog.test.ts`, `packages/interchange/tests/verify/verify-3dp-and-coupons.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-CAM-007`** | `07` | `exact-analytical` | `packages/cam/src/verify/cnc-offline-verifier.ts` | `parseEmittedCncStream`, `verifyCncOfflineArtifact` | `packages/cam/tests/verify/cnc-offline-verifier.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |
| **`EQ-CAL-002`** | `08` | `empirical-calibrated` | `packages/app/src/persistence/shop-calibration-store.ts` | `resolveMaterialCalibrationOverride`, `validateShopCalibrationProfile`, `serializeShopCalibrationProfile`, `parseShopCalibrationProfileJson` | `packages/app/tests/w13-material-calibration.test.ts`, `packages/app/tests/manual-science-audit.test.ts` |

Total additions: **`14`** new `EQ-*` records (`EQ-CORE-006..007` [2], `EQ-LEATH-007..011` [5], `EQ-ASSY-005` [1], `EQ-INT-006..009` [4], `EQ-CAM-007` [1], `EQ-CAL-002` [1]), advancing `formula-registry.json` from **`41 -> 55` formula families** with zero ID collisions and `100%` verified source paths, exported symbols, and verification tests (`EQ-ASSY-005` wired alongside Pillar 4).

**Additional Manual Synchronization Edits (Zero Runtime Impact):**
- `docs/manual/README.md`: Update platform version `v1.0.0 -> v1.3.0`, formula family count `41 -> 55`, Worker RPC count `45 -> 51+`, and add `OR-14..17` + Exploded Views index rows.
- `docs/manual/01-platform-architecture-and-precision.md`: Update Worker RPC table from `45` to **`51` (`+1` or `+2` for Exploded Views = `52`/`53`)**, document the `5` `/knowledge/*-v1.json` SW-precached packs (`shop-catalogs`, `leather-knowledge`, `hover-help`, `virtual-machines`, `material-compensation`), and document `DocumentConfigurationTable` (`EQ-CORE-006`).
- `docs/manual/02-workbench-and-3d-modeling.md`: Document `OR-14` Universal Hover-Help (`607` entries + `29` prefixes = `636` keys, `F1`/`Shift+?`/`Escape`, modality guard, `EQ-CORE-007`) and `mold_compensation` (`SOLID -> Mold Comp`) feature tree integration.
- `docs/manual/03-leathercraft-and-surface-unrolling.md`: Add Wave 12 `OR-17` sections covering `EQ-LEATH-007..011` (`LeatherLayerStackV2`, $k_{\text{eff}}$, curved $\Delta L$, *bombé* $\Delta W$, `D1`–`D4` belt datums, mating-seam parity $N_A \equiv N_B$, Turk's Head $\gcd(L, B)=1$, spiral lace disc, `DFM-L01..L12` incl. `DFM-L04` PVC/Kydex ban + chrome-tan HEPA, and `DFM-ST-01..07`).
- `docs/manual/04-assemblies-machinery-and-sheet-metal.md`: Add Wave 14 Parametric Assembly Exploded Views section (`EQ-ASSY-005`, linear/radial/auto-step math, canonical `SE(3)` immutability invariant).
- `docs/manual/06-interchange-and-physical-manufacturing.md`: Add `OR-16` Bidirectional Material Compensation (`EQ-INT-006`), Wave 12 8-Layer Leather CAM / Clicker Tonnage Bridge / Tajima `.DST` (`EQ-INT-007`), and `OR-15` 2D/3DP Offline Virtual Machine Verifier + Certificates/Coupons (`EQ-INT-008`, `EQ-INT-009`).
- `docs/manual/07-cam-toolpaths-simulation-and-posts.md`: Add `OR-15` Offline CNC Virtual Machine Verifier (`VM-CNC-01..06`, native `G02`/`G03` + Heidenhain arcs, 4/5-axis tilted holder collision, `EQ-CAM-007`).
- `docs/manual/08-calibration-accuracy-audit-and-diagnostics.md`: Add `EQ-CAL-002` (`materials.compensationOverrides`), update audited formula count `41 -> 55`, and append **9 new root-cause diagnostic rows** to §2 covering:
  1. Expanding material (plaster/investment/bismuth) came out oversized (`EQ-INT-006`, `S < 1` Scale DOWN vs shrink `S > 1`).
  2. Cast/molded part came out `$S^2$` double-scaled (`EQ-INT-006`, Mode B `mold_compensation` + Mode A export Double-Compensation Guard).
  3. Anisotropic polymer/composite rejected on STEP/Mode B (`EQ-INT-006`, `ANISOTROPIC_BREP_UNSUPPORTED` -> use Mode A `STL`/`3MF`/`SVG`/`DXF`).
  4. Laminated belt/strap ripples or buckles on inside bend (`EQ-LEATH-007`, `|innerCompressiveStrain| > 1.8%` -> curved lamination $\Delta L$ or mandrel form).
  5. Raised *bombé* strap face pulls narrow past stitch line (`EQ-LEATH-008`, missing crown drape $\Delta W$).
  6. Mated leather panels end with misaligned final stitch hole (`EQ-LEATH-010`, `solveMatingSeamParity` $N_A \equiv N_B$).
  7. CO₂ laser export blocked with `0` bytes (`EQ-LEATH-011`, `EQ-INT-007`, `DFM-L04` PVC/Kydex chlorine/HCl ban; chrome-tan requires HEPA + activated carbon).
  8. Juki/Brother `.DST` pattern drifts off leather stitch line (`EQ-INT-007`, `EQ-INT-008`, `VM-DST-01` `<= 0.10 mm` error-diffused balanced ternary).
  9. Offline Virtual Machine Verifier flags `FAIL` or `WARN` (`EQ-INT-008`, `EQ-INT-009`, `EQ-CAM-007`, check `VM-LASER-01..06` / `VM-CNC-01..06` / `VM-3DP-01..05` / `VM-DIE-01` / `VM-PLT-01` / `VM-DRO-01` / `VM-DST-01`, print 1:1 overlay SVG or run 1 of 4 calibration coupons).

---

### 3.2 Pillar 2A — Exact `5`-Group Disjoint `LINT_GROUPS` Contract (`scripts/run-lint.mjs`)

Direct verified breakdown of all `489` ESLint-matched files on `d2cb024`:

```js
export const LINT_GROUPS = Object.freeze([
  Object.freeze({
    id: 'kernel-and-scripts',
    args: Object.freeze(['packages/kernel', 'scripts', 'eslint.config.mjs', '--max-warnings=0']),
  }), // 134 files, 108,901 LOC, 1 tsconfig (kernel) + mjs
  Object.freeze({
    id: 'domain-interchange-leather',
    args: Object.freeze(['packages/interchange', 'packages/leather', '--max-warnings=0']),
  }), // 142 files, 64,882 LOC, 2 tsconfigs (interchange, leather)
  Object.freeze({
    id: 'domain-horology-asm-cam',
    args: Object.freeze(['packages/horology', 'packages/assembly', 'packages/cam', '--max-warnings=0']),
  }), // 86 files, 45,907 LOC, 3 tsconfigs (horology, assembly, cam)
  Object.freeze({
    id: 'app-src',
    args: Object.freeze([
      'packages/app/src',
      'packages/app/pwa-sw-plugin.ts',
      'packages/app/occt-wasm-vite-plugin.ts',
      'packages/app/three-browser-vite-plugin.ts',
      '--max-warnings=0',
    ]),
  }), // 54 files, 49,009 LOC, 2 tsconfigs (app-src, app-worker)
  Object.freeze({
    id: 'app-suites',
    args: Object.freeze([
      'packages/app/tests',
      'packages/app/e2e',
      'packages/app/handson',
      'packages/app/perf',
      'packages/app/vite.perf.config.ts',
      '--max-warnings=0',
    ]),
  }), // 73 files, 27,930 LOC, 4 tsconfigs (app-tests, app-e2e, app-handson, app-perf)
]);
```

**Mathematical Disjointness & Completeness Proof:**
- Union size: `134 + 142 + 86 + 54 + 73 = 489` files — **exact 100% match** to `eslint.config.mjs` (`0` missed files, `0` double-linted files).
- Every one of the `12` `typeAwareBlock`s in `eslint.config.mjs` maps cleanly to **exactly one** group (`kernel` -> G1; `interchange`/`leather` -> G2; `horology`/`assembly`/`cam` -> G3; `app-src`/`app-worker` -> G4; `app-tests`/`app-e2e`/`app-handson`/`app-perf` -> G5).
- Every group enforces `--max-warnings=0`.
- If Wave 14 opts to add `packages/app/knowledge-pack-vite-plugin.ts` to `packages/app/tsconfig.json` & `eslint.config.mjs`, append it strictly to `app-src` (`54 -> 55` files, `489 -> 490` total).

---

### 3.3 Pillar 2B — Exact `19 -> 26` StrykerJS Shard Matrix (`.github/workflows/mutation.yml` & `scripts/run-mutation-summary.mjs`)

Direct verified breakdown across all `6` headless packages (`v1.2.0` `2026-12-02-016d724-summary.json`, `76,322` total mutants across `94` files; `+1` `packages/assembly/src/exploded-view.ts` = `95` files / `80` Phase 2A modules):

| Package (`v1.2.0` Score / Floor / Mutants) | Proposed Wave 14 Shard ID (`26` Total) | Exact `mutate` File List | Files | LOC | Est. Mutants |
| :--- | :--- | :--- | ---: | ---: | ---: |
| `@sjcad/kernel` (`58.70%` / `58%` / `20,317`) | `kernel-solver-core` *(split from `kernel-solver-topo`)* | `src/sketch/solver/constraints.ts,src/sketch/solver/dogleg-solver.ts,src/sketch/solver/linear-algebra.ts,src/sketch/solver/sketch-solver.ts` | `4` | `5,160` | `~4,675` |
| | `kernel-solver-sparse-topo` *(split from `kernel-solver-topo`)* | `src/sketch/solver/sparse-linear-algebra.ts,src/sketch/profile-extractor.ts,src/topology/topology-naming.ts,src/datum/datum-geometry.ts,src/precision/**/*.ts` | `5` | `3,981` | `~3,606` |
| | `kernel-document` *(unchanged)* | `src/document/document-session.ts` | `1` | `5,962` | `~5,401` |
| | `kernel-feature-schema` *(split from `kernel-document-schema`)* | `src/document/feature-schema.ts` | `1` | `3,440` | `~3,116` |
| | `kernel-persistence-params` *(split from `kernel-document-schema`)* | `src/document/document-persistence.ts,src/document/feature-registry.ts,src/document/parameter-bindings.ts,src/document/timeline-reorder.ts` | `4` | `3,884` | `~3,519` |
| `@sjcad/interchange` (`43.69%` / `36%` -> opt `40%` / `17,532`) | `interchange-2d-vector` *(split from `interchange-2d`)* | `src/2d/clipper2-polygon-kernel.ts,src/2d/dxf-exporter.ts,src/2d/dxf-importer.ts,src/2d/export-2d-ir.ts,src/2d/polygon-kernel.ts,src/2d/sheet-metal-export.ts,src/2d/svg-exporter.ts` | `7` | `4,650` | `~4,902` |
| | `interchange-2d-machines` *(split from `interchange-2d`)* | `src/2d/clicker-die.ts,src/2d/hpgl-exporter.ts,src/2d/kerf-library.ts,src/2d/knife-kinematics.ts,src/2d/leather-cam-layers.ts,src/2d/tajima-dst-exporter.ts,src/2d/tiled-export.ts` | `7` | `4,298` | `~4,531` |
| | `interchange-3d` *(unchanged)* | `src/3d/cax-if-postprocessor.ts,src/3d/mesh-watertight.ts,src/3d/setup-sheet.ts,src/3d/shrink-presets.ts,src/3d/stl-exporter.ts,src/3d/threemf-exporter.ts,src/3d/zip-writer.ts` | `7` | `3,140` | `~3,310` |
| | `interchange-verify-2d` *(unchanged)* | `src/verify/laser-2d-verifier.ts,src/verify/die-plotter-dro-dst-verifier.ts,src/verify/virtual-machine-catalog.ts` | `3` | `2,167` | `~2,285` |
| | `interchange-verify-3d-comp` *(unchanged)* | `src/verify/mesh-3dp-verifier.ts,src/verify/certificate.ts,src/verify/coupon-generator.ts,src/3d/material-compensation.ts` | `4` | `2,375` | `~2,504` |
| `@sjcad/leather` (`41.50%` / `36%` -> opt `39%` / `18,629`) | `leather-patterns-core` *(split from `leather-patterns`)* | `src/hide-library.ts,src/stitch-line.ts,src/patterns/laminated-layers.ts,src/patterns/pattern-schema.ts,src/patterns/seam-allowance.ts` | `5` | `2,879` | `~2,590` |
| | `leather-patterns-templates` *(split from `leather-patterns`)* | `src/patterns/belt-template.ts,src/patterns/gusset-builder.ts,src/patterns/skiving-and-hardware.ts,src/patterns/wallet-template.ts,src/patterns/watch-strap-template.ts` | `5` | `2,617` | `~2,355` |
| | `leather-unroll-nest` *(unchanged)* | `src/nesting/geometry-2d.ts,src/nesting/nester.ts,src/nesting/nesting-schema.ts,src/nesting/nfp.ts` | `4` | `1,992` | `~1,792` |
| | `leather-unroll-analytic` *(split from `leather-unroll`)* | `src/unroll/analytic-unroll.ts,src/unroll/developability.ts,src/unroll/hide-flatten-preset.ts,src/unroll/ruled-unroll.ts,src/unroll/unroll-schema.ts` | `5` | `2,690` | `~2,420` |
| | `leather-unroll-squish` *(split from `leather-unroll`)* | `src/unroll/sparse-ldl.ts,src/unroll/squish-back.ts,src/unroll/squish-solver.ts,src/unroll/unroll-math.ts` | `4` | `3,426` | `~3,083` |
| | `leather-knowledge-core` *(unchanged)* | `src/materials/material-physics.ts,src/patterns/belt-sizing-engine.ts,src/patterns/multi-layer-physics.ts,src/dfm/leather-dfm.ts` | `4` | `2,868` | `~2,581` |
| | `leather-stitching-catalog` *(unchanged)* | `src/stitching/catalog.ts,src/stitching/mating-parity.ts` | `2` | `1,674` | `~1,506` |
| | `leather-stitching-engines` *(unchanged)* | `src/stitching/generators.ts,src/stitching/stitch-lace-dfm.ts` | `2` | `2,557` | `~2,301` |
| `@sjcad/horology` (`33.27%` / `33%` / `1,305`) | `horology-pure` *(unchanged)* | *(all 4 `stryker.config.json` files)* | `4` | `1,766` | `1,305` |
| `@sjcad/assembly` (`59.50%` / `59%` / `5,246`) | `assembly-core` *(split from `assembly-pure` + Pillar 4)* | `src/se3.ts,src/assembly-schema.ts,src/mate-schema.ts,src/mate-residuals.ts,src/exploded-view.ts` | `5` | `~2,840` | `~3,050` |
| | `assembly-mate-solver` *(split from `assembly-pure`)* | `src/mate-solver.ts` | `1` | `2,545` | `~2,651` |
| `@sjcad/cam` (`29.22%` / `25%` -> opt `27%` / `13,293`) | `cam-ir-kinematics-sim` *(split from `cam-pure`)* | `src/ir/cam-ir.ts,src/kinematics/multiaxis-kinematics.ts,src/library/tool-library.ts,src/sim/tridexel-collision.ts` | `4` | `2,540` | `~4,137` |
| | `cam-posts-knife` *(split from `cam-pure`)* | `src/posts/backplot-verifier.ts,src/posts/dialects.ts,src/posts/gcode-core.ts,src/toolpaths/knife-cam-adapter.ts` | `4` | `1,638` | `~2,667` |
| | `cam-zmap` *(unchanged)* | `src/sim/zmap-simulator.ts` | `1` | `788` | `~1,283` |
| | `cam-milling-25d` *(unchanged)* | `src/toolpaths/milling-25d.ts` | `1` | `2,261` | `~3,682` |
| | `cam-verify` *(unchanged)* | `src/verify/cnc-offline-verifier.ts` | `1` | `935` | `~1,523` |

**Exact Partition Invariant:** Every package's shard union equals `packages/<pkg>/stryker.config.json::mutate` with `0` missing files and `0` duplicate files (`15` kernel + `80` Phase 2A = `95` pure-TS modules across `26` shards; `25` shards if `assembly-pure` is kept unsplit until Pillar 4 merges). Every shard stays `<= 5,401` mutants (peak single-file) and `<= 4,902` mutants (peak multi-file).

---

### 3.4 Pillar 4 — Parametric Assembly Exploded Views (`G-11` #2) Headless & App Contracts

**Strict Separation Invariant:** Exploded view offsets live in a **read-only visual/step overlay** (`ExplodedViewSpecV1`) and **NEVER** mutate `AssemblyDocument.assemblies[id].children[i].transform` (`SE3Transform`). Canonical `SE(3)` poses remain 100% untouched for XCAF STEP AP242 export (`A-07`), exact B-Rep interference (`A-05`), parallel-axis mass/inertia (`A-06`), BOM (`A-07`), and `OR-15` offline verification!

```ts
// packages/assembly/src/exploded-view.ts (100% pure TS; zero DOM/Three.js/OCCT)
import type { AffineMatrix3x4, BoundingBox, Vec3 } from '@sjcad/kernel';
import type { AssemblyDocument, FlattenedPartInstance } from './assembly-schema.js';

export const EXPLODED_VIEW_SCHEMA_VERSION = '1.0.0' as const;
export type ExplodedViewStepMode = 'linear' | 'radial';

export interface ExplodedViewStepV1 {
  readonly id: string;
  readonly label: string;
  /** Target leaf `pathKey`s (e.g. `'root/sub/inst'`) moved in this step. */
  readonly targetPathKeys: readonly string[];
  readonly mode: ExplodedViewStepMode;
  /** Unit direction vector in world mm for `'linear'`, or radial axis normal for `'radial'`. */
  readonly axis: Vec3;
  /** Displacement magnitude in canonical mm (`>= 0`, `<= 5000`). */
  readonly distanceMm: number;
  /** Optional radial origin in world mm (defaults to assembly centroid). */
  readonly radialOriginMm?: Vec3 | undefined;
}

export interface ExplodedViewSpecV1 {
  readonly schemaVersion: '1.0.0';
  readonly id: string;
  readonly name: string;
  /** Normalized playback factor `t ∈ [0, 1]` (`0` = canonical collapsed assembly, `1` = full explosion). */
  readonly factor: number;
  /** When true, render dashed trace lines connecting canonical -> exploded centroids. */
  readonly showTraceLines: boolean;
  readonly steps: readonly ExplodedViewStepV1[];
}

export interface ExplodedInstancePose {
  readonly pathKey: string;
  readonly canonicalMatrix3x4: AffineMatrix3x4;
  readonly explodedMatrix3x4: AffineMatrix3x4;
  readonly deltaTranslationMm: Vec3;
  readonly traceStartMm: Vec3;
  readonly traceEndMm: Vec3;
}

export interface EvaluatedExplodedView {
  readonly factor: number;
  readonly poses: readonly ExplodedInstancePose[];
  /** Packed `[x0,y0,z0, x1,y1,z1, ...]` canonical->exploded trace line segments (length = 6 * movedCount). */
  readonly traceSegmentsMm: Float32Array;
  readonly maxDisplacementMm: number;
}

export interface AutoExplodeOptions {
  /** Spacing factor applied to assembly bounding-box diagonal (default `0.35`). */
  readonly spreadFactor?: number | undefined;
  /** Grounded parts stay anchored at `delta = [0, 0, 0]` (default `true`). */
  readonly anchorGrounded?: boolean | undefined;
  /** Strategy: `'axial-z'` (watch movements/layered belts), `'radial'` (gearboxes), or `'auto'` (default). */
  readonly strategy?: 'auto' | 'axial-z' | 'radial' | undefined;
}
```

**Canonical Mathematics (`EQ-ASSY-005`):**
- Let $T_k = (R_k, p_k) \in SE(3)$ be leaf instance $k$'s immutable canonical world pose from `flattenAssemblyInstances(doc)` and $c_k = R_k c_{\text{local},k} + p_k$ its world centroid.
- Given ordered steps $s = 1, \dots, M$ and global scrub factor $t \in [0, 1]$ (with optional sequential-step progress $t_s = \text{clamp}(M \cdot t - (s - 1), 0, 1)$ or uniform simultaneous $t_s = t$, default **simultaneous linear** $t_s = t$ so $t = 0 \Rightarrow \Delta p_k \equiv 0$ and $t = 1 \Rightarrow \Delta p_k = \sum_{s \ni k} d_s \hat{u}_{s,k}$):
  - **Linear step:** $\hat{u}_{s,k} = \frac{a_s}{\|a_s\|_2}$
  - **Radial step:** $r_\perp = (c_k - o_s) - ((c_k - o_s) \cdot \hat{a}_s)\hat{a}_s$; if $\|r_\perp\|_2 > 10^{-9}$, $\hat{u}_{s,k} = \frac{r_\perp}{\|r_\perp\|_2}$, else fallback along $+\hat{a}_s$ (deterministic tie-break).
  - **Exploded pose:** $T_k^{\text{exp}}(t) = (R_k,\; p_k + \Delta p_k(t))$ — strictly pure translation preserving exact $SO(3)$ orientation $R_k$ ($R_k^T R_k = I$, $\det R_k = +1$).
  - **Trace line:** $c_k \to c_k + \Delta p_k(t)$ packed into zero-copy `Float32Array` for `THREE.LineSegments`.
- **Undo/Redo & `E-04` `v1` Persistence:**
  - `AssemblyDocument` gains optional additive `explodedView?: ExplodedViewSpecV1 | undefined` (`schemaVersion` remains `'1.0.0'` — 100% backward compatible with all existing `E-04` fixtures!).
  - In `packages/app`, exploded-view edits (`Auto-Explode`, `Factor` scrub, `Strategy`, `Toggle Trace Lines`, `Collapse/Reset`) push deterministic snapshot entries onto a bounded assembly-view undo/redo stack (or `AssemblyWorkbenchPanel` command reducer with `Undo`/`Redo` parity) and update `AssemblyViewportRenderer.applyExplodedView(poses, traceSegments)` **without rebuilding B-Rep solids or re-tessellating meshes** (`< 1 ms` per scrub frame, `P-17 = 0`, `P-13 = 0`!).
- **Worker Protocol (`packages/app/src/worker/protocol.ts`, `+1` RPC Pair: `51 -> 52` requests):**
  - Request: `{ type: 'EVALUATE_ASSEMBLY_EXPLODE'; requestId: string; factor: number; strategy?: 'auto' | 'axial-z' | 'radial'; showTraceLines?: boolean; customSteps?: readonly ExplodedViewStepV1[] }`
  - Response: `{ type: 'ASSEMBLY_EXPLODE_EVALUATED'; requestId: string; factor: number; maxDisplacementMm: number; poses: readonly { pathKey: string; matrix3x4: AffineMatrix3x4 }[]; traceSegmentsMm: Float32Array }` (transfers `[traceSegmentsMm.buffer]` zero-copy!).
- **Strict `P-18` Byte Budget (`<= +2,600 B` total Br11):**
  - `packages/assembly/src/exploded-view.ts` (`cad.worker` only): `~900–1,100 B` Br11
  - `cad.worker.ts` + `cad-client.ts` + `protocol.ts` handler: `~400–550 B` Br11
  - `assembly-renderer.ts` (`applyExplodedMatrices` + single `THREE.LineSegments` with `.dispose()`): `~450–600 B` Br11
  - `assembly-panel.ts` (compact `EXPLODED VIEW` section: `Auto-Explode` / `Collapse` buttons, `Strategy` catalog select in `shop-catalogs-v1.json::uiSelectOptions`, `Factor 0–100%` range slider, `Trace Lines` checkbox): `~450–650 B` Br11
  - `hover-help-v1.json`: `+6` entries (`+0 B` JS!)
  - **Total Projected `P-18` Impact:** `+2,200 to +2,900 B` -> `492,729 + 2,500 = ~495,229 B` raw; paired with a **zero-risk `copyTable`/`uiSelectOptions` refresh** (`-1,200 to -2,000 B`), Wave 14 lands cleanly at **`~493,200–494,200 B <= 495,000 B`** (`>= 5,800 B` reserve below immutable `500,000 B`, strictly `3` `.js` assets, `+0 B` WASM)!

---

## 4. Standards, Algorithms & Machine Specs

### 4.1 Pillar 1 — Governing Derivations for All New `EQ-*` Entries

1. **Parametric Configurations (`EQ-CORE-006`):** Active row override resolution $p_{\text{eff}}(k) = \text{row.overrides}[k] \text{ if present else } p_{\text{base}}(k)$; strict RFC 4180 LF-only CSV quoting/escaping (`K-08` byte deterministic); US `26–60 in` (`18` sizes) + EU `70–130 cm` (`13` sizes) = `31`-row belt family.
2. **Universal Hover-Help (`EQ-CORE-007`):** Deterministic resolution precedence `data-help-id` -> exact `data-testid` -> longest prefix in `catalog.prefixes` (`607` entries + `29` prefixes = `636` total in `/knowledge/hover-help-v1.json`, `+0 B` JS); modality guard (`pointer` uses `220 ms` cold / `40 ms` warm dwell; `keyboard` uses `:focus-visible` only; native `title` stashed to `data-native-title` to prevent double tooltips).
3. **Dissimilar-Modulus Multi-Layer Leather Physics (`EQ-LEATH-007`):**
   - Effective modulus-weighted neutral-axis ratio:
     $$k_{\text{eff}} = \frac{\sum_{i=1}^{n} E_i t_i z_i}{T \sum_{i=1}^{n} E_i t_i}, \quad T = \sum_{i=1}^{n} t_i$$
   - Curved lamination differential length allowance over bend angle $\theta$ (rad):
     $$\Delta L_{\text{face}} = +\theta (1 - k_{\text{eff}}) T, \qquad \Delta L_{\text{liner}} = -\theta k_{\text{eff}} T$$
   - Flat-glued inner compressive strain $\varepsilon_{\text{in}} = -\frac{k_{\text{eff}} T}{R_{\text{in}} + k_{\text{eff}} T}$; ripple/buckle risk triggers when $|\varepsilon_{\text{in}}| > 0.018$ (`CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD = 0.018`).
4. **Raised *Bombé* Crown Drape & Bag Liners (`EQ-LEATH-008`):**
   - Trapezoidal core (chord $c$, crown height $h$, shoulder run $b$): $\Delta W = 2\left(\sqrt{b^2 + h^2} - b\right)$.
   - Circular-arc dome: $R_d = \frac{c^2 + 4h^2}{8h}$, $\theta_d = 2\arcsin\!\left(\frac{c}{2R_d}\right)$, $\Delta W = R_d \theta_d - c$.
   - Parabolic dome $y(x) = h(1 - (2x/c)^2)$: exact closed-form hyperbolic-sine arc integral $L = \frac{c}{2}\left[\sqrt{1 + u^2} + \frac{\operatorname{asinh}(u)}{u}\right], u = \frac{4h}{c}$, $\Delta W = L - c$.
5. **Global Belt Sizing `D1`–`D4` (`EQ-LEATH-009`):**
   - Exact datum conversions between `D1` (buckle-fold to center hole, US `26–60 in` / EU `70–130 cm`), `D2` (tip-of-prong to center hole), `D3` (outer buckle-bar to center hole), and `D4` (overall tip-to-tip blank length $= F + L_{D1} + L_{\text{tip}}$, where $F = 50.8\text{ mm}$ US / $50\text{ mm}$ EU, $L_{\text{tip}} = 139.7\text{ mm}$ US / $150\text{ mm}$ EU), plus thick-stack circumference growth $+2\pi k_{\text{eff}}(T - T_{\text{ref}})$ (`DEFAULT_BASELINE_DRESS_THICKNESS_MM`).
6. **Mating-Seam Parity, Turk's Head & Spiral Lace Disc (`EQ-LEATH-010`):**
   - Mating-seam integer parity: $N_A \equiv N_B = \max\!\left(1, \operatorname{round}\!\left(\frac{\max(L_A, L_B)}{p_{\text{target}}}\right)\right)$ with per-panel pitch $p_A = L_A / N$, $p_B = L_B / N$.
   - Turk's Head single-strand weaveability requires $\gcd(L, B) = 1$.
   - Spiral lace-disc blank radius for required length $L_{\text{lace}}$, strip width $w$, kerf $k$, inner core radius $r_0$: $R_{\text{disc}} = \sqrt{r_0^2 + \frac{L_{\text{lace}}(w + k)}{\pi}}$.
7. **Leather & Stitch/Lace DFM Safety Rules (`EQ-LEATH-011`):**
   - `DFM-L01..L12` (`ALL_LEATHER_DFM_RULES`, `12` rules): includes `DFM-L01` (`>= 2.0 mm` structural minimum edge margin), `DFM-L04` (**hard zero-byte CO₂ laser ban** across all chlorinated/fluorinated/epoxy/urethane plies — PVC, Kydex, FKM, ePTFE, G10, Poron — plus mandatory HEPA + activated carbon filtration advisory for chrome-tan hides), Cobra Class 4 stack cap `22.225 mm` (`7/8 in`), and `20T`/`40T` Herman Schwabe press tonnage checks.
   - `DFM-ST-01..07` (`7` rules): includes `DFM-ST-04` (`>= 3.0 mm` stitch/lace edge-to-hole craft clearance), punch-to-hole ligament ratio, and metallic lace veg-tan tannin corrosion warning.
8. **Bidirectional Material Compensation & Mold Sizing (`EQ-INT-006`, `EQ-CAL-002`):**
   - Exact reciprocal per-axis scale (never naive $1 - \delta$):
     $$S_i = \frac{1}{1 + \delta_i}, \qquad \delta_i \in [-0.30, +0.20], \qquad S_{\text{net},i} = \prod_{k=1}^{m} \frac{1}{1 + \delta_{k,i}} \in [0.50, 2.00]$$
   - Regimes: shrinking ($\delta_i < 0 \Rightarrow S_i > 1$, Scale UP), expanding ($\delta_i > 0 \Rightarrow S_i < 1$, Scale DOWN — plaster/investment/bismuth), stable ($|\delta_i| < 0.001 \Rightarrow [1,1,1]$, `shouldSuggest: false`).
   - Anisotropic B-Rep honesty: `occt-wasm@5.18.6-sjcad.1::transformWithHistory` (`gp_Trsf::SetValues`) coerces non-uniform scales to isotropic $\sqrt[3]{\det}$; therefore Mode B `mold_compensation` & STEP throw `ANISOTROPIC_BREP_UNSUPPORTED` on anisotropic axes while Mode A `STL`/`3MF`/`SVG`/`DXF` apply exact `[sx, sy, sz]` natively (`<= 1e-4 mm`).
   - Double-Compensation Guard ($S^2$ trap): active `mold_compensation` in tree propagates `ActiveMoldCompensationMeta` so Mode A export locks to `[1, 1, 1]` (`doubleCompensationBlocked: true`) unless explicitly overridden.
   - `EQ-CAL-002`: `ShopCalibrationProfileV1.materials.compensationOverrides` validates scalar/anisotropic overrides in `[0.50, 2.00]` and bridges cleanly to legacy `casting.alloyScaleFactors`.
9. **8-Layer Leather CAM, Clicker Tonnage Bridge & Tajima `.DST` (`EQ-INT-007`):**
   - Exact clicker tonnage unit bridge (`clicker-die.ts`):
     $$f_{\text{lbf/mm}} = \frac{f_{\text{tons/in}} \times 2000}{25.4}$$
   - Tajima `.DST`: exact `512`-byte ASCII header (`0x1A` + `0x20` padding), `3`-byte balanced-ternary stitch records at `0.1 mm` (`10` units/mm) encoding $d \in [-121, +121] = \sum_{k=0}^{4} t_k \cdot 3^k$ ($t_k \in \{-1, 0, +1\}$), error diffusion guaranteeing `<= 0.10 mm` per-stitch and cumulative drift, `0x00 0x00 0xF3` EOF, and optional `±6.0 mm` CNC clamp-jig DXF.
10. **Offline Virtual Machine Verifier (`EQ-INT-008`, `EQ-INT-009`, `EQ-CAM-007`):**
    - Independent byte re-parsers & exact check thresholds verified in source:
      - **Laser (`VM-LASER-01..06`):** `SCALE_TOL_MM = 1e-3`, `GAP_TOL_MM = 1e-4`, `COINCIDENT_SEG_TOL_MM = 1e-3`, kerf sign check, bed envelope, and `DFM-L04` PVC/Kydex `FAIL` + chrome-tan HEPA `WARN`.
      - **3D Printing (`VM-3DP-01..05`):** independent binary/ASCII STL & `readStoredZip()` 3MF XML re-parser (`MAX_VERIFY_TRIANGLES = 2_000_000`), watertight manifold + volume sign, build volume + `>= 10.0 mm` investment flask radial clearance (`2.5×4`, `3×5`, `4×6 in`), `minWallMm` / `maxOverhangDeg`, and DLP XY pixel (`0.019 mm` Saturn 4 Ultra) quantization audit.
      - **Die / Plotter / DRO / DST (`VM-DIE-01`, `VM-PLT-01`, `VM-DRO-01`, `VM-DST-01`):** `DIE_DIM_TOL_MM = 1e-3`, `DIE_MIN_BEND_RADIUS_MM = 1.5`, `0.00 mm` kerf + `20T`/`40T` tonnage; `PLOTTER_TIP_TOL_MM = 0.03`, `PLOTTER_SWIVEL_TOL_MM = 0.015`; `DRO_HOLE_TOL_MM = 1e-4`, Bridgeport `762×305×406 mm`, `0` G/M tokens; `DST_DRIFT_TOL_MM = 0.1`.
      - **CNC (`VM-CNC-01..06`):** `backPlotAndVerifyPostOutput()` across all 7 CNC dialects including native `G02`/`G03` + Heidenhain `CC`/`C`/`CP` circular arcs (tip `<= 1e-4 mm` `horology` / `<= 1e-3 mm` `machining`, `AXIS_TOL_DEG = 0.01`), `ZMapSimulator`/`TriDexelSimulator` (`GOUGE_TOL_MM = 1e-3`, `gougeVolumeMm3 === 0`), 4/5-axis FK+TWP tilted `HolderCollisionDetector` (`0` holder collisions, `0` rapid crashes), `CAXIF_REL_TOL = 1e-4` / `CAXIF_CENTROID_TOL_MM = 1e-3`, and mandatory Stage B `+50 mm` air-cut safety banner when uncalibrated.
      - **Certificate & Coupons (`EQ-INT-009`):** Pure-TS FIPS-180-4 SHA-256 (`sha256Hex`) over exact artifact bytes (`K-08`, zero timestamps), 1:1 printable overlay SVG (`50.00`/`100.00 mm` ruler bars), `4` watertight/2D calibration coupons (`laser-kerf-50mm`, `mold-cast-bar-50mm`, `printer-xyz-cube-20mm`, `cnc-boss-bore-50mm`), validated by `20/20` adversarial tamper traps.

---

### 4.2 Pillar 3 — Next-Tier `F-02` & `X-05` Root-Cause Algorithms (`packages/kernel` Only, `+0 B` WASM)

#### 4.2.1 `F-02` (`1,610 / 1,725 = 93.33%`, `115` Remaining Failures: `43` Non-Replayed + `72` Replayed-Mismatch)

Direct read-only Python analysis of all `1,725` `r1.0.1` JSON designs exposed the exact structural failure buckets remaining after Wave 12 Track C:

1. **Bucket F1 (`30` Verified Designs / `34` Loops — Solitary One-Way Slit Bridges in Mixed `Circle3D + Arc3D/Line3D` Loops):**
   - **Verified Specimens:** `45359_1768ab3f_0027` (`Line3D[3]` connects `(-0.2, 0)` on inner `Circle3D` to `(-0.5, 0)` on outer `Arc3D` semicircle), `41970_24ba0c1b_0010` (`Line3D[5]` connects `(1.20, -0.15)` on inner `Circle3D` to `Arc3D[4]` endpoint), `26388_a3367cba_0011`, `31277_b1263495_0002`, `129580_45a65025_0000`, `137627_576c94b5_0000`.
   - **Exact Root Cause (`fusion-gallery-translator.ts:1928-1935`):**
     1. `extractClosedSubLoopsFromOpenSegments` runs a greedy walk that can step into a solitary `Line3D` slit bridge at a degree-3 vertex instead of closing the outer cycle.
     2. `tryDecomposeMixedClosedAndOpenLoops` checks `const allCleanedAreLines = cleanedOpen.every((s) => s.kind === 'line')` — rejecting every mixed loop that contains **any `Arc3D`, `Ellipse3D`, or `NurbsCurve3D`** alongside the unconsumed slit line!
   - **Exact Fix (`fusion-gallery-translator.ts`):**
     - Build a 2D endpoint adjacency graph (vertex clustering at `LOOP_CONNECT_TOL_MM = 1e-2 mm`, staged to `EXTENDED_CONNECT_TOL_MM = 5e-2 mm` only if needed) over `cleanedOpen`.
     - **Step A (Iterative Degree-1 `Line3D` Slit Peeling):** Repeatedly remove any `Line3D` incident to a vertex of degree `1` (pure dead-end radial slit connector) — NEVER removing non-line curves (`Arc3D`/`Ellipse3D`/`NurbsCurve3D`). Record removed lines as `peeledSlitLines`.
     - **Step B (Exact Eulerian/Simple Cycle Extraction on Remaining Graph):** Walk closed cycles prioritizing vertices of degree `2` (or choosing the non-slit turn at degree-4 junctions), tracking exact consumed indices.
     - **Step C (Targeted Acceptance Check):** Replace `allCleanedAreLines` with: *every remaining unconsumed segment is a `Line3D` (slit connector) whose endpoints both lie on extracted closed loops or `closedRingSegs` circumferences (within `EXTENDED_CONNECT_TOL_MM`)*.
2. **Bucket F2 (`~10–14` Designs inside the `16` `'other'` Mixed Loops — Multi-Hole Slit-Chained `Circle3D + Arc3D + Line3D` Hole Loops):**
   - **Verified Specimen:** `112376_edba6451_0004` (`is_outer: false`, `2` `Circle3D` + `6` `Arc3D` forming `3` closed 2-semicircle holes + `4` `Line3D` horizontal connectors linking all `5` holes along `y = 0`).
   - **Exact Fix:** When a `Line3D` connects two vertices that ALREADY have degree `>= 3` (each incident to `>= 2` curved segments forming closed cycles, e.g., two semicircle `Arc3D`s at `(-2.2987, 0)`), peel **bridge `Line3D`s** (Tarjan bridge edges of the multigraph that are `kind === 'line'`) before extracting closed cycles! Tarjan bridge detection is `O(V + E)` (~35 lines of pure TS) and separates every chained hole cleanly without harming any polygon edge (polygon edges belong to cycles and are NEVER bridges!).
3. **Bucket F3 (`~8–15` Designs — `draftPrismShape` Taper Sign/Concave Fallback & `volRel` Edge Cases across `29` Tapered Designs & `95` NURBS Designs):**
   - **Root Cause (`replay-corpora-worker.mjs:278-280`, `occt-wasm-kernel.ts:4048-4103`):** Inspect the `29` non-zero `taper_angle` designs (e.g., `61469_c09267fc_0000`, `27725_5cceaeb7_0013`) in a Track Step 0 desktop diagnostic spike (`Unverified — needs spike`) to separate (a) Fusion `taper_angle` sign convention on negative extrusion directions (`dist < 0` vs `dist > 0` in `draftPrismShape` — if `vector` reverses `-n`, does Fusion's positive `taper_angle` flare outward along `vector` or along `+n`?) from (b) true OCCT `BRepOffsetAPI_DraftAngle` concave-corner self-intersection ceilings.
   - **Expected `F-02` Lift:** `+25 to +45` designs (`93.33% -> ~94.8%–95.9%`, `0` crashes, `P-13 = 0`).
   - **Honest Upstream Ceiling Classification (Must NOT Be Gamed):** Remaining `~70–90` designs failing after Buckets F1–F3 (true `r1.0.1` STEP-vs-JSON mismatch, self-intersecting concave `draftPrism`, or multi-spline engraving sitting at `volRel = 1.1e-5..1.5e-5` right above locked `1e-5`) MUST be logged honestly by root-cause bucket without weakening `volRel <= 1e-5` or `>= 99%`.

#### 4.2.2 `X-05` (`971 / 1,000 = 97.1%`, `29` Remaining Failures: `6` Crashes + `23` Invalid/Wireframe)

Direct read-only Python analysis of all `1,000` cached ABC STEPs proved:
- **True `0`-Face Wireframes (`3` confirmed + check `00000612`):** `00000092`, `00000431`, `00000901` contain zero `ADVANCED_FACE` and zero `FACE_SURFACE` entities — **hard mathematical ceiling (`<= 997/1000` possible)**. `00000612` (`7.28 MB`) contains `1,315` `FACE_SURFACE` + `1,314` `MANIFOLD_SURFACE_SHAPE_REPRESENTATION` (non-solid open surface sheets).
- **Ultra-Large Assemblies Causing the `6` Crashes/Timeouts (`64` STEPs `> 5 MB` or `> 2,000` faces; top 6 are `204.34 MB` / `7,515` faces / `40,233` `B_SPLINE_SURFACE`, `94.89 MB` / `29,990` faces, `70.34 MB` / `9,669` faces, `41.04 MB` / `15,728` faces, `38.92 MB` / `5,902` faces, `30.74 MB` / `6,081` faces):**
  - **Root Cause 1 (`occt-wasm-kernel.ts:5640-5715`):** `healImportedShape()` runs up to `6` heavy OCCT repair calls (`fixShape`, `removeDegenerateEdges`, `fixFaceOrientations`, `fixShape`, `healSolid(1e-4)`, `healSolid(1e-3)`) even on a `10,000–30,000`-face assembly — burning past the `60 s` watchdog or exhausting `wasm32` memory!
  - **Root Cause 2 (`replay-corpora-worker.mjs:972`):** `ABC_RELATIVE_LINEAR_DEFLECTION = 0.002` is still overly dense on `> 5,000`-face NURBS assemblies (`7,500–30,000` faces), pushing `BRepMesh` over `60 s` or `2 GiB` heap.
  - **Root Cause 3 (Compact Invalid Onshape STEPs — `~18–20` models):** `occt-wasm@5.18.6-sjcad.1` ALREADY exports `sew(shapeIds, tolerance)`, `healFace(id, tol)`, `healWire(id, tol)`, and `unifySameDomainWithin(id, linTol, angTol)` (verified live at `packages/kernel/src/adapter/occt-wasm-kernel.ts:7402`, `+0 B` WASM!), none of which are currently tried in `healImportedShape()` Stage 4 for compact (`faceCount <= 500`) invalid shapes!
- **Exact Zero-WASM-Churn Remediation (`occt-wasm-kernel.ts` + `replay-corpora-worker.mjs`):**
  1. Add optional `maxFacesForDeepHeal?: number` (default `2000`) to `HealImportedShapeOptions`: for huge assemblies (`faceCount > maxFacesForDeepHeal`), run Stage 1 `fixShape` only (skipping multi-pass `healSolid` timeout bombs) while keeping `P-13 = 0`.
  2. For compact invalid shapes (`faceCount <= 500`) that remain invalid after Stage 3, add **Stage 4** in `healImportedShape()`: `sew([b4], 1e-3)` -> `fixShape` (fixing disconnected Parasolid->STEP shell seams cleanly without altering valid shapes, `0 ms` on valid inputs, `P-13 = 0`).
  3. Add **Tiered Relative Deflection** in `replay-corpora-worker.mjs`: `faceCount <= 500 && diag <= 500 -> abs 0.05`; `faceCount <= 5000 -> rel 0.002`; `faceCount > 5000 -> rel 0.01, angDefl 0.8` (bounds triangle explosion on `15k–30k`-face assemblies while preserving exact `isValidShape` and non-empty watertight tessellation checks).
- **Expected `X-05` Lift:** **`+3 to +8` models (`97.1% -> ~97.4%–97.9%`)** and **`6 -> <= 2` crashes** (`Unverified — needs spike`).
- **Honest Upstream Ceiling:** `3` wireframe STEPs + any `70–204 MB` `wasm32` `BRepMesh` OOB/timeout models remain honestly reported as failing under `ADR 021` §7 — never excluded, never tolerance-weakened.

---

## 5. Golden Verification Strategy

| Pillar | Verification Suite / Gate | Exact Quantitative Pass Criteria |
| :--- | :--- | :--- |
| **Pillar 1 (`OR-18` Manual Sync)** | `packages/app/tests/manual-science-audit.test.ts` + `npm run manual:build` + `node scripts/check-bundle-size.mjs` | `55` unique `EQ-*` IDs (`platformVersion: "1.3.0"`), `100%` chapter citations, `100%` file & exported-symbol existence, byte-deterministic zero-CDN `dist/manual.html`, **`+0 B` `P-18` JS**. Live numerical assertions: `EQ-CORE-006` (`31`-row belt family CSV round-trip exact), `EQ-CORE-007` (`607` entries + `29` prefixes, longest-prefix resolution), `EQ-LEATH-007` (dissimilar $k_{\text{eff}}$ shift & `1.8%` buckle strain `<= 1e-12`), `EQ-LEATH-008` (trapezoidal/circular/parabolic *bombé* $\Delta W$ `<= 1e-12`), `EQ-LEATH-009` (`D1..D4` parity `<= 1e-12`), `EQ-LEATH-010` ($N_A \equiv N_B$, $\gcd(L,B)=1$, spiral radius `<= 1e-12`), `EQ-LEATH-011` (`DFM-L04` PVC/Kydex `FAIL` + `12` rules + `7` stitch rules), `EQ-ASSY-005` (`t=0` identity `0.000000 mm`, `t=1` exact translation + $R^T R = I$ `<= 1e-12`, canonical `AssemblyDocument` unchanged), `EQ-INT-006` ($S_i = 1/(1+\delta_i)$ `<= 1e-15`, expanding `S < 1`, $S^2$ double-compensation blocked), `EQ-INT-007` (`tonnageFactorTonsPerInchToLbfPerMm(1) === 2000/25.4`, `DFM-L04` `0` bytes, `.DST` `512 B` header + `<= 0.10 mm` drift), `EQ-INT-008` (`VM-LASER`/`3DP`/`DIE`/`PLT`/`DRO`/`DST` pass + tamper fail), `EQ-INT-009` (SHA-256 NIST vector `e3b0c442...` + `4` coupons), `EQ-CAM-007` (`VM-CNC-01..06` pass + tamper fail), `EQ-CAL-002` (`materials.compensationOverrides` `[0.5, 2.0]` bounds). |
| **Pillar 2 (`Q-04` & `Q-01`)** | `packages/kernel/tests/w11-group-q-tools.test.ts` + `npm run lint` + `.github/workflows/mutation.yml` | `LINT_GROUPS` length `5`, exact pairwise-disjoint union covering 100% of `eslint.config.mjs` files (`0` missed, `0` duplicated, `--max-warnings=0`), uncontended wall-clock `< 12 s` (`Unverified — needs spike`). StrykerJS `26` shards (`95` modules = `15` kernel + `80` Phase 2A), `0` missing files, `0` duplicate files across shards, `0` runtime errors, all `6` packages `>=` locked floors (upward-only). |
| **Pillar 3 (`F-02` & `X-05`)** | `packages/kernel/tests/bench-fusion-remediation.test.ts`, `step-healing.test.ts` + desktop `.corpus-cache/` replay | Offline unit tests for solitary one-way `Line3D` slit bridges (`Arc3D`/`Line3D` outer + `Circle3D` inner), Tarjan bridge-line multi-hole `Circle3D + Arc3D + Line3D` decomposition, `volRel <= 1e-8`, Stage 4 `sew()` healing, `maxFacesForDeepHeal` guard, tiered `tessellateRelative`, **`P-13 = 0`**, `0` corpus CAD files in Git, `0` PR CI network calls. Desktop replay proves real `F-02` & `X-05` lift without weakening `1e-5` / `>= 99%` / `0` crashes. |
| **Pillar 4 (`G-11` #2 Exploded Views)** | `packages/assembly/tests/exploded-view.test.ts`, `packages/app/tests/w14-exploded-view.test.ts`, `hover-help-coverage.test.ts`, `packages/app/e2e/w14-exploded-view.spec.ts`, Layer 2 **Script `17`** | `t=0` restores exact canonical `SE(3)` poses (`<= 1e-12 mm`), `t=1` achieves exact linear/radial displacements with `det(R)=+1`, **0 mutation** to canonical `AssemblyDocument` poses (AP242 STEP `A-07`, interference `A-05`, mass `A-06`, BOM byte-identical whether exploded or collapsed!), deterministic undo/redo, `E-04` `v1` save/load round-trip, `P-13 = 0`, `P-17 = 0`, `OR-14` `100%` static + live-DOM `hover-help-v1.json` coverage (`0` undocumented, `0` orphaned), **`P-18 <= 495,000 B`** (`3` `.js` assets, `+0 B` WASM, `dist/sw.js < 5,000 B`), and Layer 2 Script `17` (`0` `window.__*` hooks, `PROVED_FAIL` negative control, `01`–`16` goldens 100% untouched: `74/75` steps `0.0000%` drift and `09-01.png` bounded scrollbar-thumb-only diff `<= 0.0025 << 0.005`!). |

---

## 6. Risks, Unknowns & Proposed `ADR 026` Outline for John Adams (`@adams`)

### 6.1 Risks & `Unverified — needs spike` Register

| Item | Status | Impact | Mitigation / Spike Gate |
| :--- | :---: | :---: | :--- |
| **`Q-04` 5-Group ESLint Exact Wall-Clock (`~9.5–11.5 s < 12 s`)** | `Unverified — needs spike` | Low | Measure 3-run median uncontended wall-clock in Track A; if `kernel-and-scripts` (`108.9k` LOC) exceeds `11.5 s`, evaluate splitting `packages/kernel/tests` cleanly without altering `eslint.config.mjs` rules. |
| **`Q-01` 26-Shard CI Runtimes & Upward Floor Ratchet Headroom** | `Unverified — needs spike` | Medium | Run full `26`-shard StrykerJS in Stage Close; only ratchet package floors (`interchange`/`leather`/`cam`) strictly upward with `>= 1.5–2.0 pp` margin below verified Stage Close scores. |
| **Exact `F-02` Post-Fix Yield & `taper_angle` Sign Behavior on `29` Tapered Designs** | `Unverified — needs spike` | Medium | Execute a 5-minute read-only diagnostic spike at Track B Step 0 on the `115` failing `F-02` designs to log exact error buckets before finalizing `fusion-gallery-translator.ts` & `replay-corpora-worker.mjs`. |
| **Exact `X-05` Stage 4 `sew()` Healing Yield & Crash Reduction (`6 -> <= 2`)** | `Unverified — needs spike` | Medium | Execute a 5-minute read-only diagnostic spike at Track B Step 0 on the `29` failing ABC models; document remaining `3` wireframes and any irreducible `70–204 MB` `wasm32` OOB/timeout ceilings honestly. |
| **`P-18` Headroom (`492,729 B` Baseline, `7,271 B` Reserve)** | High Priority | High | Coordinate with `@hamilton` (`A10`) on exact byte budgets; run a lightweight `copyTable`/`uiSelectOptions` sync in Track D (`-1,200 to -2,000 B`) so Wave 14 finishes comfortably **`<= 495,000 B`** (`>= 5,000 B` reserve) without needing a heavy Stage 0 architecture wave! |

### 6.2 Proposed `ADR 026` Outline & Pairwise-Disjoint Wave 14 Topology (`@adams`)

Recommended **3-Phase Disjoint Wave 14 Topology** (no heavy Stage 0 needed if `@hamilton`'s `A10` confirms `<= +2,600 B` net fits under `495,000 B` with lightweight Track D `copyTable` refresh):

1. **Decision 1 — `OR-18` Platform & Science Manual `v1.3.0` Sync (`ADR 024` Compliance):** Lock `41 -> 55` `EQ-*` registry (`formula-registry.json`), `9`-chapter synchronization, `9` new Chapter 8 root-cause rows, and live quantitative assertions in `manual-science-audit.test.ts` (`+0 B` `P-18` JS).
2. **Decision 2 — `Q-04` `4 -> 5` ESLint Group Split & `Q-01` `19 -> 26` StrykerJS Shard Rebalance:** Lock `app-src` / `app-suites` split (`< 12 s` target, `489` files exact), `26`-shard balanced mutation matrix (`<= ~5,400` mutants/shard, `0` runtime errors), and upward-only locked floor policy.
3. **Decision 3 — Next-Tier `F-02`/`X-05` Zero-WASM-Churn Corpus Remediation:** Lock graph degree-1/Tarjan-bridge `Line3D` slit peeling + cycle extraction in `fusion-gallery-translator.ts`, face-count-bounded healing + Stage 4 `sew()` in `occt-wasm-kernel.ts`, tiered `tessellateRelative` in `replay-corpora-worker.mjs`, `P-13 = 0`, and honest upstream ceiling accounting (`0` tolerance weakening).
4. **Decision 4 — Parametric Assembly Exploded Views (`G-11` #2) Architecture:** Lock `ExplodedViewSpecV1` in `@sjcad/assembly/src/exploded-view.ts`, non-destructive canonical `SE(3)` pose immutability across STEP/interference/BOM/mass/`OR-15`, `EVALUATE_ASSEMBLY_EXPLODE` Worker RPC (`51 -> 52`), GPU `InstancedMesh` + `THREE.LineSegments` viewport update, `OR-14` `hover-help-v1.json` 100% coverage, Layer 2 Script `17`, and `P-18 <= 495,000 B` (`3` `.js` assets, `+0 B` WASM).
5. **Decision 5 — Pairwise-Disjoint Wave 14 Track Ownership (`A ∩ B ∩ C = ∅`) & Dual Sign-Off (`@jay` + `@hamilton` Brief `H10`):**
   - **Phase 14A (3 Parallel Pairwise-Disjoint Tracks off `v1.2.0` `main` `d2cb024`):**
     - **Track A (`W14-MANUAL-AND-CI-TOOLING`):** `docs/manual/**`, `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `packages/app/tests/manual-science-audit.test.ts` (`EQ-CORE-006..007`, `EQ-LEATH-007..011`, `EQ-INT-006..009`, `EQ-CAM-007`, `EQ-CAL-002`; `EQ-ASSY-005` wired in Phase 14B after Track C merges).
     - **Track B (`W14-CORPUS-REMEDIATION-V2`):** `packages/kernel/src/bench/fusion-gallery-translator.ts`, `packages/kernel/src/port/brep-kernel.ts`, `packages/kernel/src/adapter/occt-wasm-kernel.ts`, `packages/kernel/scripts/{replay-corpora-worker,replay-corpora}.mjs`, `packages/kernel/tests/{bench-fusion-remediation,step-healing}.test.ts` (`+0 B` WASM, `<= +300 B` `cad.worker`).
     - **Track C (`W14-EXPLODED-VIEWS-CORE`):** `packages/assembly/src/{exploded-view,assembly-schema,index}.ts`, `packages/assembly/stryker.config.json`, `packages/assembly/vitest.stryker.config.ts`, `packages/assembly/tests/exploded-view.test.ts` (`0` DOM/Three.js/OCCT; `>= 65%` mutation kill rate).
   - **Phase 14B (`W14-APP-INTEGRATION-AND-SCRIPT17`):** `packages/app/src/worker/{protocol,cad.worker,cad-client}.ts`, `packages/app/src/viewport/{assembly-renderer,viewport}.ts`, `packages/app/src/ui/assembly-panel.ts`, `packages/app/src/main.ts`, `packages/app/public/knowledge/{shop-catalogs,hover-help}-v1.json`, `packages/app/tests/{w14-exploded-view,manual-science-audit}.test.ts` (adding `EQ-ASSY-005` + `docs/manual/04` & `formula-registry.json` finalization), `packages/app/e2e/w14-exploded-view.spec.ts`, Layer 2 Script `17` (`PROVED_FAIL` + atomic golden commit), and final `26`-shard Stryker `assembly-core`/`assembly-mate-solver` activation (`P-18 <= 495,000 B`).
   - **Stage Close (`chore/wave-14-close` -> tag `v1.3.0`):** Full desktop `npm run verify`, `Q-04 < 12 s`, `Q-02`, `26`-shard `Q-01`, live 3-OS `E-02`, fresh desktop `X-03`/`F-02`/`X-05` replay, Layer 2 `01`–`17`, `npm run bench -- --check-regression` vs `v1.2.0` (`016d724`), uniform `1.2.0 -> 1.3.0` bump, and mandatory **Dual `@jay` + `@hamilton` Brief `H10` Sign-Off**.
