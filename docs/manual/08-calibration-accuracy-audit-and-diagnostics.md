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

### Bidirectional Material Compensation Calibration Overrides (`EQ-CAL-002`, `OR-16`)
- **Provenance:** `empirical-calibrated` (`ADR 025` §4, `OR-16`, `X-09`, `X-10`)
- **Source:** `packages/app/src/persistence/shop-calibration-store.ts` (`resolveMaterialCalibrationOverride`, `validateShopCalibrationProfile`, `serializeShopCalibrationProfile`, `parseShopCalibrationProfileJson`)
- **Calibration Bounds & Legacy Bridge:** `ShopCalibrationProfileV1.materials.compensationOverrides` stores end-to-end measured scale factors $S_{\text{total}} = L_{\text{cad}} / L_{\text{measured}}$ as either an isotropic scalar or an anisotropic triple `[sx, sy, sz]`, strictly validated to **`[0.50, 2.00]`** per axis (rejecting non-finite, `<= 0`, `< 0.50`, or `> 2.00` overrides). When no entry exists under `materials.compensationOverrides[id]`, `resolveMaterialCalibrationOverride` seamlessly bridges legacy Test 2 `casting.alloyScaleFactors` overrides while preserving exact `owner-calibrated` vs `reference-default` provenance.

---

## 2. Master "Why Is My Physical Part Off?" Diagnostic Matrix

When a real shop measurement disagrees with your CAD nominal, trace the symptom directly to its governing equation, provenance, and safe corrective action:

| Physical Symptom | Most Likely Root Cause(s) | Governing Formula(s) | Provenance | Exact Place to Check / Adjust |
| :--- | :--- | :--- | :--- | :--- |
| **Laser-cut outer profile is undersized AND holes are oversized by equal amount** | Uncalibrated or too-small kerf width (`0.14 mm` default vs actual beam width), or wrong `cut` vs `score` layer | `EQ-INT-001`, `EQ-CAL-001` | `empirical-calibrated` | Re-run **Test 1** (`K = (H - P)/2`), update `INSPECT -> Shop Calibration -> Laser Kerf`, verify `applyKerfCompensation` enabled on `cut` layer |
| **Laser-cut square is rectangular ($X \neq Y$ by `> 0.04 mm`)** | Elliptical laser beam or X/Y belt step calibration on physical machine (not a CAD math bug) | `EQ-CAL-001` | `empirical-calibrated` | Compare $\|K_x - K_y\|$ in Test 1; check SVG `viewBox` (`mm`, `0` transforms) in `svg-exporter.ts`; calibrate laser steps/mm |
| **Drag-knife corners are rounded, torn, or undercut** | Incorrect `bladeOffsetMm` ($r_b$), curve radius $R < 1.5 r_b$, or missing corner overcut | `EQ-INT-003` | `exact-analytical` | Measure true blade tip offset $r_b$, inspect `DRAG_KNIFE_TIGHT_RADIUS` warning, verify `simulateDragKnifeTip` error `<= 0.05 mm` (`C-10`) |
| **Cast metal buckle/case comes out `1–3%` too small** | Exported at `1.0×` nominal or uncalibrated alloy shrink factor (`reference-default`) | `EQ-INT-005`, `EQ-INT-006`, `EQ-CAL-001` | `empirical-calibrated` | Run **Test 2** (`S_total = L_cad / L_metal`), update alloy `sTotal` in `Shop Calibration -> Casting` or `materials.compensationOverrides`, re-export STL/3MF |
| **Cast part shows stair-stepping or facets on curves** | Coarse tessellation chord tolerance or resin XY pixel mismatch | `EQ-CORE-005`, `EQ-INT-005` | `exact-analytical` | Export STL/3MF with `elegoo-saturn-4-ultra` (`0.005 mm`) or `casting-pattern-default` (`0.008 mm`) chord preset |
| **Wet-molded leather pattern is tight/short or splits at corners** | Uncalibrated stretch limit or overly stiff ARAP preset; surface has high Gaussian curvature without dart relief | `EQ-LEATH-001`, `EQ-LEATH-003` | `empirical-calibrated` | Run **Tests 3 & 4**, check `Squish` heatmap `maxLinearStretchPct` / `invertedTriangleCount === 0`, enable automatic dart relief or adjust `leather-vegtan` weights |
| **Sheet-metal bent flange is off by `0.3–1.5 mm`** | Press-brake V-die width produced different inside radius $R_{\text{in}}$ or neutral-axis $K$ than `reference-default` (`0.40`/`0.44`/`0.45`) | `EQ-SM-001`, `EQ-CAL-001` | `empirical-calibrated` | Run **Test 5** on exact alloy + V-die; enter measured $K$ in `Machinery -> K-Factor Override` (`mach-sm-kfactor-override`) or `Shop Calibration` |
| **Watch gear tooth tips fail import in external CAM/CAD** | VDA 4955 receiver rejects micro-edges `< 0.020 mm` (normal on `m = 0.05 mm` wheels) | `EQ-CORE-004`, `EQ-HORO-008` | `normative` | Check `analyzeVda4955SubThresholdFeatures` (`H-06`) advisory; use `horology` profile (`1e-4 mm` B-Rep) and check receiver import tolerance |
| **Epicycloidal watch gear pair binds or has excess shake** | Using `NIHS_20_02_CLASSICAL_REFERENCE` approximation instead of licensed normative table, or wrong depthing $\Delta a$ | `EQ-HORO-002`, `EQ-HORO-006` | `reference-default` | Verify `normativelyVerified` flag; register licensed `NIHSG-20-30` / `AFNOR NF S80-525` table via `registerWatchGearProfileTable()`, run 12-step `HG-2` mesh cycle check |
| **Jewel won't press in or falls out of mainplate** | Reamed hole off target or `0.010 mm` default interference differs from ruby OD / plate brass hardness | `EQ-HORO-004`, `EQ-HORO-005` | `reference-default` | Check `evaluateJewelBearingFit` sideshake (`0.005–0.015 mm`) & endshake (`0.010–0.030 mm`); calibrate `jewelPressFitInterferenceMm` in `[0.002, 0.050] mm` |
| **CNC boss is oversized AND bore is undersized by same amount** | Endmill actual diameter is smaller than nominal (`D_actual < D_nom`) or tool deflection | `EQ-CAM-001`, `EQ-CAL-001` | `empirical-calibrated` | Compute $\text{ToolDiaErr} = (\text{Err}_{\text{boss}} - \text{Err}_{\text{bore}})/2$ from **Test 6**; measure actual endmill diameter & check `C-07` back-plot |
| **CNC part is scaled by `25.4×` or `1/25.4×`** | Controller modal (`G21`/`G20`) mismatch with posted units | `EQ-CORE-001`, `EQ-CAM-006` | `normative` | Check explicit **CAM Tab 3** `G21 mm` / `G20 in` switch (independent of viewport unit) and verify `C-07` `hasExplicitUnitLock === true` |
| **3D assembly mates fail to converge or show false clash** | Over-constrained/conflicting mates or intentional tangent contact confused with clash | `EQ-ASSY-002`, `EQ-ASSY-004` | `exact-analytical` | Inspect solver IIS `conflictingMateIds` / `redundantMateIds`; verify clash uses `checkAssemblyInterference` (`V_overlap > V_thresh`, `0` false tangent clashes) |
| **Expanding material (plaster / investment / bismuth) came out oversized** | Applied shrinkage scaling ($S > 1$) or `1:1` nominal instead of reciprocal expansion compensation ($S = 1/(1+\delta) < 1$) | `EQ-INT-006`, `EQ-CAL-002` | `exact-analytical` | Select expanding material preset (e.g., Bismuth `+1.10%` $\to S \approx 0.9891\times$, Investment Plaster) verifying `actionLabel === 'Scale DOWN (Expansion)'` (`S < 1`) |
| **Cast or molded part came out `$S^2$` double-scaled** | Stacked Mode A export compensation on top of an active Mode B `mold_compensation` Feature Tree node | `EQ-INT-006` | `exact-analytical` | Keep Double-Compensation Guard enabled (`doubleCompensationBlocked: true`, Mode A locked to `[1, 1, 1]`) whenever an active `mold_compensation` feature exists |
| **Anisotropic polymer or composite rejected on STEP / Mode B** | `occt-wasm` `gp_Trsf::SetValues` coerces non-uniform scales to isotropic $\sqrt[3]{\det}$, triggering `ANISOTROPIC_BREP_UNSUPPORTED` | `EQ-INT-006` | `exact-analytical` | Export via Mode A `STL`/`3MF`/`SVG`/`DXF` which applies exact per-axis `[sx, sy, sz]` natively (`<= 1e-4 mm`), never averaging axes |
| **Laminated belt or strap ripples/buckles on inside bend** | Flat-glued stack exceeds `1.8%` inner compressive strain (`\|innerCompressiveStrain\| > 0.018`) | `EQ-LEATH-007` | `exact-analytical` | Inspect `computeCurvedLaminationKinematics` ($k_{\text{eff}}$, $\Delta L_{\text{face}}$, $\Delta L_{\text{liner}}$); glue over a curved mandrel or add an unglued `dry-hinge` slip zone |
| **Raised *bombé* strap face pulls narrow past stitch line** | Missing transverse crown drape expansion $\Delta W$ for trapezoidal, circular, or parabolic core filler | `EQ-LEATH-008` | `exact-analytical` | Apply `computeBombeDrapeExpansion` $\Delta W$ to face cut blank before laying out stitch margin (`DFM-ST-04 >= 3.0 mm`) |
| **Mated leather panels end with misaligned final stitch hole** | Independent pitch rounding on unequal arc lengths $L_A \neq L_B$ yielded $N_A \neq N_B$ | `EQ-LEATH-010` | `exact-analytical` | Route mating edges through `solveMatingSeamParity` enforcing exact integer parity $N_A \equiv N_B$ across both panels |
| **CO₂ laser export blocked with `0` bytes emitted** | Hard `DFM-L04` toxic fume interlock tripped by chlorinated/fluorinated/epoxy/urethane ply (`PVC`, `Kydex`, `FKM`, `ePTFE`, `G10`, `Poron`) | `EQ-LEATH-011`, `EQ-INT-007` | `normative` | Switch process to `clicker-die`, `knife-plotter`, or `cnc-router` (never laser-cut banned materials); for `chrome-tan`, confirm HEPA + activated-carbon fume extraction |
| **Juki / Brother `.DST` embroidery pattern drifts off leather stitch line** | Quantization drift exceeded `0.10 mm` or stitch points lacked balanced-ternary error diffusion | `EQ-INT-007`, `EQ-INT-008` | `normative` | Export via `exportTajimaDst` (`512 B` header, `10 units/mm`, `0x00 0x00 0xF3` EOF) and verify `VM-DST-01` (`<= 0.10 mm` cumulative drift) |
| **Offline Virtual Machine Verifier flags `FAIL` or `WARN`** | Dimension, kerf, manifold, flask clearance (`>= 10 mm`), tip/axis (`VM-CNC`), or uncalibrated Stage B `+50 mm` air-cut gate triggered | `EQ-INT-008`, `EQ-INT-009`, `EQ-CAM-007` | `exact-analytical` | Inspect exact `VM-LASER`/`VM-3DP`/`VM-CNC`/`VM-DIE`/`VM-PLT`/`VM-DRO`/`VM-DST` check rows, print 1:1 overlay SVG (`50/100 mm` bars), or run 1 of 4 calibration coupons |

