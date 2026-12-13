# Chapter 6 — Tier-1 Production Interchange & 1:1 Physical Conversion Fidelity

Every physical part starts with a file crossing from SJ Cad to a laser cutter, clicker-die maker, drag-knife plotter, DLP resin printer, manual Bridgeport mill, or external CAM system. This chapter documents the exact coordinate transforms, kerf/shrink/kinematic compensations, and watertightness proofs in `@sjcad/interchange`.

---

## 1. 1:1 True-Scale SVG & Laser Kerf Compensation (`EQ-INT-001`)

- **Provenance:** `empirical-calibrated` (exact viewBox math; kerf width calibrated via Measurement Kit Test 1)
- **Source:** `packages/interchange/src/2d/{svg-exporter,kerf-library,polygon-kernel,export-2d-ir}.ts` (`exportToSvg`, `computeKerfFromCoupon`, `applyKerfCompensation`, `DEFAULT_KERF_PRESETS`, `LIGHTBURN_PALETTE`)
- **Exact 1:1 `mm` ViewBox & Y-Flip Transform:**
  With document bounds $[x_{\min}, x_{\max}] \times [y_{\min}, y_{\max}]$ and margin $m = 5.0\text{ mm}$:
  $$W = (x_{\max} - x_{\min}) + 2m, \qquad H = (y_{\max} - y_{\min}) + 2m$$
  Emits `<svg width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">` with **zero `<g transform>` wrappers** so LightBurn, RDWorks, and Inkscape never mis-scale strokes. Every CAD point maps via:
  $$(x_{\text{svg}}, y_{\text{svg}}) = (x - x_{\min} + m,\; y_{\max} - y + m)$$
  Because reflecting $+Y$-up $\to +Y$-down reverses orientation, CAD CCW arcs (`sweepAngle > 0`) emit SVG `sweep-flag = 0` and CAD CW arcs emit `sweep-flag = 1`.
