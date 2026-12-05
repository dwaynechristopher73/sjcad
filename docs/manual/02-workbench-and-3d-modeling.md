# Chapter 2 — 9-Tab Workbench, 2D Parametric Sketch Solver, 3D B-Rep & NURBS Surfacing

This chapter documents every workbench tab and interaction control in `@sjcad/app`, followed by the exact mathematics behind the 2D parametric constraint solver, NURBS curve/surface evaluator, surface inspection tools, persistent topological naming, and B-Rep boolean safety fallbacks.

---

## 1. Workbench Operational Reference (All 9 Ribbon Tabs)

**Source:** `packages/app/src/ui/ribbon.ts` (`RIBBON_TAB_SPECS`, `RibbonBar`)

### Top Quick-Access Bar
- **File Actions:** `New` (clears remembered FSA handle), `Open` (`.sjcad.json`), `Save` (`Ctrl+S`/`Cmd+S` in-place via FSA or download), live `autosave-status` pill.
- **Global Engineering Context:** Precision Profile selector (`machining` / `horology` / `leather`), Global Display Unit selector (`mm` / `µm` / `in`), quick `Undo` (`Ctrl+Z`) / `Redo` (`Ctrl+Y` or `Ctrl+Shift+Z`), quick `Export STEP`, status pill.

### All 9 Top-Level Ribbon Tabs

