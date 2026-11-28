# OR-15 — Offline Virtual Machine Accuracy & Preflight Verifier Specification

- **Status:** `OWNER-LOCKED` (`2026-11-28`, Side-Track Intake -> queued for Wave 10/11 Planning via `docs/prompts/INBOX.md`)
- **Owner Requirement ID:** `OR-15` (`docs/architecture/OWNER-INPUTS.md` §7)
- **Companion Spec:** [`OR-16-material-shrinkage-expansion-and-mold-advisor-spec.md`](./OR-16-material-shrinkage-expansion-and-mold-advisor-spec.md) (shared dimensional verification of compensated mold/pattern outputs)
- **Target Packages:** `@sjcad/interchange` (2D/3D/Die/DRO/3D-Printer offline re-parse & preflight verifiers), `@sjcad/cam` (3/4/5-axis CNC virtual machine aggregator over existing back-plot + Z-Map/Tri-Dexel simulation), `@sjcad/app` (static `public/virtual-machines.json` catalog + thin `INSPECT -> Offline Machine Check` drawer wired off-thread via `cad.worker.ts`)
- **Architecture & Bundle Constraints:** Strictly headless math in domain packages (zero DOM/Three.js imports, ADR `012`); immutable `P-18 <= 500,000 B` Brotli App JS across strictly `3` `.js` assets (`483,325 B` post-Wave 9 -> `16,675 B` reserve); `E-01` 100% offline PWA support (`dist/sw.js < 5,000 B`); `K-08` deterministic core report output; zero weakened tolerances.

---

## 1. Product Requirement (`OWNER`, 2026-11-28)

A maker or engineer designing in SJ Cad must be able to **verify dimensional accuracy, kinematic safety, and physical manufacturability even when no physical machine is available or connected** — whether pre-purchase, on an air-gapped design workstation, or preparing outsourced shop files.

SJ Cad must provide a unified **Offline Virtual Machine Accuracy & Preflight Verifier** covering **all 4 shop equipment classes**:

1. **Laser Cutters & Engravers** (`SVG`, `DXF`, `HPGL/PLT`)
2. **3-Axis, 4-Axis Indexed & 5-Axis Simultaneous CNC Machines** (G-code across all 7 CNC controller dialects + `STEP AP214/AP242`)
3. **3D Printers — Resin DLP/MSLA, FDM/FFF & SLS/MJF** (`STL` binary/ASCII, `3MF`)
4. **Clicker Presses / Steel-Rule Dies, Knife/Pen Plotters & Manual Knee Mills with DRO** (`DXF`, `HPGL/PLT`, `MachiningSetupPackage` / DRO sheet)

Every verification run must:
- **Independently re-parse the actual exported bytes/text** (never trusting in-memory pre-export buffers) and geometrically diff the reconstructed output against the canonical CAD solid or 2D pattern.
- Report exact numeric deviations in the user's active display unit (`mm`, `µm`, `in`) against the active precision profile floor (`horology` `0.1 µm`–`1 µm`, `machining` `1 µm`–`10 µm`, `leather` `0.05 mm`).
- Check machine-specific physical constraints (work envelope, rotary limits, gouges/collisions, kerf collapse, minimum wall thickness, overhangs, press tonnage, DRO datum travel) using either a **built-in Virtual Machine Preset** (`reference-default`) or the user's persisted **`ShopCalibrationProfileV1`** (`owner-calibrated`).
- Emit a deterministic **Offline Verification Certificate** (JSON + printable Markdown/HTML report) plus **1:1 Printable Verification Overlays & Shop Calibration Coupons** (`MEASUREMENT-KIT.md` Tests 1–6 + 3D-printer/mold test bars) so users can sanity-check dimensions with a ruler/caliper today and commission physical hardware the moment a machine arrives.

---

## 2. Independent Verification Matrix by Machine Class

### 2.1 Class 1 — Laser Cutter / Engraver (`@sjcad/interchange`)
Re-parses the emitted `SVG`, `DXF` (R12/AC1015), or `HPGL` file independently and compares against the canonical 2D source geometry (`Export2DDocument` / unrolled pattern):