- **Operation Cut Priority (`LAYER_CUT_PRIORITY`):** `engrave (1) < score (2) < crease (3) < pen (4) < stitch (5) < knife (6) < cut (7) < construction (8)` so internal marks always execute before outer contours release from the sheet.
- **Laser Kerf Offset Math (`kerf-library.ts`):**
  - Coupon formula (Test 1): $K = (H - P) / 2$.
  - Half-kerf offset $\Delta = K / 2$ applied on Clipper2 integer lattice (`CLIPPER_SCALE = 1_000_000`, $1\text{ nm}$ resolution, `joinMode = 'round'`):
    - **Outer contour (`role === 'outer'` or even nesting depth):** expands outward by $+\Delta$ (circles $r' = r + K/2$).
    - **Hole contour (`role === 'hole'` or odd nesting depth):** shrinks inward by $-\Delta$ (circles $r' = r - K/2$; warns `KERF_FEATURE_COLLAPSED` if $r' \le 10^{-6}\text{ mm}$).
  - Morphological closing check (`+\Delta` then `-\Delta`) detects concave notch pinch-off (`A_closed - A_orig > K^2`).
  - Seeded presets: `co2-laser-leather-1.4mm = 0.14 mm` (`reference_default`), `fiber-laser-steel-1.0mm = 0.15 mm` (`reference_default`), `clicker-die-zero-kerf = 0.0 mm` (`process_zero`).

---

## 2. DXF (`AC1015` / `AC1009`) & HPGL/PLT (`40 plu/mm`) (`EQ-INT-002`)

- **Provenance:** `normative` (Autodesk DXF specification + HP-GL/2 plotter unit standard `1016 plu/in = 40 plu/mm`)
- **Source:** `packages/interchange/src/2d/{dxf-exporter,hpgl-exporter}.ts` (`exportToDxf`, `auditDxf`, `DEFAULT_HPGL_UNITS_PER_MM = 40`, `exportToHpgl`, `parseHpgl`)
- **DXF Polyline Arc Bulge:** Every arc segment in `LWPOLYLINE` (`AC1015`/R2000+, `$INSUNITS = 4` mm or `1` in) or `POLYLINE`/`VERTEX` (`AC1009`/R12) encodes its exact circular sweep $\Delta\theta$ via group code `42`:
  $$b = \tan\!\left(\frac{\Delta\theta}{4}\right)$$
  Full circles ($|\Delta\theta| > 1.999\pi$) split into two semicircles; R12 automatically lowers `'native'` splines to `'biarc'` within profile chord tolerance (`0.001 / 0.01 / 0.05 mm`) and emits `R12_SPLINE_LOWERED`. Named layers (`ENGRAVE`, `SCORE`, `CREASE`, `PEN`, `STITCH`, `KNIFE`, `CUT`, `CONSTRUCTION`) carry both ACI and 24-bit trueColor (group `420`).
- **HPGL/PLT Coordinate Quantization:**
  $$q_{\text{plu}} = \operatorname{round}\!\big((x_{\text{mm}} - x_{\text{origin}}) \cdot 40\big), \qquad 1\text{ plu} = 0.025\text{ mm} \implies \text{max quantization error} \le 0.0125\text{ mm}$$
  Deterministic grammar `IN;PA;SP<n>;...;PU;SP0;` (`pen -> SP1`, `crease -> SP2`, `stitch -> SP3`, `knife/cut -> SP4`, `engrave -> SP5`, `score -> SP6`, `construction -> SP7`), verified round-trip via `parseHpgl`.

---

## 3. Drag-Knife & Tangential Knife Kinematics (`EQ-INT-003`)

- **Provenance:** `exact-analytical` (ADR 011 `C-10 <= 0.05 mm`)
- **Source:** `packages/interchange/src/2d/knife-kinematics.ts` (`computeDragKnifeArcCompensation`, `compensateDragKnifeContour`, `simulateDragKnifeTip`, `compensateTangentialKnifeContour`, `DRAG_KNIFE_TIGHT_RADIUS_FACTOR = 1.5`)
- **Spindle Center Offset:** Because a swivel drag-knife blade trails the spindle center by offset $r_b > 0$, the spindle must lead the desired cut contour $p(s)$ along the unit tangent $\hat{t}(s)$:
  $$C(s) = p(s) + r_b\,\hat{t}(s)$$
- **Circular Arc Compensation:** On an arc of radius $R$ and sweep $\Delta\theta$, the spindle tracks a concentric arc of larger radius and advanced start angle:
  $$R_{\text{spindle}} = \sqrt{R^2 + r_b^2}, \qquad \alpha_{\text{lead}} = \operatorname{atan2}(r_b, R), \qquad \theta_{\text{spindle,start}} = \theta_{\text{start}} + \operatorname{sign}(\Delta\theta)\,\alpha_{\text{lead}}$$
  Warns `DRAG_KNIFE_TIGHT_RADIUS` whenever $R < 1.5\,r_b$.
- **Sharp Corner Overcut + Swivel Arc (`|deflection| > 10°`):** (1) Overcut $C_{\text{over}} = p_1 + (r_b + d_{\text{overcut}})\hat{t}_{\text{in}}$ (`d_overcut = 0.15 mm`); (2) retract to $p_1 + r_b\hat{t}_{\text{in}}$; (3) swivel on constant-radius arc $C(\theta) = p_1 + r_b(\cos\theta, \sin\theta)$ in `<= 5°` steps; closed loops overlap start by `0.5 mm`.
- **Forward Trailing-Tip Simulator (`simulateDragKnifeTip`):** Verifies the actual blade tip path by integrating $T_{k+1} = C_{k+1} - r_b\dfrac{C_{k+1} - T_k}{\|C_{k+1} - T_k\|_2}$ at steps $\le \min(0.05, r_b/20)\text{ mm}$.
- **Tangential / C-Axis Knife:** $r_b = 0$, continuously unwrapped C-axis angle; lifts, rotates at corner, and plunges when $|\Delta\theta| > 20^\circ$ (`overcut = 0.20 mm`).

---

## 4. Clicker-Die Validation, Press Tonnage & Tiled Pass-Through (`EQ-INT-004`)

- **Provenance:** `empirical-calibrated` (`OR-02`, `OR-10`, `OR-11`)
- **Source:** `packages/interchange/src/2d/{clicker-die,tiled-export}.ts` (`DEFAULT_CLICKER_PRESSES`, `exportClickerDie`, `DEFAULT_LASER_BED_MM`, `exportTiled2D`)
- **Clicker-Die Rules (`clicker-die.ts`):**
  - Strictly enforces **`kerf = 0.00 mm`** (non-zero input emits `CLICKER_DIE_KERF_FORCED_ZERO`).
  - Rejects (`ok: false`, `dxf: null`, `OPEN_CUT_CONTOUR`) any open cutting contour (`cut`/`knife`) exceeding `loopWeldToleranceMm`.
  - Computes exact total cutting-rule length $L_{\text{in}} = L_{\text{mm}} / 25.4$.
  - **Press Tonnage Check (Zero-Fabrication):** Evaluates $F_{\text{req}} = L_{\text{in}} \cdot k_{\text{tons/in}}$ and margin $C_p - F_{\text{req}}$ against the shop's **20-Ton** and **40-Ton Herman Schwabe** presses *only* when the caller supplies an empirical `tonnageFactorTonsPerInch > 0` (otherwise reports `tonnageStatus: 'unknown_factor'`, `requiredTons: null`).
- **Tiled Pass-Through Export (`tiled-export.ts`, `OR-10`):**
  - Default laser bed `1016 × 610 mm`, `tileMarginMm = 5`, `overlapMm = 20`. Usable span $U = W_{\text{bed}} - 2m_{\text{tile}}$; tile step $s = U - \text{overlap}$; tile count $N = 1 + \lceil (\text{span} - U) / s \rceil$.
  - Applies kerf once globally before clipping (Clipper2 `rectClip` for closed loops, Liang-Barsky for open paths) and places `6 mm` cross-hair registration marks at mid-overlap seams (`25%` and `75%` transverse span) on `construction`.

---

## 5. Orthographic HLR, CAx-IF STEP, Watertight STL/3MF, Casting Shrink & Bridgeport DRO (`EQ-INT-005`)

- **Provenance:** `empirical-calibrated` / `normative` (ISO 10303-21 CAx-IF GVP v4.6, ASME Y14.5 / ISO 128-30, `OR-03`, `OR-04`)
- **Source:** `packages/interchange/src/2d/hlr-projection.ts`, `packages/interchange/src/3d/{cax-if-postprocessor,step-roundtrip,xcaf-assembly,mesh-watertight,stl-exporter,threemf-exporter,shrink-presets,setup-sheet}.ts`
- **Orthographic HLR (`hlr-projection.ts`):** Projects exact 3D B-Rep edges onto canonical Z-up views (`front`/`top`/`right`/`iso`), converts ellipse arcs to exact degree-2 rational NURBS ($w_1 = \cos(\Delta\phi/2)$, `0.0 mm` error), deduplicates collinear overlaps at `1e-5 mm` with strict visibility precedence (`visibleSharp > visibleOutline > visibleSmooth > hidden*`), and lays out third-angle (ASME Y14.5) or first-angle (ISO 128-30) sheets.
- **CAx-IF STEP & XCAF Assembly (`cax-if-postprocessor.ts`, `xcaf-assembly.ts`):** Injects CAx-IF GVP v4.6 volume, surface area, and centroid validation properties (verified `<= 1e-6` relative error); canonicalizes timestamps, translator counters, and `NEXT_ASSEMBLY_USAGE_OCCURRENCE` IDs for `K-08` byte-for-byte determinism (`pass 2 === pass 3`).
- **Watertight STL/3MF & Casting Shrink Scale (`mesh-watertight.ts`, `shrink-presets.ts`):**
  - Lattice-welds vertices at `1e-5 mm` and verifies `0` open edges, `0` non-manifold edges, `0` inconsistent winding edges, `0` degenerate triangles (`area < 1e-12 mm²`), and positive signed volume:
    $$V = \frac{1}{6}\sum_t a_t \cdot (b_t \times c_t) > 0$$
  - Binary STL is strictly `84 + 50 * N_tris` bytes; 3MF is deterministic stored ZIP (`unit="millimeter"`).
  - Shrink scale transform about origin or area-weighted centroid $o$:
    $$p' = o + (p - o) \odot (s_x, s_y, s_z)$$
    Reference defaults: `C83600/C85700/C95400/C65500: 1.0156` (`1.56%`), `316L/17-4PH: 1.0215` (`2.15%`), `sterling-925: 1.0300` (`3.0%`), `pewter: 1.0045`, `Zamak: 1.0115`; calibrated per-alloy via Test 2 (`S_total = L_cad / L_metal`).
  - Perforated investment flask fit (`setup-sheet.ts`): `2.5×4 in` (max Ø`45.5×75`), `3×5 in` (max Ø`58.2×100`), `4×6 in` (max Ø`83.6×125`) with `9.0 mm` radial investment wall margin and pattern diagonal $\sqrt{W^2 + D^2}$.
- **Bridgeport Series I DRO Table (`setup-sheet.ts`, `OR-04`):**
  $$x_{\text{mm}} = \operatorname{round}_4(x_w - d_x), \quad y_{\text{mm}} = \operatorname{round}_4(y_w - d_y), \quad x_{\text{in}} = \operatorname{round}_4(x_{\text{mm}}/25.4), \quad y_{\text{in}} = \operatorname{round}_4(y_{\text{mm}}/25.4)$$
  Buckets rows at `0.05 mm` for monotone backlash-free approach, auto-detects bolt circles (BCD/PCD $\ge 3$ holes within `1e-3 mm` / `0.15°`), locks `wcsCode = 'MANUAL-DRO-ZERO'`, and enforces **zero CNC G/M-code tokens** (`findForbiddenCncCodeTokens`).

---

## 6. Bidirectional Material Compensation & Mold Sizing (`EQ-INT-006`, `OR-16`)

- **Provenance:** `exact-analytical` (reciprocal scaling math & Double-Compensation Guard; per-material presets in `/knowledge/material-compensation-v1.json` are `reference-default` / `nominal` until overridden by Test 2 `owner-calibrated` entries in `EQ-CAL-002`)
- **Source:** `packages/interchange/src/3d/material-compensation.ts`, `packages/kernel/src/document/feature-schema.ts` (`MATERIAL_STAGE_DELTA_MIN = -0.3`, `MATERIAL_STAGE_DELTA_MAX = 0.2`, `MATERIAL_NET_SCALE_MIN = 0.5`, `MATERIAL_NET_SCALE_MAX = 2.0`, `computeReciprocalScaleAxis`, `computeCompoundCompensationChain`, `evaluateMaterialCompensation`, `resolveMaterialCompensationConfig`, `normalizeMoldCompensationParams`)
- **Exact Reciprocal Per-Axis Formula (Never Naive $1 - \delta$):** Given signed linear fractional dimensional change $\delta_i \in [-0.30, +0.20]$ (negative = shrinkage, positive = expansion, zero = stable), the exact pre-process scale factor restoring nominal final dimensions is:
  $$S_i = \frac{1}{1 + \delta_i}, \qquad S_{\text{net},i} = \prod_{k=1}^{m} \frac{1}{1 + \delta_{k,i}} \in [0.50, 2.00]$$
  Naive linear approximation $1 - \delta$ introduces quadratic error $e = L\,\delta^2$ (`-1.8225 mm / 100 mm` on Porcelain `-13.5%` and `-0.0847 mm / 100 mm` on Ag925 `-2.91%`), and additive multi-stage chaining introduces `+0.043 mm / 100 mm` drift — both eliminated by exact reciprocal multiplication (`<= 1e-12` relative error across all `9` families / `60` presets: `42` shrink, `8` expand, `10` stable).
- **Strict Bidirectional Sign Lock:**
  - **Shrinking ($\delta_i < 0 \Rightarrow S_i > 1$):** Scale **UP** (e.g., Sterling Silver Ag925, Bronze, Porcelain, ABS/PLA).
  - **Expanding ($\delta_i > 0 \Rightarrow S_i < 1$):** Scale **DOWN** (e.g., Bismuth `+1.10%` $\to S \approx 0.98911968\times$, Investment Plaster `+1.10%`).
  - **Stable ($|\delta_i| < 0.001 \Rightarrow S_i = 1.0$):** Keep **1:1** (`shouldSuggest: false`).
- **Double-Compensation Guard ($S^2$ Trap Prevention):** When an active Mode B `mold_compensation` feature (`SOLID -> Mold Comp`) already exists in the Feature Tree, `ActiveMoldCompensationMeta` propagates to Mode A export resolution (`resolveMaterialCompensationConfig`) and automatically locks Mode A scale to **`[1, 1, 1]`** (`doubleCompensationBlocked: true`) unless `allowDoubleCompensationOverride === true`, preventing silent $S^2$ scrap (e.g., `+1.54 mm` overshoot on a `50 mm` Ag925 watch case).
- **Native Anisotropic B-Rep Support (`occt-wasm@5.18.6-sjcad.2`, `EQ-BREP-002`):** Mode B `mold_compensation` and `STEP AP242` exports natively apply exact per-axis anisotropic `[sx, sy, sz]` scaling via `BRepBuilderAPI_GTransform` (`gp_GTrsf` / `gtransformWithHistory`, preserving exact $V' = S_x S_y S_z V$ and bounding spans without ever averaging axes) alongside Mode A `STL`/`3MF`/`SVG`/`DXF` exports.

---

## 7. 8-Layer Leather CAM, Clicker Tonnage Bridge & Tajima `.DST` (`EQ-INT-007`, `OR-17`)

- **Provenance:** `normative` (`OR-17`, Tajima `.DST` industrial embroidery binary specification & Herman Schwabe clicker press unit bridge)
- **Source:** `packages/interchange/src/2d/{leather-cam-layers,clicker-die,tajima-dst-exporter}.ts` (`LEATHER_CAM_LAYER_MAP`, `evaluateLeatherCamSafety`, `tonnageFactorTonsPerInchToLbfPerMm`, `DST_HEADER_BYTES = 512`, `DST_UNITS_PER_MM = 10`, `DST_MAX_STEP_UNITS = 121`, `encodeTajimaDstRecord`, `exportTajimaDst`, `parseTajimaDst`)
- **8 Standardized Multi-Ply Leather CAM Layers (`LEATHER_CAM_LAYER_MAP`):** `cut`, `overcut`, `stitch`, `skive`, `crease`, `core-placement`, `dry-hinge`, and `hardware-backer`, routed cleanly across `co2-laser`, `clicker-die`, `knife-plotter`, and `cnc-router`.
- **Hard `DFM-L04` Zero-Byte CO₂ Refusal & Chrome-Tan HEPA Advisory:** `evaluateLeatherCamSafety` blocks CO₂ laser export with **strictly `0` emitted bytes** whenever any ply has `laserCutSafe === false` (PVC, Kydex, FKM, ePTFE, Neoprene, G10, Poron, spring steel), and attaches a mandatory **HEPA + activated-carbon fume extraction** advisory for `chrome-tan` leather.
- **Clicker-Die Zero-Kerf & Exact Tonnage Unit Bridge:** Clicker die exports enforce `0.000 mm` kerf and bridge imperial press tonnage factors (`tons/in`) to SI shear force (`lbf/mm`) cleanly across `20T` and `40T` Herman Schwabe presses (`<= 1e-9 tons` parity):
  $$f_{\text{lbf/mm}} = \frac{f_{\text{tons/in}} \times 2000}{25.4}$$
- **Tajima `.DST` Balanced-Ternary Stitch Export:** Writes a canonical **`512`-byte** ASCII header (`0x1A` terminator + `0x20` space padding), `3`-byte balanced-ternary stitch records at **`10` units/mm (`0.1 mm`)** representing $d \in [-121, +121] = \sum_{k=0}^{4} t_k \cdot 3^k$ ($t_k \in \{-1, 0, +1\}$) with cumulative error diffusion guaranteeing **`<= 0.10 mm`** per-stitch and cumulative drift, terminated by `0x00 0x00 0xF3` EOF (`parseTajimaDst` round-trip verified).

---

## 8. Offline Virtual Machine Verifier, Certificates & Calibration Coupons (`EQ-INT-008`, `EQ-INT-009`, `OR-15`)

### A. Independent Byte/Text Re-Parse Verifiers (`EQ-INT-008`)
- **Provenance:** `exact-analytical` (`ADR 025` §3, `OR-15`)
- **Source:** `packages/interchange/src/verify/{laser-2d-verifier,mesh-3dp-verifier,die-plotter-dro-dst-verifier}.ts` (`verifyLaser2DArtifact`, `MAX_VERIFY_TRIANGLES = 2_000_000`, `verifyMesh3dpArtifact`, `verifyClickerDieArtifact`, `verifyKnifePlotterArtifact`, `verifyManualDroArtifact`, `verifyTajimaDstArtifact`)
- **Zero Hardcoded `0.000 mm` Fabrication:** Every check independently re-parses the emitted physical bytes/text and compares measured geometry against nominal design dimensions (validated by `20/20` adversarial tamper traps):
  - **Laser (`VM-LASER-01..06`):** `SCALE_TOL_MM = 1e-3`, `GAP_TOL_MM = 1e-4`, `COINCIDENT_SEG_TOL_MM = 1e-3`, kerf sign check, bed envelope, and `DFM-L04` PVC/Kydex `FAIL` + chrome-tan HEPA `WARN`.
  - **3D Printing / DLP (`VM-3DP-01..05`):** Independent binary/ASCII STL & `readStoredZip()` 3MF XML re-parser (`<= 2,000,000` triangles), watertight manifold + positive signed volume, build volume + **`>= 10.0 mm`** radial investment flask clearance (`2.5×4`, `3×5`, `4×6 in`), `minWallMm`/`maxOverhangDeg`, and DLP XY pixel quantization (**Elegoo Saturn 4 Ultra exact `0.019 mm` / `19 µm`**, chord `<= xyPixelMm / 4`).
  - **Clicker Die / Knife Plotter / Bridgeport DRO / Tajima `.DST` (`VM-DIE-01`, `VM-PLT-01`, `VM-DRO-01`, `VM-DST-01`):** `DIE_DIM_TOL_MM = 1e-3`, `DIE_MIN_BEND_RADIUS_MM = 1.5`, `0.000 mm` kerf + `20T`/`40T` tonnage; `PLOTTER_TIP_TOL_MM = 0.03`, `PLOTTER_SWIVEL_TOL_MM = 0.015`; `DRO_HOLE_TOL_MM = 1e-4`, Bridgeport `762×305×406 mm`, `0` G/M tokens; `DST_DRIFT_TOL_MM = 0.10`.

### B. FIPS-180-4 SHA-256 Certificates, 1:1 Overlays, Honest Provenance & 4 Coupons (`EQ-INT-009`)
- **Provenance:** `normative` (FIPS-180-4 SHA-256, `K-08`, `OR-15`)
- **Source:** `packages/interchange/src/verify/{certificate,coupon-generator,virtual-machine-catalog}.ts` (`sha256Hex`, `buildOfflineVerificationCertificate`, `buildPrintableReferenceOverlaySvg`, `ALL_CALIBRATION_COUPON_IDS`, `generateCalibrationCoupon`, `listVirtualMachinePresets`)
- **Pure-TS FIPS-180-4 SHA-256 (`sha256Hex`):** Computes exact cryptographic digests (`SHA-256('') = e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`) identically in Node and Web Workers (`0` `node:crypto` imports, `0` timestamps) for deterministic JSON/Markdown/HTML verification certificates (`buildOfflineVerificationCertificate`) and 1:1 printable reference overlay SVGs with `50.00 mm` and `100.00 mm` calibration ruler bars (`buildPrintableReferenceOverlaySvg`).
- **Honest `virtual-reference-default` Provenance:** `listVirtualMachinePresets()` exposes `15` presets across `11` machine classes (`elegoo-saturn-4-ultra` `xyResolutionMm === 0.019`). In `@sjcad/app`, `filterOwnerCalibratedOverlay` strips uncalibrated domains from `ShopCalibrationProfileV1` so virtual presets never masquerade as `owner-calibrated` — preserving honest `virtual-reference-default` provenance until real shop tests pass.
- **4 Physical Calibration Coupons (`ALL_CALIBRATION_COUPON_IDS`):** `laser-kerf-test-1` (Test 1), `mold-cast-bar-test-2` (Test 2), `printer-xyz-cube-3dp` (3DP XYZ/DLP), and `cnc-pocket-boss-test-6` (Test 6).

---

## 9. Dimensioned 2D Technical Drawings (`EQ-INT-010`, `D-02` / `G-08`)

- **Provenance:** `exact-analytical` (`ADR 029` §4, `D-01`, `D-02`, `K-08`)
- **Source:** `packages/interchange/src/2d/{technical-drawing-schema,technical-drawing-layout,technical-drawing-brep}.ts` (`ISO_5455_SCALES`, `resolveAutoDrawingScale`, `generateSectionHatchLines`, `clipCurvesToDetailCircle`, `packDimensionLanes`, `composeTechnicalDrawingSheet`, `generateTechnicalDrawing`)
- **ISO 5455 Standard Auto-Scale Solver (`resolveAutoDrawingScale`):** Given usable drawing area $(W_{\text{use}}, H_{\text{use}})$ (sheet minus margins and title-block/BOM band) and raw unscaled multi-view bounds $(W_{\text{raw}}, H_{\text{raw}})$:
  $$s_{\max} = \min\!\left(\frac{W_{\text{use}}}{W_{\text{raw}}},\; \frac{H_{\text{use}}}{H_{\text{raw}}}\right), \qquad s^* = \max\{\,s \in \text{ISO\_5455\_SCALES} \mid s \le 0.88\,s_{\max}\,\}$$
  where `ISO_5455_SCALES = [10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01]` and the `0.88` safety factor reserves perimeter clearance for dimension lanes and view titles.
- **Planar B-Rep Section Cut & ISO 128-50 45° Scanline Hatching (`generateSectionHatchLines`):** Slices the 3D solid via `BRepKernel::splitShapeWithPlane` inside `try/finally` (`P-13 = 0`), extracts coplanar cut-face outer + inner hole boundary loops, rotates vertices by $-\alpha$ ($\alpha = 45^\circ$), clips horizontal scanlines $y_k = y_{\min} + (k + 0.5)\,p_{\text{hatch}}$ with exact even-odd parity (`0` hatch bleed `> 1e-4 mm` outside cut material), and rotates segments back by $+\alpha$.
- **Analytical Circular Detail Clipping & True-1:1 Dimension Truth (`clipCurvesToDetailCircle`):** Analytically clips line segments (quadratic line-circle) and circular arcs (radical-axis intersection) to circle $(c_x, c_y, R_{\text{clip}})$ to `<= 1e-12 mm`, magnifying plotted curves by relative factor `scaleMultiplier` (`× base scale`) while **always displaying true 1:1 model dimensions** (never `S`-multiplied false values).
- **Collision-Free Greedy Interval-Lane Dimension Packing (`packDimensionLanes`):** Sorts dimensions per `(viewId, side)` innermost-to-outermost per ISO 129-1 §5.3 and assigns the lowest non-overlapping lane $k$ at offset $d_k = 8.0 + 7.0\,k\text{ mm}$ (`0` colliding dimension lines or labels), formatting values in `mm`, `µm`, or `in` (`25.4` exact; horology `0.1 µm` / machining `1 µm` / leather `0.01 mm`; `0.000 µm` round-trip drift).
- **Non-Cut Layer Isolation:** Drawing `SVG` (`width`/`height`/`viewBox` in `mm`) and `AC1015` `DXF` (`$INSUNITS = 4`, `auditDxf` `0` errors) strictly isolate `DIMENSION`, `HATCH`, `TITLEBLOCK`, `BOM`, and `HIDDEN` off `CUT`/`VISIBLE` layers so laser cutters never double-burn annotations, while accepting plain serializable `A-07` `DrawingBomRow[]` with zero `@sjcad/assembly` coupling.

---

## 10. Deterministic 1:1 True-Scale PDF 1.4 Vector Engine (`EQ-INT-011`, `K-08`)

- **Provenance:** `normative` (ISO 32000-1, `D-02`, `K-08`, `E-02`)
- **Source:** `packages/interchange/src/2d/pdf-writer.ts` (`PDF_PT_PER_MM`, `mmToPdfPt`, `arcToCubicBeziers`, `writeVectorPdf14`, `parsePdf14Metrics`)
- **Exact ISO 32000-1 Physical Scale (`PDF_PT_PER_MM`):** With `1 pt = 1/72 in` and exact `1 in = 25.4 mm`:
  $$\text{PDF\_PT\_PER\_MM} = \frac{72}{25.4} = \frac{360}{127} \approx 2.8346456692913384\text{ pt/mm}$$
  Sheet `/MediaBox [0 0 W_pt H_pt]` and all vector coordinates $(x_{\text{pt}}, y_{\text{pt}}) = (x_{\text{mm}} \cdot \text{PDF\_PT\_PER\_MM},\; y_{\text{mm}} \cdot \text{PDF\_PT\_PER\_MM})$ preserve exact 1:1 print scale (`<= 1e-9 mm` `/MediaBox` round-trip, `<= 1e-4 mm` on `100.00 mm` calibration gauge) with zero CSS-DPI distortion.
- **Exact Cubic Bézier Circular Arc Conversion (`arcToCubicBeziers`):** Circular arcs of radius $R$ and sweep $\Delta\theta$ subdivide into sub-arcs of sweep $|\delta| \le 30^\circ$ ($\pi/6\text{ rad}$) with tangent-matching cubic handle length:
  $$k(\delta) = \frac{4}{3}\tan\!\left(\frac{\delta}{4}\right), \qquad \frac{\Delta R_{\max}}{R} \approx \frac{4}{27}\sin^6\!\left(\frac{\delta}{4}\right) \le 3.5 \times 10^{-7}$$
  giving $\le 0.035\text{ }\mu\text{m}$ radial deviation on a $100\text{ mm}$ circle.
- **Zero-Dependency `K-08` Byte Determinism (`writeVectorPdf14` & `parsePdf14Metrics`):** Emits standard Type1 `/Helvetica` & `/Helvetica-Bold` (`0` npm dependencies, `+0 B` WASM), strictly LF-only (`\n`), fixed deterministic `/CreationDate (D:20260101000000Z)` / `/Producer (SJ Cad 1.8.0)` / trailer `/ID` (zero `Date.now()`), `normalizeZero` (`0` `-0.0000`), and exact 10-digit byte-counted `xref` offsets verified by independent read-back parser `parsePdf14Metrics`.

---

## 11. ISO 1101 / ASME Y14.5 GD&T Feature Control Frames & Bridgeport DRO Hole Tables (`EQ-INT-012`, `D-02` Ph. 2)

- **Provenance:** `normative` (ISO 1101 / ASME Y14.5-2018, `ADR 031` §4, `OR-04`, `D-02`)
- **Source:** `packages/interchange/src/2d/{technical-drawing-gdt,technical-drawing-gdt-brep}.ts` (`GDT_CHARACTERISTIC_IDS`, `GDT_VALID_DATUM_LETTER_RE`, `validateGdtDatumLetter`, `validateGdtFeatureControlFrame`, `computeGdtVirtualCondition`, `computeGdtBonusToleranceMm`, `buildGdtSheetOverlay`, `renderBridgeportDroHoleTable`, `generateMultiSheetTechnicalDrawing`)
- **Normative GD&T Grammar Enforcement (`validateGdtDatumLetter`, `validateGdtFeatureControlFrame`):**
  - Supports all 7 Wave 19 geometric characteristics (`flatness`, `perpendicularity`, `parallelism`, `concentricity`, `position`, `circular-runout`, `total-runout`) and material modifiers (`RFS`, `MMC`, `LMC`).
  - Datum letters strictly match `/^[A-HJ-NPR-Z]$/` (rejecting forbidden ISO 1101 / ASME Y14.5 letters `I`, `O`, `Q` and duplicate references, max 3 datums `[A][B][C]`). `flatness` strictly forbids datum references, `diameterZone`, and `MMC`/`LMC`; orientation/location/runout require `>= 1` defined datum; runout strictly forbids `MMC`/`LMC`; `toleranceMm` must be finite and `> 0`.
- **Closed-Form Virtual Condition & Bonus Tolerance (`computeGdtVirtualCondition`, `computeGdtBonusToleranceMm`):**
  - For an internal feature of size (hole) with limits $[D_{\min}, D_{\max}] = [D_{\text{nom}} + \delta_{\text{lo}},\, D_{\text{nom}} + \delta_{\text{hi}}]$:
    $$D_{\text{MMC}} = D_{\min}, \qquad D_{\text{LMC}} = D_{\max}, \qquad VC_{\text{MMC}} = D_{\text{MMC}} - t_{\text{stated}}, \qquad VC_{\text{LMC}} = D_{\text{LMC}} + t_{\text{stated}}$$
  - For an external feature of size (shaft/pin):
    $$D_{\text{MMC}} = D_{\max}, \qquad D_{\text{LMC}} = D_{\min}, \qquad VC_{\text{MMC}} = D_{\text{MMC}} + t_{\text{stated}}, \qquad VC_{\text{LMC}} = D_{\text{LMC}} - t_{\text{stated}}$$
  - Effective tolerance at measured actual mating envelope $D_{\text{actual}} \in [D_{\min}, D_{\max}]$:
    $$t_{\text{eff}} = \begin{cases} t_{\text{stated}} + |D_{\text{actual}} - D_{\text{MMC}}| & \text{if modifier} = \text{MMC} \\ t_{\text{stated}} + |D_{\text{actual}} - D_{\text{LMC}}| & \text{if modifier} = \text{LMC} \\ t_{\text{stated}} & \text{if modifier} = \text{RFS} \end{cases}$$
- **Pure-Vector Symbols & Bridgeport Series I DRO Hole Coordinate Table (`renderBridgeportDroHoleTable`, `generateMultiSheetTechnicalDrawing`):** Every geometric characteristic icon, `Ø`/`Ⓜ`/`Ⓛ` modifier, and filled equilateral Datum Feature Triangle (`base = 3.2 mm`, `height = 3.2 * sqrt(3) / 2`) emits as exact vector `Curve2D` geometry for 3-OS `E-02` parity. On-sheet Bridgeport Series I DRO hole tables apply exact datum subtraction $(X_i, Y_i) = (x_{\text{world},i} - x_0,\; y_{\text{world},i} - y_0)$ and exact `25.4` inch conversion (`X_in = X_mm / 25.4`), check `762 × 305 × 406 mm` travel bounds, emit strictly `0` CNC G/M-code tokens, and isolate all GD&T/centermark/table geometry onto non-cut `construction` layers (`GDT`, `CENTERMARK`, `HOLE_TABLE`) off `CUT`/`VISIBLE`.

---

## 12. Multi-Sheet Vector PDF 1.4 Page-Tree & 1:1 Tiled Registration (`EQ-INT-013`, `D-02` Ph. 2 / `K-08`)

- **Provenance:** `normative` (ISO 32000-1, `ADR 031` §4, `D-02`, `K-08`)
- **Source:** `packages/interchange/src/2d/{pdf-writer,technical-drawing-multisheet}.ts` (`writeMultiPageVectorPdf14`, `parsePdf14Metrics`, `TILE_REGISTRATION_CROSSHAIR_SIZE_MM`, `computeTileGridLayout`, `composeMultiSheetTechnicalDrawing`)
- **Deterministic Multi-Page PDF 1.4 Object Indexing (`writeMultiPageVectorPdf14`):** For $N \ge 1$ sheets, assigns deterministic 1-based object IDs: `1` (`/Catalog`), `2` (`/Pages /Kids [5 0 R ... (3+2N) 0 R] /Count N`), `3` (`/Font /F1` Helvetica), `4` (`/Font /F2` Helvetica-Bold), per-page Page object `objPage(p) = 3 + 2p` with exact `/MediaBox [0 0 W_p*72/25.4 H_p*72/25.4]` and Content Stream `objStream(p) = 4 + 2p`, and Info object `objInfo = 5 + 2N` (`FIXED_PDF_PRODUCER = 'SJ Cad 1.8.0'`, LF-only, deterministic `/ID`). Total `xref` entries equal `6 + 2N` with `0` byte-offset errors verified by `parsePdf14Metrics` (`pageCount === N`, `pageMediaBoxesMm` exact `<= 1e-9 mm`, `K-08` `3×` SHA-256 identical).
- **1:1 Multi-Sheet Tiled Pattern Registration (`computeTileGridLayout`, `'tiled-1to1'`):** For leather patterns or long parts exceeding printable extents $(W_{\text{print}}, H_{\text{print}})$ with overlap $o$ (default `10.0 mm`), tile counts satisfy:
  $$N_x = \left\lceil \frac{W_{\text{part}} - o}{W_{\text{print}} - o} \right\rceil, \qquad N_y = \left\lceil \frac{H_{\text{part}} - o}{H_{\text{print}} - o} \right\rceil$$
  emitting exact `5.0 mm` (`TILE_REGISTRATION_CROSSHAIR_SIZE_MM`) registration crosshairs at shared tile corners and a Sheet Index Grid on every sheet.

---

## 13. ISO 10303-242 Semantic PMI Encoding, Datum Precedence & CAx-IF GVP Coexistence (`EQ-INT-014`, `X-04` / `X-02` / `K-08`)

- **Provenance:** `normative` (ISO 10303-242 / ISO 1101, `ADR 032` §2 & §4, `X-04` promoted `MUST-MATCH` `83/25/4` `109/112`, `X-02`, `K-08`)
- **Source:** `packages/interchange/src/3d/{step-ap242-pmi,step-ap242-pmi-brep}.ts` (`STEP_AP242_DEFAULT_PMI_TOL_ERROR_MM`, `GDT_TO_XCAF_TOLERANCE_KIND`, `XCAF_TO_GDT_CHARACTERISTIC`, `STEP_AP242_TOLERANCE_ENTITY_KEYWORDS`, `convertDrawingGdtToStepPmi`, `normalizeStepAp242PmiPayload`, `auditStepAp242SemanticPmiText`, `compareStepAp242PmiRoundTrip`, `proposeDefaultStepAp242Pmi`, `exportStepAp242WithSemanticPmi`, `verifyStepAp242SemanticPmiRoundTrip`) and `occt-wasm@5.18.6-sjcad.3` (`XCAFDoc_DimTolTool` Ex bindings)
- **Bidirectional ISO 1101 <-> ISO 10303-242 Mapping (`GDT_TO_XCAF_TOLERANCE_KIND`, `STEP_AP242_TOLERANCE_ENTITY_KEYWORDS`):**
  - Maps all 7 Wave 19 `GdtCharacteristicId`s bijectively onto OCCT `XCAFDimTolObjects_GeomToleranceType` and ISO 10303-242 Part 21 entities (`FLATNESS_TOLERANCE`, `PERPENDICULARITY_TOLERANCE`, `PARALLELISM_TOLERANCE`, `CONCENTRICITY_TOLERANCE`, `POSITION_TOLERANCE`, `CIRCULAR_RUNOUT_TOLERANCE`, `TOTAL_RUNOUT_TOLERANCE`), reusing `validateGdtDatumLetter` & `validateGdtFeatureControlFrame` directly with zero grammar duplication.
  - Preserves cylindrical `Ø` tolerance zones (`TOLERANCE_ZONE_FORM`), material condition modifiers (`RFS`, `MMC` -> `MAXIMUM_MATERIAL_REQUIREMENT`, `LMC` -> `LEAST_MATERIAL_REQUIREMENT`), and isolated per-FCF datum precedence (`[A][B][C]` vs `[B][A]`) + per-datum `MMC`/`LMC` modifiers without corrupting shared `XCAFDoc_Datum` labels.
- **Sub-Micron IEEE-754 Round-Trip Bound & CAx-IF GVP v4.6 Coexistence (`compareStepAp242PmiRoundTrip`, `exportStepAp242WithSemanticPmi`):**
  - Tolerance values write in canonical IEEE-754 millimeters (`SI_UNIT(.MILLI.,.METRE.)`), supporting horology tolerances down to `0.0001 mm` (`0.1 µm`), verified on `STEPCAFControl_Reader` readback:
    $$|t_{\text{imported}} - t_{\text{expected}}| \le 10^{-6}\text{ mm} \quad (\text{internal round-trip } \le 10^{-9}\text{ mm})$$
  - `normalizeStepAp242PmiPayload` sorts datums and frames deterministically so `K-08` `3×` repeated exports produce byte-identical SHA-256 digests (`0` wall-clock timestamps).
  - `injectCaxIfValidationProperties` appends `X-02` CAx-IF GVP v4.6 entities monotonically starting at `maxEntityId + 1` with zero `#entity` ID collisions (`volRel <= 1e-6`, `areaRel <= 1e-6`, `centroidErr <= 1e-6 mm`), and `verifyStepAp242SemanticPmiRoundTrip` releases every imported OCCT handle inside `try/finally` (`P-13 = 0`).

---

## 14. Interactive 3D PMI Viewport Annotations, B-Rep Face Anchors & Single-Source MBD Parity (`EQ-INT-015`, Option C True MBD)

- **Provenance:** `exact-analytical` (ISO 1101 / ASME Y14.5 / ISO 10303-242, `ADR 034` §3–§4, `X-04` / `D-02` / `K-08`)
- **Source:** `packages/interchange/src/3d/{pmi-3d-annotations,pmi-3d-brep}.ts` (`PMI_3D_CHARACTERISTIC_GLYPHS`, `normalizeUnitVec3Strict`, `computeDeterministicLeaderLengthMm`, `buildPmi3DAnnotationSceneFromFaces`, `projectPmi3DPointToScreen`, `projectPmi3DCalloutToScreen`, `formatPmi3DCalloutText`, `verifyMbdSingleSourceParity`, `extractPmi3DAnnotationsFromBRep`)
- **Deterministic OCCT B-Rep Face Anchors & Staggered Outward Leaders (`P-13 = 0`, `+0 B` WASM):**
  - `extractPmi3DAnnotationsFromBRep` performs strictly read-only queries (`kernel.getFaceDescriptors(shapeId)`, `kernel.getBoundingBox(shapeId)`), creating zero temporary OCCT shapes (`P-13 = 0`). Each datum or FCF face index $i \in [0, F)$ resolves to its evaluated B-Rep face centroid $\mathbf{c}_i$ (`<= 1e-6 mm`) and strictly normalized outward unit normal $\hat{\mathbf{n}}_i$ (`| ||\hat{\mathbf{n}}_i||_2 - 1 | <= 10^{-9}`), with deterministic diagonal-scaled staggered leader termination:
    $$L_{\text{leader},m} = \operatorname{clamp}(0.18\,D_{\text{bbox}},\,0.4,\,45.0)\cdot(1 + 0.22\,m), \qquad \mathbf{p}_{\text{end}} = \mathbf{c}_i + L_{\text{leader},m}\,\hat{\mathbf{n}}_i$$
  - Datums sort strictly by `label` and callouts by `id` code-unit order for `K-08` reproducibility.
- **Zero-Draw-Call Homogeneous Clip-to-Screen Projection & Backface Hint:**
  - Given column-major view-projection matrix $\mathbf{M}_{\text{VP}} \in \mathbb{R}^{4\times 4}$ and ResizeObserver-cached viewport pixels $(W, H)$ (zero `getBoundingClientRect()` reflows inside orbit rAF, zero `CSS2DRenderer`, zero `CanvasTexture`, `0` extra WebGL draw calls):
    $$\begin{bmatrix} c_x & c_y & c_z & c_w \end{bmatrix}^\top = \mathbf{M}_{\text{VP}} \begin{bmatrix} x & y & z & 1 \end{bmatrix}^\top, \qquad x_{\text{px}} = \frac{c_x/c_w + 1}{2}\,W, \qquad y_{\text{px}} = \frac{1 - c_y/c_w}{2}\,H$$
    $$\text{visible} \iff c_w > 10^{-9} \land |c_z / c_w| \le 1, \qquad \text{backFacing} \iff \hat{\mathbf{n}}_i \cdot \frac{\mathbf{p}_{\text{cam}} - \mathbf{c}_i}{\|\mathbf{p}_{\text{cam}} - \mathbf{c}_i\|_2} < -0.15$$
- **Single-Source-of-Truth MBD Parity (`verifyMbdSingleSourceParity`, `<= 1e-9 mm`):**
  - One unified Worker builder drives `3D PMI Viewport <-> H-04 Stack-Up <-> D-02 2D Drawings <-> X-04 STEP AP242 PMI`, enforcing $\max_j |t_{j,\text{3D}} - t_{j,\text{D02}}| \le 10^{-9}\text{ mm}$ and $\max_j |t_{j,\text{3D}} - t_{j,\text{AP242}}| \le 10^{-9}\text{ mm}$, with exact `0.000 µm` `mm`/`µm`/`in` display parity via `formatPmi3DCalloutText`.

---

## 15. Multi-Ply Specialty Leather Cut-List, Clicker Tonnage & `DFM-L04` Interlock (`EQ-LEATH-013`, Option A)

- **Provenance:** `normative` (`ADR 035` §3–§4, `OR-02`, `OR-11`, `K-08`, `X-06`, `X-07`)
- **Source:** `packages/leather/src/patterns/specialty-cutlist.ts` (`MM2_PER_SQ_FT = 92903.04`, `convertSpecialtyLengthFromMm`, `convertSpecialtyLengthToMm`, `computePolygonPerimeterMm`, `computePatternCuttingRuleMm`, `evaluateMultiPlyClickerTonnage`, `buildSpecialtyCutListReport`)
- **Net Cut Area & Linear Steel Cutting-Rule Summation (`OR-11`):**
  For $M$ cut plies with outer CCW contour $C_j$, interior CW cut holes $\{H_{j,r}\}$, and hardware cut contours $\{K_{j,q}\}$:
  $$A_j = \max\!\left(0,\;|A(C_j)| - \sum_r |A(H_{j,r})| - \sum_q |A(K_{j,q})|\right), \qquad A_{\text{ft}^2} = \frac{A_{\text{mm}^2}}{92{,}903.04}$$
  $$L_{\text{rule,mm}} = \sum_{j=1}^{M}\!\left(P(C_j) + \sum_r P(H_{j,r}) + \sum_q P(K_{j,q})\right), \qquad L_{\text{rule,in}} = \frac{L_{\text{rule,mm}}}{25.4}$$
- **Zero-Fabrication `20T` / `40T` Herman Schwabe Clicker Tonnage (`evaluateMultiPlyClickerTonnage`):**
  When `tonnageFactorTonsPerInch` ($f_{\text{die}}$) is omitted or `null`, reports `tonnageStatus: 'unknown_factor'` and `requiredTonnageTons: null` (never fabricates a tonnage). When supplied ($f_{\text{die}} > 0$), computes $F_{\text{tons}} = f_{\text{die}} \cdot L_{\text{rule,in}}$ and classifies strictly into `'fits-20t'` ($\le 20.0\text{ T}$), `'fits-40t-only'` ($(20.0, 40.0]\text{ T}$), or `'exceeds-40t'` ($> 40.0\text{ T}$).
- **`Trap L1` (`DFM-L04`) CO₂ Laser Toxic/Non-Laserable Hard-Block:**
  Whenever `cutProcess === 'co2-laser'` and ANY ply is flagged `laserCutSafe === false` or matches FKM fluoroelastomer, PVC/vinyl/Kydex, ePTFE/Gore-Tex, chrome-tanned hide, Poron XRD urethane, Neoprene, G10/FR4, Dyneema UHMWPE, Kevlar/aramid, Cryptalloy/Shieldex metallic foil, or 316L stainless/cantle wire, sets `co2LaserBlocked = true`, emits a blocking `DFM-L04 / UNSAFE_LASER_MATERIAL` error, and prescribes an approved cutting fallback (`'wire-cut'`, `'knife-shear'`, or `'clicker-die-hardened'`).
- **1:1 Conversion Fidelity & `K-08 3×` Determinism:**
  All emitted `LeatherPattern2D[]` export via `leatherPatternToExport2DDocument` to `<= 1e-4 mm` true-scale LightBurn SVG and zero-kerf closed `R12/AC1015` clicker-die DXF (`$INSUNITS = 4`), paired with exact `25.4` `mm`/`in`/`µm` display parity (`0.000 µm` round-trip) and deterministic LF-only zero-timestamp Markdown cut-lists (`K-08` `3×` SHA-256 identical).

---

## 16. Bridgeport Series I `OR-04` Edge-Finder Pickup & Multi-Setup DRO Reuse (`EQ-CAM-012` / `EQ-CAM-013`)

- **Zero-Duplication Shop Contract (`setup-sheet.ts` -> `@sjcad/cam`):** Wave 24 Option C (`ADR 036`) composes `BRIDGEPORT_SERIES_I_TRAVEL_MM` (`762 × 305 × 406 mm`, `owner-calibrated`) and `findForbiddenCncCodeTokens` directly from `@sjcad/interchange` inside `@sjcad/cam/src/workholding/` with zero symbol duplication.
- **Physical `OR-04` Guarantee:** Bridgeport Series I manual edge-finder pickup & `Op10 -> Op20` flip-datum DRO Markdown cards (`bridgeport-edge-finder-dro`, `.md`, `0.200 in` / `Ø10.000 mm` wiggler edge finders, `800–1,200 RPM` band, `<= 1,500 RPM` hard ceiling, Acme leadscrew backlash approach rule) are verified by `findForbiddenCncCodeTokens(md).length === 0` (strictly `0` CNC motion/spindle codes) and dual `mm`/`in` exact `25.4` parity (`0.000 µm` drift). See [Chapter 7 §§12–13](./07-cam-toolpaths-simulation-and-posts.md) for the complete `EQ-CAM-012` and `EQ-CAM-013` equations.
- **Wave 27 (`v1.16.0`) Industrial Machinery 1:1 Cam/Linkage & Calculation Sheet Handoff (`EQ-ASSY-006`, `EQ-ASSY-007`):** Radial disc cam lobe contours, 4-bar coupler loci, and shaft-keyway schematics synthesized in `@sjcad/assembly/src/mechanisms/` export directly through the existing `exportAc1015Dxf` (`hlr-dxf`, `$INSUNITS = 4` mm) and `exportLightburnSvg` (`hlr-svg`) pipelines alongside `K-08 3×` deterministic LF-only Markdown engineering calculation sheets (`mechanisms-*-calc-sheet.md`) for Golden Projects `MG-2` (two-stage gear reducer) and `MG-3` (Bridgeport knee-mill fixture plate). See [Chapter 4 §7](./04-assemblies-machinery-and-sheet-metal.md).

---

## 17. Leathercraft Production Hide-Region Yield (`ft²`), Concentric-Arc Interlock & Zero-Fabrication Shop BOM (`EQ-LEATH-015`)

- **Zero-Duplication Shop Cut-Sheet & Press Bridge (`specialty-cutlist.ts` -> `production/hide-yield-and-shop-costing.ts`):** Wave 26 Option A (`ADR 038`) reuses canonical `MM2_PER_SQ_FT = 92,903.04`, `computePatternCuttingRuleMm`, and `evaluateMultiPlyClickerTonnage` directly from `specialty-cutlist.ts` (`0` duplication) to couple graded belt runs, contoured frustum interlock packing (`4.60×` Double Bend capacity gain), and spiral lace-disc offcut recovery directly into `20T` / `40T` Herman Schwabe press tonnage envelopes, `OR-10` `1016 mm` laser pass-through flags, and `DFM-L04` CO₂ laser safety interlocks.
- **Zero-Fabrication Commercial Discipline (`Trap L8`–`Trap L10`):** Omitted hide `$/ft²` pricing emits `costStatus: 'unpriced_todo_owner'` with `null` USD totals (never guessing hide lot cost); omitted clicker die factor emits `tonnageStatus: 'unknown_factor'` with `null` tons; all emitted production `LeatherPattern2D[]` flow directly through `leatherPatternToExport2DDocument` into `1:1` LightBurn SVG, `R12/AC1015` DXF, zero-kerf Clicker-Die DXF, and `HPGL/PLT` exports (`K-08 3×` SHA-256 identical). See [Chapter 3 §6](./03-leathercraft-and-surface-unrolling.md) for complete `EQ-LEATH-014` and `EQ-LEATH-015` derivations.
