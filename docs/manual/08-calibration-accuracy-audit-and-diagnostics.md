# Chapter 8 — Shop Calibration (Tests 1–6), Accuracy Audit & Root-Cause Playbook

This chapter turns the SJ Cad Manual into a **living engineering accuracy tool**. Whenever a real part comes off your laser, press brake, casting flask, clicker press, leather bench, or CNC mill slightly off nominal — today or years from now — use the calibration formulas, Master Diagnostic Matrix, and Executable Science Audit below to identify **exact root cause** without guessing or weakening tolerances.

---

## 1. Shop Calibration Profile & Measurement Kit Math (`EQ-CAL-001`)

- **Provenance:** `empirical-calibrated` (`MEASUREMENT-KIT.md`, `ShopCalibrationProfileV1`)
- **Source:** `packages/app/src/persistence/shop-calibration-store.ts` (`SHOP_CALIBRATION_SCHEMA_VERSION = '1.0.0'`, `createDefaultShopCalibrationProfile`, `validateShopCalibrationProfile`, `getShopCalibrationDomainStatuses`, `getOwnerCalibratedAlloyKFactor`)

Every domain starts transparently badged amber (`reference-default`) and flips independently to green (`owner-calibrated`) in **`INSPECT -> Shop Calibration`** as you enter real measurements. Calibration profiles persist locally in canonical `mm` (`localStorage` shadow + IndexedDB `sjcad-shop-calibration-v1`), export/import as deterministic JSON (`sjcad-shop-calibration.json`), and **never leak timestamps** into deterministic manufacturing exports (`K-08`).

| Test | Domain | Specimen & Instrument | Exact Calibration Equations | Validation / Pass Gate |
| :---: | :--- | :--- | :--- | :--- |
| **Test 1** | **Laser Kerf** | `3×` `50.00 × 50.00 mm` plug ($P$) & cutout ($H$) cut at `0.00 mm` kerf (`0.01 mm` caliper) | $K_x = (H_x - P_x)/2$, $K_y = (H_y - P_y)/2$, $K_{\text{avg}} = \text{mean}$, CAD offset $= K_{\text{avg}}/2$ | `kerfMm in (0, 2.0] mm`; check $\|K_x - K_y\| \le 0.04\text{ mm}$ for beam/belt squareness |
| **Test 2** | **Casting Scale** | `2×` stepped `50.00 × 12.00 mm` bar (`Ø6.00` bore, `2°` draft) resin-printed & cast (`0.001–0.01 mm` mic) | $\text{Total shrink \%} = \frac{L_{\text{cad}} - L_{\text{metal}}}{L_{\text{cad}}} \times 100$, $S_{\text{total}} = \dfrac{L_{\text{cad}}}{L_{\text{metal}}}$ | `sTotal in [0.5, 2.0]`, `xyPixelUm in (0, 500]`; chord export `<= 0.005 mm` |
| **Test 3** | **Leather Working Stretch** | `25 × 250 mm` strips (`G_0 = 150.00 mm`) at `0°` & `90°` under `5 / 10 / 20 kg` for `60 s` | $\text{Stretch \%} = \frac{G_{\text{load}} - G_0}{G_0}\times 100$, $\text{Set \%} = \frac{G_{\text{set}} - G_0}{G_0}\times 100$ | `stretchAlongPct, stretchAcrossPct in [0, 50]` |
| **Test 4** | **Wet-Molding Limit** | `150 × 150 mm` veg-tan swatch with `10.00 mm` grid formed over buck (`5×` loupe) | $\text{Safe \%} = \frac{d_{\max} - d_0}{d_0}\times 100$, $\text{Thinning \%} = \frac{t_0 - t_{\min}}{t_0}\times 100$ | `wetMoldSafeLimitPct in (0, 80]` (sets `Squish` heatmap limits) |
| **Test 5** | **Sheet-Metal K-Factor** | `3×` `100.00 × 40.00 mm` blanks air-bent to `90.0° ± 0.5°` (caliper, radius gauges, protractor) | $\text{BD} = L_1 + L_2 - L_{\text{flat}}$, $\text{BA} = 2(R_{\text{in}} + T) - \text{BD}$, $K = \dfrac{\text{BA}/(\pi/2) - R_{\text{in}}}{T}$ | `kFactor in (0.05, 0.95]` (`0.30–0.50` air-bend sanity) |
| **Test 6** | **CNC Air-Cut & Al 6061 Coupon** | `65×65×15 mm` 6061-T6 billet: `50.00×50.00 mm` boss (`R3`) + `Ø20.00 mm` bore (`0.001 mm` mic/bore gauge) | $\text{Err}_{\text{boss}} = B - 50$, $\text{Err}_{\text{bore}} = D - 20$, $\text{ToolDiaErr} = \frac{\text{Err}_{\text{boss}} - \text{Err}_{\text{bore}}}{2}$ | **Hard Safety Gate:** `airCutVerified === true` AND `max(\|Boss\|, \|Bore\|) <= 0.05 mm` required to unlock `owner-calibrated` CNC status |

