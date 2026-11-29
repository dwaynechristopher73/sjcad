# SJ Cad — Complete Platform & Science Manual (`v1.0.0-rc.1`)

> **Purpose:** This manual is both the **authoritative operational reference** for every workbench, file workflow, and engineering subsystem in SJ Cad AND an **executable scientific accuracy ledger** documenting the exact mathematics, standards, assumptions, and code locations behind every calculation. When a physical part, export, or simulation needs verification or adjustment today or years from now, every formula here traces directly to its source implementation, calibration test, and automated CI check.

- **Platform Version:** `1.0.0-rc.1`
- **Governing Architecture Decisions:** [ADR 021](../decisions/021-platform-science-manual-and-calculation-audit.md) (`OR-15`), [NORTH-STAR.md](../architecture/NORTH-STAR.md), [MEASUREMENT-KIT.md](../architecture/MEASUREMENT-KIT.md)
- **Machine-Readable Formula Ledger:** [`docs/manual/formula-registry.json`](./formula-registry.json) (`41` canonical `EQ-*` equation families across all 7 workspace packages)
- **Executable CI Verification:** `packages/app/tests/manual-science-audit.test.ts` (runs automatically in `npm run test:unit` and `npm run verify`)
- **Offline Shop Edition (PWA):** Built automatically to `/manual.html` (`packages/app/dist/manual.html`) via `npm run manual:build` / `npm run build` and precached by the offline Service Worker (`+0 B` added to the `P-18` JS bundle).

---

## Chapter Map

| Ch. | File | Scope & Key Formula Families |
| :---: | :--- | :--- |
| **00** | [`README.md`](./README.md) | Master index, provenance taxonomy, and how to use this manual for root-cause accuracy audits |
| **01** | [`01-platform-architecture-and-precision.md`](./01-platform-architecture-and-precision.md) | 7-package headless topology, 45 Web Worker RPCs, WASM arena, precision profiles, exact unit conversions, parameter DAG, persistence/FSA/PWA, PDQ (`EQ-CORE-001`..`EQ-CORE-005`) |
| **02** | [`02-workbench-and-3d-modeling.md`](./02-workbench-and-3d-modeling.md) | All 9 ribbon tabs, shortcuts, 21-constraint 2D Dogleg/LM + sparse `LDL^T` solver, NURBS fundamental forms & surface QA, persistent topology naming, B-Rep adapter (`EQ-SKETCH-001`..`EQ-SURF-002`) |
| **03** | [`03-leathercraft-and-surface-unrolling.md`](./03-leathercraft-and-surface-unrolling.md) | 4-tier `UnrollSrf`/`Squish` differential geometry, `SquishBack`, SPI/pricking-iron stitch lines, hide library, belts/wallets/straps/gussets/laminates, exact Minkowski NFP/IFP nesting (`EQ-LEATH-001`..`EQ-LEATH-006`) |
| **04** | [`04-assemblies-machinery-and-sheet-metal.md`](./04-assemblies-machinery-and-sheet-metal.md) | `SO(3)/SE(3)` Lie algebra, 19-mate KKT active-set solver, Steiner inertia rollup, 3-stage B-Rep interference, sheet-metal bend/hem/DFM math, ISO 68-1 threads, bearings, structural profiles (`EQ-ASSY-001`..`EQ-MACH-001`) |
| **05** | [`05-horology-gears-fits-and-kinematics.md`](./05-horology-gears-fits-and-kinematics.md) | ISO 53 involute & NIHS-20-02 epicycloidal/ogival watch gears, normative ISO 286 limits/fits, friction jewels, 1D/3D WC/RSS/`Cp`/`Cpk` tolerance stacks, gear trains, 3 escapements, 48-month perpetual calendar, VDA 4955 (`EQ-HORO-001`..`EQ-HORO-008`) |
| **06** | [`06-interchange-and-physical-manufacturing.md`](./06-interchange-and-physical-manufacturing.md) | 1:1 SVG/kerf, DXF R12/AC1015, HPGL `40 plu/mm`, drag/tangential knife kinematics, clicker-die 0-kerf & press tonnage, tiled pass-through, HLR, CAx-IF STEP, watertight STL/3MF, casting shrink, Bridgeport DRO (`EQ-INT-001`..`EQ-INT-005`) |
| **07** | [`07-cam-toolpaths-simulation-and-posts.md`](./07-cam-toolpaths-simulation-and-posts.md) | Feeds/speeds, 2.5D adaptive engagement & helical ramping, 3-axis hybrid drop-cutter & scallop height, 5-axis trunnion FK/IK & swarf/surface, Z-Map & Tri-Dexel collision, 8 post dialects, independent `C-07` back-plot (`EQ-CAM-001`..`EQ-CAM-006`) |
| **08** | [`08-calibration-accuracy-audit-and-diagnostics.md`](./08-calibration-accuracy-audit-and-diagnostics.md) | Measurement Kit Tests 1–6 equations & safety gates, Master **"Why Is My Physical Part Off?"** Root-Cause Playbook, Executable Audit workflow, and change-control governance (`EQ-CAL-001`) |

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