| Tab | Tool Groups & Capabilities |
| :--- | :--- |
| **`SOLID`** | **Sketch Features:** Extrude, Revolve · **Create Primitive:** Box, Cylinder, Sphere · **Modify:** Fillet, Chamfer, Shell, Boolean (Union/Subtract/Intersect) · **Construct:** Datum Plane, Datum Axis · **Pattern & Mirror:** Mirror, Linear Pattern, Circular Pattern · **Sweep & Loft:** Loft, Sweep (2D/3D Sketch spines & `SweepMode.Auxiliary` 3D guide rails) · **Solid Tools:** Hole/Thread, Draft, Rib, Split, Scale, Move/Copy, **Mold Comp** (`mold_compensation`, `OR-16`), **Direct Edit** (`directEdit`, `G-11` #4) · **History:** Undo, Redo |
| **`SKETCH`** | **Sketch Session:** New Sketch, Finish, Cancel, Normal To (`N`) · **Draw:** Select (`S`), Line (`L`), Rect (`R`), Circle (`C`), Arc (`A`), Point (`P`), Dimension (`D`), Construction (`X`) · **Constraints (10 core glyphs):** Coincident, Horizontal, Vertical, Parallel, Perpendicular, Tangent, Equal, Concentric, Midpoint, Fix · **More ▾ Popover:** Ellipse, Slots, Polygon, Project, Text, Offset/Trim/Extend/Fillet/Mirror/Pattern, Symmetric, Collinear · **Spline & G2:** CV Spline, Fit Spline, G2 Continuity · **3D Sketch (`G-11` #3):** 3D Sketch spatial curve feature (`spline3d`, `polyline3d`, `arc3d`, `line3d`, `helix3d`, `curveOnSurface3d`) |
| **`LEATHER`** | **Leather Studio** (parametric belts, wallets, watch straps, gussets, laminates, stitch lines, seam allowances, hide nesting) and **Unroll / Squish** 3D-to-2D surface flattening with strain heatmap |
| **`ASSEMBLY`** | Multi-body instance DAG tree, Bill of Materials (BOM), parallel-axis mass/CoM/inertia rollup, and XCAF STEP AP242 assembly export/import |
| **`MACHINERY`** | 19 3D `SE(3)` mates & joints, exact B-Rep interference/clash detection, parametric sheet-metal bends & flat patterns (with Test 5 K-factor override), and exact orthographic HLR 2D drawings |
| **`HOROLOGY`** | Watch gear & pinion builders (involute + epicycloidal/ogival), friction jewel seats & ISO 286 fits, gear-pair mesh cycle verification, and `H-07` turning handoff package export |
| **`CAM`** | Multi-axis toolpaths (2.5D, 3-axis, `3+2`, 5-axis swarf/surface), volumetric Z-Map & Tri-Dexel stock/holder-collision simulation, and `OR-08` 8-dialect CNC post-processors |
| **`INSPECT`** | **Parameters & Calibration:** User Parameters (`fx`), Configurations (`G-11` #1), Surface QA (Zebra, Curvature Map, Curvature Comb, Draft Angle, Deviation), **Shop Calibration Profile** (Tests 1–6 + Material Compensation Overrides), **Offline Virtual Machine Verifier** (`OR-15`) · **Live Readouts:** Visible Volume, Selected Volume, Bounding Box, Tessellation tris/verts, Feature count |
| **`EXPORT`** | **Exact B-Rep (ISO-10303-21):** Schema (`AP214`/`AP242`/`AP203`), Scope (`visible`/`selected`), Export STEP · **Production 2D/3D Interchange:** Tier-1 Export drawer (SVG, DXF, Clicker-Die, HPGL, Tajima `.DST`, STL, 3MF, Bidirectional Material Compensation `OR-16`, Setup Sheet, Bridgeport DRO, Batch Configurations) + **Shop Output Folder** selector |

### Keyboard Shortcuts
- **Global:** `Ctrl+S` / `Cmd+S` Save · `Ctrl+Z` / `Cmd+Z` Undo · `Ctrl+Y` / `Cmd+Shift+Z` Redo · `F1` toggle Universal Hover-Help (`OR-14`) · `Shift+?` (outside text inputs) toggle Universal Hover-Help · `Escape` dismiss Hover-Help / close drawer / cancel active sketch tool.
- **Active 2D Sketch:** `S` Select · `L` Line · `R` Rectangle · `C` Circle · `A` Arc · `P` Point · `D` Dimension · `X` Toggle construction · `N` Align camera normal to sketch plane · `Enter` commit active spline · `Delete`/`Backspace` delete selection.

### Universal Hover-Help Controller (`EQ-CORE-007`, `OR-14`)
- **Provenance:** `exact-analytical` (`ADR 025` §2, `OR-14`)
- **Source:** `packages/app/src/ui/hover-help.ts` (`HOVER_HELP_STORAGE_KEY`, `HOVER_HELP_CATALOG_URL`, `resolveHelpEntry`, `stashNativeTitle`, `createHoverHelpController`)
- **Zero-JS-Bloat External Catalog:** All **`607` exact entries + `29` dynamic prefixes (`636` total keys)** live in `/knowledge/hover-help-v1.json` (`+0 B` `P-18` JS, precached offline by `sw.js`, fetched non-blocking post-ready for `+0 ms` `P-01`), audited by `packages/app/tests/hover-help-coverage.test.ts` and live-DOM E2E for **100% static + live-DOM interactive control coverage** with zero milestone (`M*`) jargon and exact shop-safety accuracy (`DFM-L04`, `OR-16` sign, `0 mm` die kerf, Stage B `+50 mm` air-cut).
- **Deterministic Resolution Precedence (`resolveHelpEntry`):**
  1. Exact or longest-prefix match on `data-help-id`
  2. Exact or longest-prefix match on `data-testid`
  3. Nearest ancestor `[data-help-id], [data-testid]` (only when the interactive child itself carries neither attribute)
- **Modality Guard & Native `title` Stashing (`stashNativeTitle`):** Pointer hover uses **`220 ms` cold / `40 ms` warm dwell** (`0 ms` cancel); keyboard focus opens strictly on `:focus-visible` so mouse clicks never flash phantom tooltips. Native HTML `title` attributes are stashed to `data-native-title` and removed in **both `ON` and `OFF`** toggle states (`sjcad:hover-help-enabled:v1`, default `ON`, toggled via `F1` / `Shift+?` or top-bar button) to eliminate stacked browser tooltips.

### Parametric Mold Compensation Feature (`SOLID -> Mold Comp`, `OR-16`, `EQ-BREP-002`)
- **`mold_compensation` Feature Tree Node:** Available directly under `SOLID -> Mold Comp`, applying Mode B isotropic (`scaleShape`) OR native **anisotropic `[S_x, S_y, S_z]` B-Rep** compensation (`BRepBuilderAPI_GTransform` / `gp_GTrsf` via `occt-wasm@5.18.6-sjcad.2` `gtransformWithHistory`, `EQ-BREP-002`) parametrically inside the feature history with deterministic undo/redo, full `STEP AP242` export support, and `normalizeMoldCompensationParams` validation (`[0.50, 2.00]`). Whenever an active `mold_compensation` feature exists in the evaluated feature tree, its `ActiveMoldCompensationMeta` propagates automatically to Mode A exports so the **Double-Compensation Guard (`EQ-INT-006`)** prevents accidental $S^2$ double-scaling.
- **Exact Anisotropic Affine Matrix & Determinant Volume Conservation (`EQ-BREP-002`):** Given positive axis-aligned scale factors $(S_x, S_y, S_z)$ about anchor $C = (C_x, C_y, C_z)$, `computeAnisotropicScaleMatrix` builds the row-major $3 \times 4$ affine transform:
  $$M = \begin{bmatrix} S_x & 0 & 0 & C_x(1 - S_x) \\ 0 & S_y & 0 & C_y(1 - S_y) \\ 0 & 0 & S_z & C_z(1 - S_z) \end{bmatrix}, \qquad \det(A) = S_x S_y S_z, \qquad V' = |\det(A)|\,V$$
  verified by `computeAffineVolumeDeterminant` (`<= 1e-12`) and exact OCCT B-Rep volume/bounding-box parity (`<= 1e-8` rel volume, `<= 1e-6 mm` planar span, `<= 1e-5 mm` NURBS span).

### Direct Face Edit (`SOLID -> Direct Edit`, `G-11` #4, `EQ-BREP-001`)
- **Provenance:** `exact-analytical` (`ADR 028` §4–§5, `G-11` #4)
- **Source:** `packages/kernel/src/features/direct-edit-schema.ts`, `packages/kernel/src/document/feature-schema.ts` (`computePlanarFaceNormalOffsetMm`, `computeRotationNeutralPlaneNormal`, `normalizeDirectFaceEditParams`)
- **Four Native B-Rep Operations with Persistent Topology History (`F-06`):** Available under `SOLID -> SOLID TOOLS -> Direct Edit` (`kind: 'directEdit'`), reusing `TopologyPickerController` multi-face selection (`INSPECT_FACES`) and honoring all 3 precision profiles (`horology` `1e-4 mm`, `machining` `1e-3 mm`, `leather` `5e-2 mm`):
  1. **Offset Face (`offsetFace`):** Offsets selected planar, cylindrical (enlarging/shrinking holes & bosses), conical, spherical, or freeform faces by signed distance $d$ (`|d| > 1e-6 mm`) via `BRepOffset_MakeOffset::SetOffsetOnFace` (`joinType: 'intersection' | 'arc'`). External boss radius $R' = R + d$; internal bore radius $R_{\text{hole}}' = R_{\text{hole}} - d$.
  2. **Move Face — Translate (`moveFaceTranslate`):** Projects world translation $\vec{\Delta} \in \mathbb{R}^3$ (`\|\vec{\Delta}\|_2 > 10^{-6}\text{ mm}`) onto each planar face's outward unit normal $\hat{n}_F$:
     $$d_F = \vec{\Delta} \cdot \hat{n}_F$$
     rejecting pure in-plane zero-normal displacement (`max |d_F| <= 1e-9 mm`) cleanly.
  3. **Move Face — Rotate (`moveFaceRotate`):** Rotates selected faces by signed angle $\theta$ (`0 < |\theta| < 85^\circ`) about pivot axis $(P_0, \hat{a})$ where $\|\hat{a} \times \hat{n}_F\|_2 > 10^{-6}$ via exact neutral-plane mapping through `BRepOffsetAPI_DraftAngle`:
     $$\hat{n}_{\text{neutral}} = \frac{\hat{a} \times \hat{n}_F}{\|\hat{a} \times \hat{n}_F\|_2}$$
  4. **Delete Face — Heal (`deleteFace`):** Removes bounded features (fillets, chamfers, holes, pockets, bosses) and heals adjacent faces via `BRepAlgoAPI_Defeaturing` (`defeatureWithHistory`, `heal: true`). Unhealable outer walls are explicitly rejected with a structured error (never silent no-op), and any downstream feature referencing a deleted face emits `MISSING_TOPOLOGY_REF` (`F-06`).

---

## 2. Science of the 2D Parametric Sketch Solver (`EQ-SKETCH-001`, `EQ-SKETCH-002`)

### A. Residual Formulation & Characteristic Length Scaling (`EQ-SKETCH-001`)
- **Provenance:** `exact-analytical`
- **Source:** `packages/kernel/src/sketch/solver/constraints.ts` (`compileSketchSystem`, `evaluateCompiledSystem`, `evaluateDrivenValues`)

To combine positional equations (units: `mm`) and angular/curvature equations (units: `rad`, `mm^-1`) in a well-conditioned nonlinear least-squares residual vector $r(x) \in \mathbb{R}^m$, every dimensionless or curvature residual is scaled by the sketch's characteristic bounding-box diagonal:
$$L_{\text{char}} = \operatorname{clamp}(\text{bboxDiag},\; 0.05,\; 1000.0)\text{ mm} \qquad (\text{default } 10.0\text{ mm if empty})$$

Internal equations are pinned first (so QR redundancy attribution never blames internal arc geometry before user constraints):
- Fixed points (`point.fixed === true`, 2 eqs): $x_p - x_0 = 0,\; y_p - y_0 = 0$.
- Every `SketchArcEntity` (2 eqs): $\|P_{\text{start}} - C\|_2 - r = 0,\; \|P_{\text{end}} - C\|_2 - r = 0$.

All **21 user constraint kinds** and their exact canonical residuals:

| # | Constraint | Eqs | Exact Residual Equation(s) |
| :---: | :--- | :---: | :--- |
| 1 | `coincident` | 2 | $x_A - x_B = 0,\; y_A - y_B = 0$ (plus `PointUnionFind` post-solve snapping) |
| 2 | `fix` | 2 | $x_P - x_{\text{fix}} = 0,\; y_P - y_{\text{fix}} = 0$ |
| 3 | `horizontal` | 1 | $y_2 - y_1 = 0$ |
| 4 | `vertical` | 1 | $x_2 - x_1 = 0$ |
| 5 | `parallel` | 1 | $L_{\text{char}}(\hat{u} \times \hat{v}) = 0$ |
| 6 | `perpendicular` | 1 | $L_{\text{char}}(\hat{u} \cdot \hat{v}) = 0$ |
| 7 | `tangent` | 1 | Line-Arc shared endpoint: $L_{\text{char}}(\hat{u}\cdot\hat{v}) = 0$; general Line-Circle: $s\,d_\perp(C, L) - r = 0$; Arc-Arc shared endpoint: $L_{\text{char}}(\hat{u}\times\hat{v}) = 0$; general Circle-Circle: $\|C_2 - C_1\| - (r_1 \pm r_2) = 0$; Spline: $L_{\text{char}}(t_A \times t_B) = 0$ (central-diff Jacobian $h = 10^{-7}\max(1,|x|)$) |
| 8 | `equal` | 1 | Lines: $\|u\| - \|v\| = 0$; Circles/Arcs: $r_1 - r_2 = 0$ |
| 9 | `concentric` | 2 | $x_{C1} - x_{C2} = 0,\; y_{C1} - y_{C2} = 0$ |
| 10 | `midpoint` | 2 | $x_M - \frac{1}{2}(x_1 + x_2) = 0,\; y_M - \frac{1}{2}(y_1 + y_2) = 0$ |
| 11 | `pointOnLine` | 1 | $d_\perp(P, L) = \dfrac{(P - P_1) \times (P_2 - P_1)}{\|P_2 - P_1\|_2} = 0$ |
| 12 | `pointOnCircle` | 1 | $\|P - C\|_2 - r = 0$ |
| 13 | `distance` | 1–2 | Point-point: $\|P_B - P_A\|_2 - d = 0$ (2 eqs coincident if $d=0$); Point-line: $s\,d_\perp(P,L) - d = 0$ |
| 14 | `horizontalDistance` | 1 | $s(x_B - x_A) - d = 0$ |
| 15 | `verticalDistance` | 1 | $s(y_B - y_A) - d = 0$ |
| 16 | `radius` | 1 | $r - r_{\text{target}} = 0$ |
| 17 | `diameter` | 1 | $r - 0.5\,d_{\text{target}} = 0$ |
| 18 | `angle` | 1 | $L_{\text{char}}\operatorname{atan2}((R(\theta)\hat{u}) \times \hat{v},\; (R(\theta)\hat{u}) \cdot \hat{v}) = 0$ |
| 19 | `symmetric` | 2 | $(M - A) \times \hat{u} = 0$ ($M = \frac{1}{2}(P_1+P_2)$) and $(P_2 - P_1) \cdot \hat{u} = 0$ |
| 20 | `collinear` | 2 | $d_\perp(A_2, L_A) = 0,\; d_\perp(B_2, L_A) = 0$ |
| 21 | `g2` | 2–4 | Optional G0 ($P_A - P_B = 0$) + G1 $L_{\text{char}}\operatorname{atan2}(t_A \times t_B, t_A \cdot t_B) = 0$ + G2 $L_{\text{char}}^2(\kappa_A - \kappa_B) = 0$ |

### B. Hybrid Powell Dogleg, LM Fallback, Sparse `LDL^T` & Diagnostics (`EQ-SKETCH-002`)
- **Provenance:** `exact-analytical`
- **Source:** `packages/kernel/src/sketch/solver/{dogleg-solver,sparse-linear-algebra,linear-algebra}.ts` (`createDoglegSketchSolver`, `SparseGramSolver`, `computeRcmOrdering`, `computeSvd`, `computeColumnPivotedQr`)
- **Component Partitioning:** BFS decomposes the sketch into independent connected components. Components with `nc < 24` variables solve via dense One-Sided Jacobi SVD; components with **`nc >= 24`** (`SPARSE_COMPONENT_MIN_VARS = 24`) route to `SparseComponentWorkspace` (CSR + George-Liu 5-pass Reverse Cuthill-McKee ordering + Tim Davis symbolic/numeric `LDL^T`, 16-entry FIFO symbolic cache).
- **Powell Dogleg Trust Region:** Minimizes $\phi(x) = \frac{1}{2}\|r(x)\|_2^2$ starting at $\Delta = 0.5\,L_{\text{char}}$:
  1. Steepest-descent Cauchy step: $p_u = -\dfrac{\|g\|_2^2}{\max(\|J g\|_2^2, 10^{-30})} g$ where $g = J^T r$.
  2. Gauss-Newton step $p_{\text{gn}}$:
     - Dense: minimum-norm SVD pseudoinverse with cutoff $10^{-12}\sigma_{\max}$.
     - Sparse (`mc <= nc`): row-equilibrated ($w_r = 1/\|J_{r,:}\|_2$) normal equations $p = J^T W (W J J^T W)^{-1} W (-r)$ plus **1-step iterative refinement** whenever $\|W(b - Jp)\|_\infty > 10^{-12}\|W b\|_\infty$.
  3. Dogleg path solves $\|p_u + \tau(p_{\text{gn}} - p_u)\|_2^2 = \Delta^2$ ($\tau \in [0, 1]$). Gain ratio $\rho = \text{actRed}/\text{predRed}$ expands $\Delta \leftarrow \max(\Delta, 2\|p\|_2)$ if $\rho > 0.75$ and shrinks $\Delta \leftarrow 0.25\|p\|_2$ if $\rho < 0.25$.
  4. **Levenberg-Marquardt Fallback:** If Dogleg exits with $\|r\|_\infty > \text{solverTol}$, solves $(J^T J + \lambda D^2) p = -g$ ($\lambda_0 = 10^{-3}$, $D_j^2 = \max((J^T J)_{jj}, 10^{-12})$) via Cholesky / sparse `LDL^T`.
- **Smooth Interactive Dragging:** Projects pointer drag onto the Jacobian right nullspace in sub-steps capped at $0.2\,L_{\text{char}}$, then executes a fast **Chord-Newton corrector** reusing the cached sparse factor; accepts strictly if true nonlinear residual $\|r(x+p)\|_\infty \le \text{stopTol}$, else falls back to full sparse Dogleg/LM (`0` drag branch flips in `S-07`).
- **DOF, Redundancy & Conflict Attribution (Phase 3):**
  - Numerical rank cutoff: $\tau_{\text{rank}} = \max(\max(m_c, n_c) \cdot 10^{-10}\sigma_{\max},\; 10^{-12})$.
  - **Under-constrained:** Right-nullspace per-point norm $\sqrt{\|N_x\|^2 + \|N_y\|^2} > 10^{-6}$.
  - **Redundant (`maxRes <= solverTol && rank < m`):** Column-pivoted Householder QR on $J^T$ with internal equations pinned first; trailing columns `rank .. m-1` identify exact `redundantConstraintIds`.
  - **Conflicting (`maxRes > solverTol`):** Projects residual $r$ onto left nullspace $U_0 = U_{:,\text{rank}..m-1}$ to isolate exact conflicting user constraints (`S-04`).

### C. 3D Sketch & Spatial Guide Curves (`G-11` #3, `EQ-SKETCH-003`)
- **Provenance:** `exact-analytical` (`ADR 027` §2, `G-11` #3)
- **Source:** `packages/kernel/src/sketch/sketch3d-schema.ts`, `packages/kernel/src/document/feature-schema.ts` (`computeArc3DCircumcircle`, `computePolyline3DLength`, `computeHelix3DArcLength`, `normalizeSketch3DParams`)
- **Canonical 3D Entity Primitives (Right-Handed Z-Up `mm`):** `line3d`, `polyline3d`, `arc3d`, `spline3d` ($C^2$ not-a-knot cubic B-spline interpolation via `occt.interpolatePoints`), `helix3d` (RH/LH cylindrical helix via `createHelixWireShape`), and `curveOnSurface3d` (face-constrained curve via `createEdgeOnSurfaceShape`), compiled directly to exact OCCT `TopoDS_Edge` / `TopoDS_Wire` / `TopoDS_Compound` with `+0 B` WASM.
- **Exact 3-Point Spatial Circular Arc (`arc3d`):** Given non-collinear $P_1, P_2, P_3 \in \mathbb{R}^3$ with $a = P_2 - P_1$, $b = P_3 - P_1$, $n = a \times b$, and $\|n\|_2 > 10^{-9}\text{ mm}^2$:
  $$C = P_1 + \frac{\|b\|_2^2\,(n \times a) + \|a\|_2^2\,(b \times n)}{2\,\|n\|_2^2}, \qquad R = \|P_1 - C\|_2, \qquad L_{\text{arc}} = R\,\theta$$
  where $\theta \in (0, 2\pi)$ is the swept angle from $P_1$ through $P_2$ to $P_3$ in the orthonormal plane basis $(\hat{e}_1, \hat{e}_2, \hat{e}_3)$ with $\hat{e}_3 = n/\|n\|_2$ (exact to `<= 1e-9 mm` against OCCT `BRepGProp::LinearProperties`).
- **Exact 3D Cylindrical Helix (`helix3d`):** For radius $R > 0$, pitch $P > 0$, height $H > 0$, turns $N = H / P$, handedness $s \in \{+1\text{ (RH)}, -1\text{ (LH)}\}$:
  $$L_{\text{helix}} = N\sqrt{(2\pi R)^2 + P^2} = \frac{H}{P}\sqrt{(2\pi R)^2 + P^2}$$
  A circular cross-section of radius $r < R$ swept normal to the helix without self-intersection satisfies exact Pappus-Guldinus volume $V = \pi r^2 L_{\text{helix}}$.
- **Spatial Polyline (`polyline3d`):** $L_{\text{poly}} = \sum_{i=0}^{k-1}\|P_{i+1} - P_i\|_2$ (plus $\|P_0 - P_k\|_2$ when closed); consecutive vertices must satisfy $\|P_{i+1} - P_i\|_2 > 10^{-6}\text{ mm}$.
- **Sweep Spines, `SweepMode.Auxiliary` Guide Rails & Planar-Only Guard:** Any contiguous `sketch3d` feature feeds `SweepFeatureParams.spine` (`kind: 'sketch3d'`) and/or `SweepFeatureParams.auxSpine` (`SweepMode.Auxiliary` 3D guide rail, aligning the section frame's local X-axis toward the auxiliary curve and preserving $V = A_{\text{profile}} \cdot L_{\text{spine}}$ on parallel constant-section sweeps). Non-planar `sketch3d` features are excluded from STEP solid exports and cleanly rejected by planar-only operations (`extrude`, `revolve`).

---

## 3. Science of NURBS Evaluation, Continuity & Surface QA (`EQ-SURF-001`, `EQ-SURF-002`)

### A. Rational NURBS Derivatives & Fundamental Forms (`EQ-SURF-001`)
- **Provenance:** `exact-analytical` (Piegl & Tiller *The NURBS Book*, Algorithms A2.1, A2.3, A5.1, A9.1, Eq. 9.8)
- **Source:** `packages/kernel/src/surfacing/nurbs-eval.ts` (`evaluateNurbsCurve`, `evaluateNurbsSurface`, `evaluateNurbsSurfaceWithKnots`, `computeDirectionalNormalCurvature`)
- **Rational Curve Quotient Rule:** With homogeneous sum $A(u) = \sum N_i(u) w_i P_i$ and $W(u) = \sum N_i(u) w_i$:
  $$C = \frac{A}{W}, \qquad C' = \frac{A' - W' C}{W}, \qquad C'' = \frac{A'' - 2 W' C' - W'' C}{W}$$
  $$\kappa = \frac{\|C' \times C''\|_2}{\|C'\|_2^3} \quad (\|C'\| > 10^{-12}), \qquad R_{\text{curv}} = \frac{1}{\kappa}$$
- **First & Second Fundamental Forms of a Surface $S(u,v)$:** With unit normal $N = \operatorname{normalize}(S_u \times S_v)$:
  $$E = S_u \cdot S_u,\quad F = S_u \cdot S_v,\quad G = S_v \cdot S_v,\quad \det I = EG - F^2 > 10^{-24}$$
  $$L = S_{uu} \cdot N,\quad M = S_{uv} \cdot N,\quad N_{\text{II}} = S_{vv} \cdot N$$
  - **Gaussian Curvature:** $K = \dfrac{L N_{\text{II}} - M^2}{EG - F^2}$ ($K = 0 \Rightarrow$ locally developable; $K > 0 \Rightarrow$ elliptic/domed; $K < 0 \Rightarrow$ hyperbolic/saddle).
  - **Mean Curvature:** $H = \dfrac{E N_{\text{II}} - 2 F M + G L}{2(EG - F^2)}$.
  - **Principal Curvatures:** $\kappa_{\min} = H - \sqrt{\max(0, H^2 - K)},\quad \kappa_{\max} = H + \sqrt{\max(0, H^2 - K)}$.
  - **Directional Normal Curvature** along tangent $d = \alpha S_u + \beta S_v$: $\kappa_n(d) = \dfrac{L\alpha^2 + 2M\alpha\beta + N_{\text{II}}\beta^2}{E\alpha^2 + 2F\alpha\beta + G\beta^2}$.
- **Gordon Network Surface (`packages/kernel/src/surfacing/surface-builders.ts`):** Pure-TS Boolean-sum surface $S(u,v) = L_U(u,v) + L_V(u,v) - T(u,v)$ (`compatibilityToleranceMm = 0.05 mm`).

### B. Continuity & 5 Surface Inspection Diagnostics (`EQ-SURF-002`)
- **Provenance:** `exact-analytical` (ADR 011 `U-01`)
- **Source:** `packages/kernel/src/surfacing/{continuity,surface-analysis}.ts` (`checkNurbsPatchContinuity`, `computeZebraAnalysisOnMesh`, `computeDraftAngleMap`, `computeCurveCurvatureComb`, `computePointToSurfaceDeviation`)
- **Patch Continuity (`U-01` defaults, 25 samples):**
  - **G0 (Position):** $\|P_A - P_B\|_2 \le \text{brepToleranceMm}$ (default `1e-3 mm`).
  - **G1 (Tangent/Normal):** $\operatorname{atan2}(\|n_A \times n_B\|, n_A \cdot n_B) \cdot \frac{180}{\pi} \le \mathbf{0.05^\circ}$ (requires G0).
  - **G2 (Curvature):** $100 \cdot \dfrac{|\kappa_A - \kappa_B|}{\max(|\kappa_A|, |\kappa_B|, 10^{-6})} \le \mathbf{1.0\%}$ (requires G1).
- **Zebra Stripes:** Reflected ray $R = \operatorname{normalize}(2(N \cdot V)N - V)$, phase $\phi = \arccos(\operatorname{clamp}(R \cdot \hat{a}_{\text{stripe}}, -1, 1))/\pi$, intensity $I = 0.5 + 0.5\cos(2\pi n_{\text{stripes}} \phi)$ (default `12` stripes). Broken stripes = G0 kink; sharp angle at seam = G1 only; smooth continuous band curvature = G2.
- **Draft-Angle & Undercut Map (Casting & Molding):** $\alpha_{\text{draft}} = \arcsin(\operatorname{clamp}(N \cdot \hat{d}_{\text{pull}}, -1, 1))$. Classified `'undercut'` if $< -10^{-4}\text{ rad}$, `'positive'` if $\ge \alpha_{\min} - 10^{-4}$, else `'neutral'`.
- **Curvature Comb & Deviation Map:** Comb tip $P_{\text{tip}} = P + s\,\kappa\,N_{\text{principal}}$ (default `33` samples, scale `10 mm²`); point-to-surface deviation reports signed distance $(P - Q)\cdot N$, min/max/mean, and $\text{RMS} = \sqrt{\frac{1}{N}\sum d_i^2}$.

---

## 4. Persistent Topological Naming & Boolean Safety Guard

- **Persistent Topology (`packages/kernel/src/topology/topology-naming.ts`):** Every B-Rep face receives a deterministic semantic tag propagated through OCCT history (`modifiedIndexed`, `edgeGeneratedIndexed`, `generatedIndexed`, `unmodifiedFaces`, geometric fallback `normalDot >= 0.999`, `dist < 1e-3 mm`, `relArea < 1e-2`). Edges derive canonical tags from adjacent faces (`edge(tagA,tagB)#k`, `seam(tag)#k`, `boundary(tag)#k`). Selector resolution runs 4 strict stages and throws `TopologyOperationError('MISSING_TOPOLOGY_REF')` rather than silently binding the wrong face/edge after an edit.
- **Boolean Simplify Fallback (`packages/kernel/src/adapter/occt-wasm-kernel.ts`):** After any boolean involving a non-planar face with `simplifyAngularTolerance > 0`, SJ Cad calls `occt.isValid(result)`; if OCCT's `ShapeUpgrade_UnifySameDomain` corrupts a curved seam (historically Defect #4 on spheres), it releases the invalid shape and automatically re-executes the boolean with `simplifyAngularTolerance: 0` with zero handle leaks.