---

## 2. Master "Why Is My Physical Part Off?" Diagnostic Matrix

When a real shop measurement disagrees with your CAD nominal, trace the symptom directly to its governing equation, provenance, and safe corrective action:

| Physical Symptom | Most Likely Root Cause(s) | Governing Formula(s) | Provenance | Exact Place to Check / Adjust |
| :--- | :--- | :--- | :--- | :--- |
| **Laser-cut outer profile is undersized AND holes are oversized by equal amount** | Uncalibrated or too-small kerf width (`0.14 mm` default vs actual beam width), or wrong `cut` vs `score` layer | `EQ-INT-001`, `EQ-CAL-001` | `empirical-calibrated` | Re-run **Test 1** (`K = (H - P)/2`), update `INSPECT -> Shop Calibration -> Laser Kerf`, verify `applyKerfCompensation` enabled on `cut` layer |
| **Laser-cut square is rectangular ($X \neq Y$ by `> 0.04 mm`)** | Elliptical laser beam or X/Y belt step calibration on physical machine (not a CAD math bug) | `EQ-CAL-001` | `empirical-calibrated` | Compare $\|K_x - K_y\|$ in Test 1; check SVG `viewBox` (`mm`, `0` transforms) in `svg-exporter.ts`; calibrate laser steps/mm |
| **Drag-knife corners are rounded, torn, or undercut** | Incorrect `bladeOffsetMm` ($r_b$), curve radius $R < 1.5 r_b$, or missing corner overcut | `EQ-INT-003` | `exact-analytical` | Measure true blade tip offset $r_b$, inspect `DRAG_KNIFE_TIGHT_RADIUS` warning, verify `simulateDragKnifeTip` error `<= 0.05 mm` (`C-10`) |
| **Cast metal buckle/case comes out `1–3%` too small** | Exported at `1.0×` nominal or uncalibrated alloy shrink factor (`reference-default`) | `EQ-INT-005`, `EQ-CAL-001` | `empirical-calibrated` | Run **Test 2** (`S_total = L_cad / L_metal`), update alloy `sTotal` in `Shop Calibration -> Casting`, re-export STL/3MF |
| **Cast part shows stair-stepping or facets on curves** | Coarse tessellation chord tolerance or resin XY pixel mismatch | `EQ-CORE-005`, `EQ-INT-005` | `exact-analytical` | Export STL/3MF with `elegoo-saturn-4-ultra` (`0.005 mm`) or `casting-pattern-default` (`0.008 mm`) chord preset |
| **Wet-molded leather pattern is tight/short or splits at corners** | Uncalibrated stretch limit or overly stiff ARAP preset; surface has high Gaussian curvature without dart relief | `EQ-LEATH-001`, `EQ-LEATH-003` | `empirical-calibrated` | Run **Tests 3 & 4**, check `Squish` heatmap `maxLinearStretchPct` / `invertedTriangleCount === 0`, enable automatic dart relief or adjust `leather-vegtan` weights |
| **Sheet-metal bent flange is off by `0.3–1.5 mm`** | Press-brake V-die width produced different inside radius $R_{\text{in}}$ or neutral-axis $K$ than `reference-default` (`0.40`/`0.44`/`0.45`) | `EQ-SM-001`, `EQ-CAL-001` | `empirical-calibrated` | Run **Test 5** on exact alloy + V-die; enter measured $K$ in `Machinery -> K-Factor Override` (`mach-sm-kfactor-override`) or `Shop Calibration` |
| **Watch gear tooth tips fail import in external CAM/CAD** | VDA 4955 receiver rejects micro-edges `< 0.020 mm` (normal on `m = 0.05 mm` wheels) | `EQ-CORE-004`, `EQ-HORO-008` | `normative` | Check `analyzeVda4955SubThresholdFeatures` (`H-06`) advisory; use `horology` profile (`1e-4 mm` B-Rep) and check receiver import tolerance |
| **Epicycloidal watch gear pair binds or has excess shake** | Using `NIHS_20_02_CLASSICAL_REFERENCE` approximation instead of licensed normative table, or wrong depthing $\Delta a$ | `EQ-HORO-002`, `EQ-HORO-006` | `reference-default` | Verify `normativelyVerified` flag; register licensed `NIHSG-20-30` / `AFNOR NF S80-525` table via `registerWatchGearProfileTable()`, run 12-step `HG-2` mesh cycle check |
| **Jewel won't press in or falls out of mainplate** | Reamed hole off target or `0.010 mm` default interference differs from ruby OD / plate brass hardness | `EQ-HORO-004`, `EQ-HORO-005` | `reference-default` | Check `evaluateJewelBearingFit` sideshake (`0.005–0.015 mm`) & endshake (`0.010–0.030 mm`); calibrate `jewelPressFitInterferenceMm` in `[0.002, 0.050] mm` |
| **CNC boss is oversized AND bore is undersized by same amount** | Endmill actual diameter is smaller than nominal (`D_actual < D_nom`) or tool deflection | `EQ-CAM-001`, `EQ-CAL-001` | `empirical-calibrated` | Compute $\text{ToolDiaErr} = (\text{Err}_{\text{boss}} - \text{Err}_{\text{bore}})/2$ from **Test 6**; measure actual endmill diameter & check `C-07` back-plot |
| **CNC part is scaled by `25.4×` or `1/25.4×`** | Controller modal (`G21`/`G20`) mismatch with posted units | `EQ-CORE-001`, `EQ-CAM-006` | `normative` | Check explicit **CAM Tab 3** `G21 mm` / `G20 in` switch (independent of viewport unit) and verify `C-07` `hasExplicitUnitLock === true` |
| **3D assembly mates fail to converge or show false clash** | Over-constrained/conflicting mates or intentional tangent contact confused with clash | `EQ-ASSY-002`, `EQ-ASSY-004` | `exact-analytical` | Inspect solver IIS `conflictingMateIds` / `redundantMateIds`; verify clash uses `checkAssemblyInterference` (`V_overlap > V_thresh`, `0` false tangent clashes) |