| Check ID | Verification Check | Method | Pass Criterion |
| :--- | :--- | :--- | :--- |
| `VM-LASER-01` | **True 1:1 Scale & Unit Integrity** | Re-parse SVG `viewBox`/`width`/`height` (`mm`), DXF `$INSUNITS` + entity extents, or HPGL `40 plu/mm` coordinates; diff overall W × H & feature centroids against source CAD | `maxAbsErrorMm <= 1e-3 mm` (SVG/DXF); `<= 0.03 mm` (HPGL) |
| `VM-LASER-02` | **Kerf Compensation Audit** | Compare reconstructed outer boundary offset (`+K/2`) and inner hole offset (`-K/2`) against nominal CAD + configured `kerfMm` | Reconstructed finished dimension error `<= 1e-3 mm` (`0.00 mm` exact for die mode) |
| `VM-LASER-03` | **Closed-Path & Duplicate-Cut Audit** | Graph-stitch re-parsed segments/arcs; detect open gaps, self-intersections, and coincident overlapping cut lines (double-burn / char fire hazard) | `openGaps === 0`, `duplicateCutSegments === 0` (`gap <= 1e-4 mm`) |
| `VM-LASER-04` | **Kerf-Collapse & Thin-Web Check** | Measure minimum ligament/bridge width between adjacent cut loops vs `2 * kerfMm` (plus configurable char safety margin) | `WARN` if `minWebMm < 2.5 * kerfMm`; `FAIL` if `<= kerfMm` (bridge vaporizes) |
| `VM-LASER-05` | **Operation Layer & Cut-Order Check** | Verify strict separation of `cut` / `score` / `engrave` / `stitch` / `construction` layers and inner-holes-before-outer-perimeter ordering | `100%` valid layers; inner loops precede enclosing outer contour |
| `VM-LASER-06` | **Virtual Bed Envelope & Tiling Check** | Check bounding box against selected Virtual Laser Bed (`bedWidthMm × bedDepthMm`, e.g., Trotec Speedy 400 `1016 × 610 mm` or custom) | `PASS` if fits (`0°` or `90°`); actionable `WARN/FAIL` recommending `OR-10` pass-through split-and-register tiling if exceeded |

### 2.2 Class 2 — 3-Axis, 4-Axis Indexed & 5-Axis Simultaneous CNC (`@sjcad/cam` + `@sjcad/interchange`)
Aggregates `@sjcad/cam`'s independent forward-kinematic back-plotter (`packages/cam/src/posts/backplot-verifier.ts`), stock/collision simulators (`zmap-simulator.ts`, `tridexel-collision.ts`), and STEP AP242 CAx-IF validator (`step-roundtrip.ts`) into a single offline preflight pass:

| Check ID | Verification Check | Method | Pass Criterion |
| :--- | :--- | :--- | :--- |
| `VM-CNC-01` | **G-Code Independent FK Back-Plot** | Re-parse emitted dialect text (`haas-ngc`, `linuxcnc-pathpilot`, `grbl`, `mach3-4`, `fanuc`, `siemens-sinumerik`, `heidenhain-tnc`) via `verifyPostBackplot()`; reconstruct WCS tip & tool-axis vectors across 3/4/5-axis kinematics (trunnion AC/BC, head-table, head-head, TCPC/G43.4, TWP/G68.2) | Tip error `<= 1e-3 mm` (`machining`) / `<= 1e-4 mm` (`horology`); axis angle error `<= 0.01 deg`; `0` parse/syntax faults |
| `VM-CNC-02` | **Volumetric Gouge & Rest-Stock Audit** | Run `zmap-simulator.ts` (2.5D/3-axis) or `tridexel-collision.ts` (3+2 / 5-axis) against target B-Rep solid | `gougeVolumeMm3 === 0` (`maxGougeDepthMm <= 1e-3 mm`); report max/mean rest stock for finish allowance inspection |
| `VM-CNC-03` | **Holder, Shank & Rapid-Crash Check** | Check tool holder/shank/spindle clearance against stock & fixture geometry and audit all `G0` rapid moves for material engagement | `holderCollisions === 0`, `rapidCrashes === 0`, valid safe Z-retract planes |
| `VM-CNC-04` | **Machine Travel & Rotary Limits** | Check reconstructed machine coordinates (`X, Y, Z, A, B, C`) against Virtual CNC profile (`xTravelMm`, `yTravelMm`, `zTravelMm`, rotary soft limits) | `100%` moves inside travel envelope & rotary limits; `0` spindle RPM / feedrate limit violations |
| `VM-CNC-05` | **STEP AP214/AP242 Handoff Audit** | When exporting STEP for external CAM (`Fusion`/`Mastercam`/`FreeCAD`), run `auditStepSyntax()` + `verifyCaxIfValidationConsistency()` (CAx-IF GVP v4.6 volume, area, centroid) | `valid === true`, `hasMillimeterLengthUnit === true`, volume/area rel error `<= 1e-4`, centroid error `<= 1e-3 mm` |
| `VM-CNC-06` | **Unverified-Hardware Safety Banner** | Check `ShopCalibrationProfileV1.cnc.sourceTag` (`airCutVerified` + Test 6 coupon) | Explicit non-blocking `virtual-offline` advisory reminding operator to perform Stage B air-cut before first live metal cut |

