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