---

## 3. Executable Science Audit & Change-Control Protocol

To guarantee that **this manual never drifts away from the live code**, SJ Cad enforces an automated two-part audit on every `npm run verify` and GitHub Actions CI run:

1. **Formula Registry (`docs/manual/formula-registry.json`):** Stores all `55` canonical `EQ-*` records (`platformVersion: "1.3.0"`) with their chapter file, provenance tag, formula string, tolerances, `sourceFiles`, `exportedSymbols`, `verificationTests`, `benchmarkIds`, and `calibrationTests`.
2. **Executable Vitest Science Audit (`packages/app/tests/manual-science-audit.test.ts`):**
   - **Structural & Traceability Integrity:** Verifies every `EQ-*` ID is unique, carries a valid provenance tag, is cited verbatim in its chapter Markdown file, references existing `sourceFiles` and `verificationTests`, and that every listed `exportedSymbols` identifier is actually exported from its TypeScript source file.
   - **Live Numerical Execution:** Imports the live workspace packages (`@sjcad/kernel`, `@sjcad/leather`, `@sjcad/interchange`, `@sjcad/assembly`, `@sjcad/horology`, `@sjcad/cam`, `@sjcad/app`) and executes quantitative numerical proofs against all `55` documented equation families — including Wave 10–14 `DocumentConfigurationTable` (`31`-row CSV round-trip), `OR-14` Hover-Help resolution & modality guards, `OR-17` multi-layer leather physics ($k_{\text{eff}}$, `1.8%` buckle strain, *bombé* $\Delta W$, `D1`–`D4` belt datums, $N_A \equiv N_B$, Turk's Head $\gcd=1$, spiral lace disc, `DFM-L01` `2.0 mm` vs `DFM-ST-04` `3.0 mm`, `DFM-L04` zero-byte PVC/Kydex refusal + chrome-tan HEPA, clicker `2000/25.4` tonnage parity, `.DST <= 0.10 mm`), `OR-16` reciprocal compensation $S = 1/(1+\delta)$ (`<= 1e-12` rel, shrink `S>1` / expand `S<1` / stable `S=1`, $S^2$ Double-Compensation Guard, `ANISOTROPIC_BREP_UNSUPPORTED`, `materials.compensationOverrides`), `OR-15` Offline Virtual Machine Verifiers (`VM-LASER`/`VM-3DP`/`VM-CNC`/`VM-DIE`/`VM-PLT`/`VM-DRO`/`VM-DST`, Saturn 4 Ultra `0.019 mm`, honest `virtual-reference-default` provenance, Stage B `+50.00 mm` air-cut banner, NIST SHA-256 `e3b0c442...`, and `4` calibration coupons), and `G-11` #2 Non-Destructive Parametric Assembly Exploded Views (`EQ-ASSY-005`: exact $t=0$ identity, linear/radial kinematics `<= 1e-12 mm`, and `0.000000` canonical `SE(3)` / `A-06` / `A-07` leakage at $t=1$).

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