### 2.3 Class 3 — 3D Printers: Resin DLP/MSLA, FDM/FFF & SLS/MJF (`@sjcad/interchange`)
Independently parses the emitted binary/ASCII `STL` bytes or `3MF` OPC ZIP XML (never trusting pre-serialization vertex arrays):

| Check ID | Verification Check | Method | Pass Criterion |
| :--- | :--- | :--- | :--- |
| `VM-3DP-01` | **Independent Mesh Re-Parse & Watertightness** | Parse raw STL/3MF bytes into welded mesh; run `auditMeshWatertightness()` | `isWatertight === true`, `openBoundaryEdgeCount === 0`, `nonManifoldEdgeCount === 0`, `inconsistentWindingEdgeCount === 0`, `degenerateTriangleCount === 0` |
| `VM-3DP-02` | **Dimensional & Scale-Compensation Fidelity** | Compare re-parsed mesh bounding box, signed volume, and centroid against nominal B-Rep solid × active `OR-16` compensation scale `[sx, sy, sz]` | Bounds delta `<= 1e-4 mm` (or `<= 2 * chordTolMm`), signed volume delta within chord bound, exact expected `OR-16` scale factor verified |
| `VM-3DP-03` | **Chordal Deviation vs Printer Resolution** | Compare mesh chord error against printer XY resolution (`<= xyPixelMm / 4` for DLP e.g. `<= 0.005 mm` Saturn 4 Ultra / `<= 0.012 mm` Form 4; `<= nozzleMm / 4` for FDM) | `chordToleranceMm <= resolutionLimitMm`; warns if mesh faceting will show visibly on curved surfaces |
| `VM-3DP-04` | **Build Volume & Casting Flask Fit** | Check scaled mesh bounds against selected Virtual Printer build envelope (`X × Y × Z`) AND (when cast-pattern mode active) against owner's investment flasks (`2.5×4`, `3×5`, `4×6 in`) with sprue/wall margin | Fits inside build volume (`PASS`/`FAIL`); flask clearance check with recommended flask size |
| `VM-3DP-05` | **Printability DFM (Walls, Overhangs & Staircase)** | Ray/thickness sample minimum wall thickness vs printer minimum (`>= 0.5 mm` DLP, `>= 2 * nozzleMm` FDM, `>= 0.8 mm` SLS), compute face overhang percentage exceeding `maxOverhangDeg` (default `45°` FDM / `35°` DLP), and estimate Z-layer staircase error on critical sloped faces | Actionable `PASS`/`WARN` with exact minimum wall (`mm`), overhanging area (`mm²` / `%`), and suggested layer height / orientation note |

### 2.4 Class 4 — Clicker Die, Knife/Pen Plotter & Manual Mill DRO (`@sjcad/interchange`)
| Check ID | Verification Check | Method | Pass Criterion |
| :--- | :--- | :--- | :--- |
| `VM-DIE-01` | **Clicker-Die DXF Zero-Kerf & Rule Audit** | Re-parse die DXF; verify `kerf === 0`, closed contours, minimum steel-rule bend radius (`>= 1.5 mm` warning), total cutting-rule length (`mm`/`in`), bed envelope (`0°`/`90°`), and tonnage vs owner's `20-ton` & `40-ton` Herman Schwabe presses (`OR-02`, `OR-11`) | Zero open contours, zero kerf drift, tonnage within selected press capacity |
| `VM-PLT-01` | **Drag / Tangential Knife HPGL Back-Plot** | Re-parse HPGL/PLT (`parseHpgl()`); reconstruct actual blade tip path using swivel kinematics (`knife-kinematics.ts`) and diff against nominal 2D curves | Max tip error `<= 0.03 mm` (`X-14`), swivel error `<= 0.015 mm` (`C-10`), `0` tight-radius tear traps |
| `VM-DRO-01` | **Manual Knee Mill DRO Coordinate Audit** | Cross-check emitted DRO hole table (`ABS`/`INC` from chosen datum) against source B-Rep hole centers, diameters, depths, Bridgeport Series I travel (`762 × 305 × 406 mm`), and strict zero G/M-code token check (`OR-04`) | Max hole position error `<= 1e-4 mm`, `100%` within table travel, `0` accidental CNC G/M tokens |