---

## 3. Executable Science Audit & Change-Control Protocol

To guarantee that **this manual never drifts away from the live code**, SJ Cad enforces an automated two-part audit on every `npm run verify` and GitHub Actions CI run:

1. **Formula Registry (`docs/manual/formula-registry.json`):** Stores all `41` canonical `EQ-*` records with their chapter file, provenance tag, formula string, tolerances, `sourceFiles`, `exportedSymbols`, `verificationTests`, `benchmarkIds`, and `calibrationTests`.
2. **Executable Vitest Science Audit (`packages/app/tests/manual-science-audit.test.ts`):**
   - **Structural & Traceability Integrity:** Verifies every `EQ-*` ID is unique, carries a valid provenance tag, is cited verbatim in its chapter Markdown file, references existing `sourceFiles` and `verificationTests`, and that every listed `exportedSymbols` identifier is actually exported from its TypeScript source file.
   - **Live Numerical Execution:** Imports the live workspace packages (`@sjcad/kernel`, `@sjcad/leather`, `@sjcad/interchange`, `@sjcad/assembly`, `@sjcad/horology`, `@sjcad/cam`, `@sjcad/app`) and executes quantitative numerical proofs against the exact documented equations (unit round-trips `<= 1e-12 mm`, precision profile invariants, parameter dimensional algebra, sketch solver convergence, NURBS sphere/cylinder curvature `K, H`, analytic cylinder/cone unrolling, stitch SPI `25.4/spi`, `SE(3)` `exp`/`log` round-trip, Steiner parallel-axis inertia, sheet-metal `OSSB`/`BA`/`BD`/`K`, ISO 68-1 thread geometry, ISO 53 involute & inverse involute, normative ISO 286 `H7/g6` & `H7/p6` & `K7`, tolerance stack `WC`/`RSS`/`Cp`/`Cpk`, `HG-3` `18,000 A/h` beat rate, SVG kerf coupon & half-kerf offset, HPGL `40 plu/mm`, drag-knife arc radius, CAM feeds/speeds, adaptive engagement, scallop height, 5-axis trunnion FK/IK round-trip, and Test 6 CNC safety gate rejection).

### Offline Shop Manual Commands
- **Build Standalone Offline HTML Manual (`packages/app/dist/manual.html`):**
  ```bash
  npm run manual:build
  ```
- **Run Executable Science Audit:**
  ```bash
  npm run manual:audit
  ```
- **Open Offline in Browser (after `npm run build` + `npm run start`):**
  Visit `http://127.0.0.1:4173/manual.html` — precached by SJ Cad's offline Service Worker (`sw.js`) for 100% network-free shop reference with instant search across all chapters and `EQ-*` formulas (`+0 B` added to the `P-18` JS bundle).

### Governance Rule for Future Code Adjustments (ADR 024)
Whenever a future feature, bug fix, or shop calibration requires modifying a formula, tolerance, standard table, or physical conversion constant:
1. Update the equation, provenance, and rationale in `docs/manual/formula-registry.json` and the owning chapter so the Git history permanently records **why** the adjustment was made.
2. Add or update the corresponding numerical assertion in `packages/app/tests/manual-science-audit.test.ts` (never weaken existing tolerances).
3. Pass full `npm run verify` (`@jay` QA gate) and `@hamilton` Metrology & Conversion certification before merge.
