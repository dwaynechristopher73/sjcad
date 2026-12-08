# SJ Cad — Complete Platform & Science Manual (`v1.9.0`)

> **Purpose:** This manual is both the **authoritative operational reference** for every workbench, file workflow, and engineering subsystem in SJ Cad AND an **executable scientific accuracy ledger** documenting the exact mathematics, standards, assumptions, and code locations behind every calculation. When a physical part, export, or simulation needs verification or adjustment today or years from now, every formula here traces directly to its source implementation, calibration test, and automated CI check.

- **Platform Version:** `1.9.0`
- **Governing Architecture Decisions:** [ADR 024](../decisions/024-platform-science-manual-and-calculation-audit.md) (`OR-18`), [ADR 022](../decisions/022-wave-12-v1-1-architecture.md) (`OR-17`), [ADR 025](../decisions/025-wave-13-v1-2-architecture.md) (`OR-14`–`OR-16`), [ADR 026](../decisions/026-wave-14-v1-3-architecture.md) (`G-11` #2), [ADR 027](../decisions/027-wave-15-v1-4-architecture.md) (`G-11` #3), [ADR 028](../decisions/028-wave-16-v1-5-architecture.md) (`G-11` #4), [ADR 029](../decisions/029-wave-17-v1-6-architecture.md) (`D-02` / `G-08`), [ADR 030](../decisions/030-wave-18-v1-7-architecture.md) (`H-07` / `G-09`), [ADR 031](../decisions/031-wave-19-v1-8-architecture.md) (`D-02` Ph. 2), [ADR 032](../decisions/032-wave-20-v1-9-architecture.md) (`X-04` STEP AP242 PMI & `INFRA-WASM-3`), [NORTH-STAR.md](../architecture/NORTH-STAR.md), [MEASUREMENT-KIT.md](../architecture/MEASUREMENT-KIT.md)
- **Machine-Readable Formula Ledger:** [`docs/manual/formula-registry.json`](./formula-registry.json) (`65` canonical `EQ-*` equation families across all 7 workspace packages)
- **Executable CI Verification:** `packages/app/tests/manual-science-audit.test.ts` (runs automatically in `npm run test:unit` and `npm run verify`)
- **Offline Shop Edition (PWA):** Built automatically to `/manual.html` (`packages/app/dist/manual.html`) via `npm run manual:build` / `npm run build` and precached alongside all `5` `/knowledge/*-v1.json` packs by the offline Service Worker (`+0 B` added to the `P-18` JS bundle).

---

## Chapter Map

| Ch. | File | Scope & Key Formula Families |
| :---: | :--- | :--- |
| **00** | [`README.md`](./README.md) | Master index, provenance taxonomy, and how to use this manual for root-cause accuracy audits |
| **01** | [`01-platform-architecture-and-precision.md`](./01-platform-architecture-and-precision.md) | 7-package headless topology, 52 Web Worker RPCs, 5 SW-precached `/knowledge/*-v1.json` packs, WASM arena, precision profiles, exact unit conversions, parameter DAG, `DocumentConfigurationTable` (`OR-05`), persistence/FSA/PWA, PDQ (`EQ-CORE-001`..`EQ-CORE-006`) |
| **02** | [`02-workbench-and-3d-modeling.md`](./02-workbench-and-3d-modeling.md) | All 9 ribbon tabs, shortcuts, `OR-14` Universal Hover-Help, `mold_compensation` (`SOLID -> Mold Comp`, native anisotropic `gp_GTrsf`), **Direct Face Edit (`G-11` #4: Offset, Move, Rotate, Delete & Heal)**, 21-constraint 2D Dogleg/LM + sparse `LDL^T` solver, **3D Sketch & Spatial Guide Curves (`G-11` #3)**, NURBS fundamental forms & surface QA, persistent topology naming, B-Rep adapter (`EQ-CORE-007`, `EQ-BREP-001`..`EQ-BREP-002`, `EQ-SKETCH-001`..`EQ-SKETCH-003`, `EQ-SURF-001`..`EQ-SURF-002`) |
| **03** | [`03-leathercraft-and-surface-unrolling.md`](./03-leathercraft-and-surface-unrolling.md) | 4-tier `UnrollSrf`/`Squish` differential geometry, `SquishBack`, SPI/pricking-iron stitch lines, hide library, belts/wallets/straps/gussets/laminates, exact Minkowski NFP/IFP nesting, `OR-17` dissimilar-modulus multi-layer physics ($k_{\text{eff}}$, curved $\Delta L$, raised *bombé* $\Delta W$), `D1`–`D4` belt sizing, mating-seam parity $N_A \equiv N_B$, Turk's Head/spiral lace, `DFM-L01..L12` (`DFM-L04` PVC/Kydex CO₂ ban) & `DFM-ST-01..07` (`EQ-LEATH-001`..`EQ-LEATH-011`) |
| **04** | [`04-assemblies-machinery-and-sheet-metal.md`](./04-assemblies-machinery-and-sheet-metal.md) | `SO(3)/SE(3)` Lie algebra, 19-mate KKT active-set solver, Steiner inertia rollup, 3-stage B-Rep interference, non-destructive parametric exploded views (`G-11` #2), sheet-metal bend/hem/DFM math, ISO 68-1 threads, bearings, structural profiles (`EQ-ASSY-001`..`EQ-ASSY-005`, `EQ-SM-001`, `EQ-MACH-001`) |
| **05** | [`05-horology-gears-fits-and-kinematics.md`](./05-horology-gears-fits-and-kinematics.md) | ISO 53 involute & NIHS-20-02 epicycloidal/ogival watch gears, normative ISO 286 limits/fits, friction jewels, 1D/3D WC/RSS/`Cp`/`Cpk` tolerance stacks, gear trains, 3 escapements, 48-month perpetual calendar, VDA 4955 (`EQ-HORO-001`..`EQ-HORO-008`) |
| **06** | [`06-interchange-and-physical-manufacturing.md`](./06-interchange-and-physical-manufacturing.md) | 1:1 SVG/kerf, DXF R12/AC1015, HPGL `40 plu/mm`, drag/tangential knife kinematics, clicker-die 0-kerf & `20T`/`40T` tonnage bridge, tiled pass-through, HLR, **Dimensioned 2D Technical Drawings (`D-02` / `G-08`: sections, details, ISO 129-1 dims, title blocks, `A-07` BOM), `D-02` Phase 2 (ISO 1101 / ASME Y14.5 GD&T FCFs, Datum Triangles `[A][B][C]`, Bridgeport DRO Hole Tables, Multi-Sheet 1:1 PDF 1.4 `'SJ Cad 1.8.0'` & `'tiled-1to1'` registration crosshairs), ISO 10303-242 STEP AP242 Semantic PMI (`X-04` `MUST-MATCH`: 7 GD&T characteristics, `Ø`/`MMC`/`LMC`/`RFS`, isolated per-FCF datum precedence, `0.1 µm` horology precision, coexisting with `X-02` CAx-IF GVP v4.6)**, CAx-IF STEP, watertight STL/3MF, `OR-16` bidirectional material compensation $S=1/(1+\delta)$ & Double-Compensation Guard, `OR-17` 8-layer leather CAM & Tajima `.DST`, `OR-15` 2D/3DP/Die/Plotter/DRO/DST offline verifiers, FIPS-180-4 SHA-256 certificates, Saturn 4 Ultra `0.019 mm`, & `4` calibration coupons (`EQ-INT-001`..`EQ-INT-014`) |
| **07** | [`07-cam-toolpaths-simulation-and-posts.md`](./07-cam-toolpaths-simulation-and-posts.md) | Feeds/speeds, 2.5D adaptive engagement & helical ramping, 3-axis hybrid drop-cutter & scallop height, 5-axis trunnion FK/IK & swarf/surface, Z-Map & Tri-Dexel collision, 8 milling post dialects, independent `C-07` back-plot, `OR-15` `VM-CNC-01..06` offline CNC verifier & Stage B `+50.00 mm` air-cut banner, **2-Axis Turning & Swiss-Type Lathe CAM (`H-07` / `G-09`: `G96`/`G50` CSS, ISO 1832 TNR, constant-chip-area `G76`/`G32` threading, Swiss Z-zones, 3 lathe dialects + independent XZ FK back-plot)** (`EQ-CAM-001`..`EQ-CAM-009`) |
| **08** | [`08-calibration-accuracy-audit-and-diagnostics.md`](./08-calibration-accuracy-audit-and-diagnostics.md) | Measurement Kit Tests 1–6 equations & safety gates, `OR-16` `materials.compensationOverrides` (`[0.50, 2.00]`), Master **"Why Is My Physical Part Off?"** Root-Cause Playbook (`34` symptoms), Executable Audit workflow (`65` `EQ-*`), `83/25/4` Scorecard (`109/112` measured, `X-04` promoted `MUST-MATCH`) & `95`-shard `Q-01` governance (`EQ-CAL-001`..`EQ-CAL-002`) |

---

## Provenance Legend (Knowing Why a Number Is What It Is)

Every calculation in SJ Cad carries one of four explicit provenance tags in `formula-registry.json` and throughout the chapters:

| Provenance Tag | Engineering Meaning | When & How It May Change |
| :--- | :--- | :--- |
| **`exact-analytical`** | Closed-form mathematics, kinematics, or exact SI definition (e.g., `1 in = 25.4 mm`, Rodrigues `expSO3`, Steiner parallel-axis inertia) | Never weakened or approximated casually; any fix requires mathematical proof + regression test |
| **`normative`** | Published engineering standard table or governing equation (`ISO 286-1:2010`, `ISO 53`, `ISO 68-1`, `VDA 4955`, `ISO 10303-21 CAx-IF`) | Must cite the exact standard edition/clause |
| **`empirical-calibrated`** | Physical manufacturing model driven by shop measurements (`ShopCalibrationProfileV1`, Measurement Kit Tests 1–6: laser kerf, casting shrink, leather stretch, press-brake K-factor, CNC coupon) | Adjust via `INSPECT -> Shop Calibration` (zero code edits); model changes require re-verification |
| **`reference-default`** | Transparent starter approximation shipped until replaced by owner shop tests or licensed normative tables (`NIHS_20_02_CLASSICAL_REFERENCE`, starter CNC feeds/speeds, reference alloy K-factors, `0.010 mm` default jewel press-fit) | Explicitly badged amber in UI until replaced by measured data or licensed standard table |

---

## Quick Workflow: Auditing a Discrepancy

1. **Locate the symptom** in [Chapter 8 — Master "Why Is My Physical Part Off?" Playbook](./08-calibration-accuracy-audit-and-diagnostics.md#2-master-why-is-my-physical-part-off-diagnostic-matrix).
2. **Jump to the governing `EQ-*` ID** in Chapters 1–7 to inspect the exact equation, sign convention, assumptions, and provenance tag.
3. **Decide whether it is a Calibration Input vs. Code Defect:**
   - If the formula is `empirical-calibrated` or `reference-default`, re-run the linked Measurement Kit Test (Tests 1–6) and update `INSPECT -> Shop Calibration` — zero code changes required.
   - If the live computation disagrees with the documented `exact-analytical` or `normative` formula, inspect the linked `sourceFiles` + `exportedSymbols`, add a failing regression case to `packages/app/tests/manual-science-audit.test.ts` (and the package's unit test suite), fix the math, and re-run `npm run verify`.
4. **Rebuild Offline Edition:** Run `npm run manual:build` (or `npm run build`) to regenerate `packages/app/dist/manual.html` and precache it for offline shop use at `http://127.0.0.1:4173/manual.html`.