---

## 3. Unified Report Schema (`OfflineAccuracyReportV1`) & Printable 1:1 Check Tools

### 3.1 Headless Data Contract (`packages/interchange/src/verify/offline-verifier-types.ts`)
```ts
export type VirtualMachineClass =
  | 'laser-engraver'
  | 'cnc-3axis'
  | 'cnc-4axis'
  | 'cnc-5axis'
  | 'printer-dlp'
  | 'printer-fdm'
  | 'printer-sls'
  | 'clicker-die'
  | 'knife-plotter'
  | 'manual-dro';

export type OfflineCheckStatus = 'PASS' | 'WARN' | 'FAIL';

export interface OfflineAccuracyCheck {
  readonly id: string;                 // e.g. 'VM-LASER-01', 'VM-CNC-02', 'VM-3DP-01'
  readonly label: string;
  readonly status: OfflineCheckStatus;
  readonly measuredValueMm?: number | undefined;
  readonly toleranceMm?: number | undefined;
  readonly measuredSummary: string;    // human-readable value + unit
  readonly remediation?: string | undefined;
}

export interface OfflineDimensionComparison {
  readonly axis: 'X' | 'Y' | 'Z' | 'Diameter' | 'Volume';
  readonly nominalCadValue: number;    // canonical mm (or mm^3 for Volume)
  readonly expectedOutputValue: number;// after OR-16 compensation / kerf
  readonly reconstructedOutputValue: number; // independently re-parsed from output artifact
  readonly absoluteError: number;      // |reconstructed - expected|
  readonly tolerance: number;
  readonly passed: boolean;
}

export interface OfflineAccuracyReportV1 {
  readonly schemaVersion: '1.0.0';
  readonly machineClass: VirtualMachineClass;
  readonly machineProfileId: string;
  readonly machineDisplayName: string;
  readonly calibrationProvenance: 'virtual-reference-default' | 'owner-calibrated';
  readonly precisionProfile: 'horology' | 'machining' | 'leather';
  readonly artifactFormat: 'svg' | 'dxf' | 'hpgl' | 'gcode' | 'step' | 'stl' | '3mf' | 'dro-sheet';
  readonly overallStatus: OfflineCheckStatus;
  readonly maxDimensionalErrorMm: number;
  readonly compensationApplied?: {
    readonly materialId: string;
    readonly scale: readonly [number, number, number];
    readonly mode: 'shrinkage' | 'expansion' | 'stable';
  } | undefined;
  readonly dimensions: readonly OfflineDimensionComparison[];
  readonly checks: readonly OfflineAccuracyCheck[];
  /** SHA-256 of the verified output artifact bytes (K-08 deterministic, zero timestamps). */
  readonly artifactSha256: string;
}
```

### 3.2 Physical Verification Without a Connected Machine (Zero-Hardware Tools)
1. **Offline Verification Certificate Export (`.json` + `.md`/printable `.html`):** Human-readable and machine-readable accuracy certificate showing PASS/WARN/FAIL status, exact reconstructed vs nominal dimensions, active `OR-16` material scale, and SHA-256 fingerprint of the verified file.
2. **1:1 Printable Reference Overlay (`SVG`):** For 2D laser/leather/die patterns, optionally generates a 1:1 printable verification sheet with embedded `50.00 mm` and `100.00 mm` X/Y calibration scale bars + crosshairs so the designer can print on any standard office printer and verify fit/scale with a ruler or digital caliper before sending files to a laser or die maker.
3. **1-Click Calibration Coupon Generator:** Generates ready-to-export calibration artifacts directly from SJ Cad matching `docs/architecture/MEASUREMENT-KIT.md`:
   - Test 1: `50 × 50 mm` Laser Kerf plug-and-window coupon (`SVG`/`DXF`, `0.00 mm` kerf).
   - Test 2 / Mold Bar: `50 × 12 × 3/6 mm` stepped bar with `Ø6.00 mm` bore + `2°` draft (`STL`/`3MF`, `1.0000×` unscaled) for casting alloys, resins, silicones, plasters, and mold materials.
   - 3D Printer XYZ Cube & Bore Gauge: `20 × 20 × 20 mm` with `Ø10.00 mm` vertical/horizontal bores & `45°` overhang test (`STL`/`3MF`).
   - Test 6: `50 × 50 × 12 mm` CNC pocket/boss calibration coupon (`STEP` + G-code).

---

## 4. Zero-Bloat `P-18` & Modular Workspace Architecture

| Component | Package / Path | `P-18` App JS Cost | Notes |
| :--- | :--- | :--- | :--- |
| **Virtual Machine Preset Catalog** | `packages/app/public/virtual-machines.json` | **`0 B` JS** | Static JSON covering reference machines (Trotec Speedy 400, xTool/CO2 desktop, Haas Mini Mill, Tormach 1100MX, 5-axis trunnion AC, Elegoo Saturn 4 Ultra, Formlabs Form 4, Voron/Prusa FDM, SLS PA12, 20T/40T clicker, Bridgeport DRO); precached in `pwa-sw-plugin.ts` (`E-01`). |
| **2D/3D/Die/DRO/Printer Offline Verifiers** | `packages/interchange/src/verify/` (`svg-verifier.ts`, `dxf-verifier.ts`, `mesh-3dp-verifier.ts`, `die-dro-verifier.ts`, `certificate.ts`, `coupon-generator.ts`) | **`0 B` main-bundle JS** (runs in `cad.worker.ts`) | 100% headless pure TS; independent parsers; `P-13 = 0` leaks. |
| **CNC 3/4/5-Axis Virtual Verifier** | `packages/cam/src/verify/cnc-offline-verifier.ts` | **`0 B` main-bundle JS** (runs in `cad.worker.ts`) | Orchestrates existing `verifyPostBackplot()`, `zmap-simulator.ts`, `tridexel-collision.ts`, and `ShopCalibrationProfileV1` travel/RPM bounds. |
| **Worker RPC + Thin UI Drawer** | `packages/app/src/worker/cad.worker.ts`, `packages/app/src/ui/offline-verifier-panel.ts` | **`<= 2,500 B` Brotli JS** target | Mounted under `INSPECT -> Verify Machine` and accessible from `EXPORT` preflight; respects `P-18 <= 500,000 B` and Single-Side Worker Import Guard. |

---

## 5. Acceptance Criteria & Dual `@jay` + `@hamilton` Verification Gates

1. **Adversarial Tamper-Detection Proof (Negative Controls):** Automated Vitest suites MUST prove that injecting synthetic defects into exported bytes causes deterministic `FAIL` verdicts:
   - Laser SVG/DXF scaled by `+0.5%` or missing kerf offset -> `VM-LASER-01` / `VM-LASER-02` `FAIL`.
   - Laser DXF with a `0.05 mm` open gap or duplicate overlapping line -> `VM-LASER-03` `FAIL`.
   - CNC G-code with a `0.05 mm` gouge, rotary limit overshoot, or axis travel violation -> `VM-CNC-01`/`02`/`04` `FAIL`.
   - 3D-print STL/3MF with a missing triangle (open edge), wrong `OR-16` shrink/expansion scale, or build-volume overflow -> `VM-3DP-01`/`02`/`04` `FAIL`.
   - Clicker-die DXF with non-zero kerf or tonnage over `40-ton` press limit -> `VM-DIE-01` `FAIL`.
   - Manual DRO sheet containing a stray `G01` or `M03` token -> `VM-DRO-01` `FAIL`.
2. **Sub-Unit Metrology Sign-Off (`@hamilton`):** Reconstructed dimensional error `<= 1e-4 mm` (`horology`), `<= 1e-3 mm` (`machining` / `SVG` / `DXF` / `STL` / `3MF` / `STEP`), `<= 0.03 mm` (`HPGL`), with `K-08` deterministic SHA-256 certificate payloads and `0` WASM handle leaks (`P-13 = 0`).
3. **Offline & Bundle Gates (`@jay`):** `100%` offline operation (`E-01`), `P-18 <= 500,000 B` across strictly `3` `.js` assets, `0` console/page/WebGL errors, and Layer 2 hands-on visual verification.
