# Chapter 3 — Leathercraft Engineering, Surface Unrolling/Squish & 2D Nesting

This chapter covers the differential geometry behind 3D-to-2D surface flattening (`UnrollSrf` / `Squish` / `SquishBack`), parametric leathercraft product engineering (stitch lines, hide tolerance bands, belts, wallets, watch straps, gussets, laminates, hardware, and skiving), and exact Clipper2 Minkowski No-Fit Polygon (NFP) hide nesting.

---

## 1. 4-Tier Surface Unrolling & Flattening (`EQ-LEATH-001`..`EQ-LEATH-003`)

### A. Tier 0 — Dimensionless Developability Gate (`EQ-LEATH-001`)
- **Provenance:** `exact-analytical`
- **Source:** `packages/leather/src/unroll/developability.ts` (`DEVELOPABLE_CURVATURE_THRESHOLD = 1e-3`, `classifyTriangleMesh`, `classifyDevelopability`)

Gauss's *Theorema Egregium* proves a smooth 3D surface can be flattened into 2D without stretching or compression **if and only if** its Gaussian curvature $K \equiv 0$ everywhere. Because $K$ has units $\text{mm}^{-2}$, comparing $|K|$ directly would be scale-dependent. SJ Cad computes the scale-invariant dimensionless developability indicator:
$$\tilde{K}_{\max} = \max(|K|) \cdot A_{\text{surface}} < \mathbf{10^{-3}} \implies \text{developable-ruled}, \qquad \tilde{K}_{\max} \ge 10^{-3} \implies \text{doubly-curved}$$
- **Analytic primitives (`plane`, `cylinder`, `cone`):** $\tilde{K}_{\max} \equiv 0 \to$ `'exact-analytic'`.
- **Ruled surfaces $S(u, v) = A(u) + v\,d(u)$:** Sampled on an $N_u \times 9$ grid ($N_u \ge 17$, central-diff step $h = \max(10^{-6}\Delta u, 10^{-7})$, skipping singular metrics $EG - F^2 < 10^{-10}$):
  $$|K(u,v)| = \frac{\left(A'(u) \cdot \big(d(u) \times d'(u)\big)\right)^2}{(EG - F^2)^2}$$
- **Discrete triangle meshes (Meyer et al. 2003 mixed-Voronoi angle defect):** On interior vertices $i$:
  $$|K_i| = \frac{\left|2\pi - \sum_j \theta_{ij}\right|}{A_{\text{mixed},i}}$$
  where non-obtuse triangles contribute $\frac{1}{8}(l_{01}^2\cot\theta_2 + l_{20}^2\cot\theta_1)$ and obtuse triangles fall back to $0.5\,A_{\text{tri}}$ at the obtuse vertex and $0.25\,A_{\text{tri}}$ at the other two. Degenerate triangles ($2A \le 10^{-12}$) or non-manifold edges ($>2$ incident faces) throw structured `UnrollError`s.

### B. Tier 1 (Analytic) & Tier 2 (Ruled-Strip Rigid Hinge) (`EQ-LEATH-002`)
- **Provenance:** `exact-analytical` (ADR 011 `U-03`)
- **Source:** `packages/leather/src/unroll/{analytic-unroll,ruled-unroll}.ts` (`createConeFrustumInput`, `unrollAnalyticSurface`, `unrollRuledSurface`)
- **Tier 1 Closed-Form Isometric Maps ($0.000\text{ mm}$ area and edge-length error):**
  - **Plane:** $(x, y) = ((p - O)\cdot\hat{e}_x,\; (p - O)\cdot\hat{e}_y)$.
  - **Cylinder ($R, u, v$):** $\Phi(u,v) = (R(u - u_{\min}),\; v - v_{\min})$; closed seam detected at $|(u_{\max} - u_{\min}) - 2\pi| \le 10^{-6}$, emitting paired `seam-left`/`seam-right` vertex indices.
  - **Cone / Frustum ($\alpha = \operatorname{atan2}(|R_b - R_t|, H)$, slant $L = \sqrt{H^2 + (R_b - R_t)^2}$):**
    $$\rho(v) = \frac{R_{\text{ref}}}{\sin\alpha} + v, \qquad \theta(u) = (u - u_{\min})\sin\alpha, \qquad \Phi(u,v) = \big(\rho(v)\cos\theta,\; \rho(v)\sin\theta\big)$$
    Oblique UV curve lengths are integrated via $8 \times 4$-point Gauss-Legendre quadrature on $ds = \sqrt{(\rho\sin\alpha\,\Delta u)^2 + (\Delta v)^2}$; 2D arc chord deflection $\delta \le \min(0.005,\; \text{profile.unrollMaxEdgeErrorMm}/10)$.
- **Tier 2 Developable Ruled-Strip Rigid Hinge (`unrollRuledSurface`):**
  - Adaptively subdivides ruling stations (up to `MAX_ADAPTIVE_STATIONS = 2048`, 12 passes) until sagitta $\le \delta_{\text{sag}}$ and relative chord/arc gap $\le 4 \times 10^{-7}$; splits each quad along its shorter diagonal and unfolds each triangle rigidly via exact circle-intersection trigonometry:
    $$x = \frac{l_{ab}^2 + l_{ac}^2 - l_{bc}^2}{2 l_{ab}}, \qquad y = \sqrt{\max(0,\; l_{ac}^2 - x^2)}, \qquad x_c = x_a + x\hat{e}_1 + y\hat{e}_2$$

### C. Tier 3 — Doubly-Curved `Squish` (LSCM + Asymmetric ARAP) & `SquishBack` (`EQ-LEATH-003`)
- **Provenance:** `empirical-calibrated` (math exact; leather strain limits calibrated via Measurement Kit Tests 3 & 4)
- **Source:** `packages/leather/src/unroll/{squish-solver,unroll-schema,unroll-math,squish-back,hide-flatten-preset,sparse-ldl}.ts` (`squishSurface`, `SQUISH_ELASTICITY_PRESETS`, `svd2x2Signed`, `computeMeshStrainSummary`, `squishBackPoint`, `resolveHideFlattenPreset`)
- **Topology Conditioning:** Computes Euler characteristic $\chi = V - E + T$, validates connected 2-manifold topology, and optionally applies Dijkstra seam cuts (from peak angle-defect vertex to antipodal vertex on closed meshes) or automatic dart relief cuts (from peak interior curvature vertex to nearest boundary when areal strain exceeds threshold).
- **Stage 1 — LSCM Conformal Seed:** Pins the two maximally distant boundary vertices and minimizes Cauchy-Riemann conformal energy $(u_x - v_y)^2 + (u_y + v_x)^2$ weighted by $(2\sqrt{A_{3D}})^{-1}$ via sparse RCM + Tim Davis `LDL^T` (`pivotTol = 1e-24`), followed by orientation check and area normalization $\sqrt{A_{3D}/A_{2D}}$.
- **Stage 2 — Local-Global Asymmetric ARAP:**
  - Pre-factors the clamped cotangent Laplacian $L_{\text{cot}}$ (`MIN_COTANGENT_WEIGHT = 1e-4` guarantees SPD) with boundary stiffness ratio $s_{\text{bnd}} = (w_{b,s} + w_{b,c})/(w_{i,s} + w_{i,c})$.
  - Local step computes per-triangle Jacobian $J_t$ and closed-form 2×2 signed SVD (`svd2x2Signed`) yielding principal stretches $\sigma_1 \ge \sigma_2$.
  - **Asymmetric Target Singular Value $\hat{\sigma}$:** Penalizes stretching vs compression independently (essential for vegetable-tanned leather, which resists stretching far more than gentle edge compression):
    $$\hat{\sigma} = \max\!\left(0.25,\; \begin{cases} 1 + \dfrac{w_c}{w_s + w_c}(\sigma - 1) & \sigma > 1 \\ 1 + \dfrac{w_s}{w_s + w_c}(\sigma - 1) & \sigma \le 1 \end{cases}\right)$$
  - **Built-in `SQUISH_ELASTICITY_PRESETS`:**

| Preset | Interior Stretch $w_s$ | Interior Compress $w_c$ | Boundary Stretch $w_{bs}$ | Boundary Compress $w_{bc}$ | Max Iters | Stop $\Delta$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `rigid` | `1.0` | `1.0` | `1.0` | `1.0` | `40` | `1e-4 mm` |
| `leather-vegtan` | `4.0` | `1.0` | `6.0` | `2.0` | `50` | `1e-4 mm` |
| `leather-chrome` | `1.5` | `2.0` | `2.5` | `3.0` | `50` | `1e-4 mm` |
| `stretch-only` | `1.0` | `100.0` | `1.0` | `100.0` | `80` | `1e-4 mm` |
| `compress-only` | `100.0` | `1.0` | `100.0` | `1.0` | `80` | `1e-4 mm` |

- **Exact Strain & Distortion Readouts (`computeMeshStrainSummary`):**
  - Principal stretches: $\varepsilon_1 = \sigma_1 - 1$, $\varepsilon_2 = \sigma_2 - 1$; areal strain: $\varepsilon_A = \sigma_1\sigma_2 - 1$.
  - `maxLinearStretchPct` $= 100\max_t(\max(0, \sigma_{1,t}-1))$; `maxLinearCompressionPct` $= 100\max_t(\max(0, 1-\sigma_{2,t}))$; `areaDeltaPct` $= 100|A_{2D}-A_{3D}|/A_{3D}$; `invertedTriangleCount` flags any foldover ($\det J_t \le 0$ or $\sigma_2 \le 0$).
  - **Zero-Fabrication Hide Stretch Guard (`hide-flatten-preset.ts`):** All 4 owner hides map to `leather-vegtan`, while `stretchAlongBackbonePct`, `stretchAcrossBackbonePct`, and `wetMoldingStretchLimitPct` stay `undefined` (`withinLimits: undefined`) until supplied from real shop Tests 3 & 4.
- **`SquishBack` 2D-to-3D Pullback (`squish-back.ts`):** Uses exact closed-form analytic inverse on untrimmed Tier 1 surfaces and a `WeakMap`-cached uniform grid ($N_g \in [4, 64]$) + exact 2D barycentric weights on triangulated meshes (`boundaryToleranceMm = 1e-5`, curve splitting at every crossed triangle edge).

---

## 2. Stitch Lines, Hide Library & Parametric Goods (`EQ-LEATH-004`, `EQ-LEATH-005`)

### A. Stitch-Line Engine (`EQ-LEATH-004`)
- **Provenance:** `exact-analytical` (`OR-01`, `L-01`)
- **Source:** `packages/leather/src/stitch-line.ts` (`COBRA_CLASS_4_SPI_MIN = 3`, `COBRA_CLASS_4_SPI_MAX = 22`, `PRICKING_IRON_PITCHES_MM`, `MACHINE_SPI_PRESETS`, `spiToPitchMm`, `pitchMmToSpi`, `generateStitchLine`)
- **Machine SPI $\leftrightarrow$ Millimeter Pitch:**
  $$p_{\text{mm}} = \frac{25.4}{\text{SPI}} \quad (3 \le \text{SPI} \le 22\text{ for Cobra Class 4}), \qquad \text{SPI} = \frac{25.4}{p_{\text{mm}}}$$
  Hand pricking-iron pitches: `2.7, 3.0, 3.38, 3.85, 4.0, 5.0 mm`.
  Machine SPI presets: `heavy-belt-holster` (`5 SPI = 5.08 mm`, `4.0 mm` margin, `#277/#346`), `dress-belt` (`6 SPI = 4.2333 mm`, `3.25 mm`, `#207/#277`), `thin-wallet` (`7 SPI = 3.6286 mm`, `3.0 mm`, `#138/#207`), `watch-strap` (`9 SPI = 2.8222 mm`, `2.5 mm`, `#69`).
- **Corner Anchoring & Redistribution:** Corners trigger where turning angle $\ge 25^\circ$:
  - `'anchor-corners'` / `'uniform'`: $N = \max(1, \operatorname{round}(L_{\text{span}}/p_{\text{target}}))$, $p_{\text{eff}} = L_{\text{span}}/N$ (warns if $|p_{\text{eff}} - p_{\text{target}}|/p_{\text{target}} > 8\%$).
  - `'center-out-symmetric'`: places $N-2$ exact-pitch interior intervals centered on the span, with symmetric end gaps $g = \frac{1}{2}(L_{\text{span}} - (N-2)p_{\text{target}})$ if $g \in [0.5p, 1.5p]$.
  - `'fixed-pitch'`: exact $s_k = s_0 + k\,p_{\text{target}}$.
- **Punch Shapes:** `french-slit`/`french-slant` (`42°` slit, default `1.2 mm`), `diamond` (`45°` rhombus, width `0.45 × holeSize`), `round` (`16`-vertex polygon).

### B. Hide Library, Gussets, Laminates & Product Templates (`EQ-LEATH-005`)
- **Provenance:** `normative` (leather oz standard `1 oz = 1/64 in` + owner specs `OR-06`, `OR-09`, `OR-12`, `OR-13`)
- **Source:** `packages/leather/src/hide-library.ts` & `packages/leather/src/patterns/{seam-allowance,gusset-builder,laminated-layers,belt-template,wallet-template,watch-strap-template,skiving-and-hardware}.ts`
- **Ounce-to-Millimeter & Thickness Stack Bands:**
  $$t_{\text{mm}} = \text{oz} \times \frac{25.4}{64} = 0.396875 \times \text{oz}$$
  Split panels carry $\pm 0.2\text{ mm}$ ($\pm 0.5\text{ oz}$); unsplit hides carry $\pm 0.4\text{ mm}$ ($\pm 1.0\text{ oz}$). Across a multi-ply stack:
  $$T_{\text{nom}} = \sum t_i, \qquad \Delta_{\text{WC}} = \sum \delta_i, \qquad \Delta_{\text{RSS}} = \sqrt{\sum \delta_i^2}$$
  4 stocked owner profiles: Horween veg-retan (`3.5–9 oz`), Wickett & Craig bridle (`4–12 oz`), Tasman veg-tan (`3–10 oz`), WYNY veg-retan (`2.5–8 oz`).
- **Gusset Bend Allowance (`gusset-builder.ts`):** Neutral-axis $k \in [0.35, 0.55]$ (default `0.50`):
  - `exterior-flush`: $L_{\text{gusset}} = L_{\text{parent}} + \Theta_{\text{total}}\,k\,t$, $W = D + 2m$.
  - `turned-interior`: $L = L_{\text{parent-stitch}}$, $W = D + 2m + 2(\frac{\pi}{2} k t)$.
  - `accordion`: adds $2 N_{\text{pleat}}(\frac{\pi}{2} k t)$ to width and emits $2 N_{\text{pleat}} - 1$ alternating valley/peak crease lines plus center V-notch (`2.0 mm`) and synchronized 1:1 stitch holes.
- **Laminated Core Clearance (`laminated-layers.ts`, `OR-06`):** Face/liner expand outward by `roughCutAllowanceMm`; rigid core insets inward by `coreInsetMm` and strictly enforces:
  $$\text{coreInsetMm} - \text{stitchEdgeMarginMm} \ge 1.5\text{ mm} \quad (\text{else throws } \texttt{CORE\_STITCH\_CLEARANCE\_VIOLATION})$$
  Intersecting hardware holes in the core are automatically enlarged by `+0.5 mm` radial clearance.
- **Parametric Product Templates:**
  - **Belts (`belt-template.ts`, `OR-09`):** Widths `25.4, 30.0, 31.75, 35.0, 38.1, 40.0 mm`; US sizes `26–60 in` ($S = 25.4\,\text{size}$), EU `70–130 cm` ($S = 10\,\text{size}$); total length $L = F + S + T$; hole positions $x_k = (F + S) + (k - \frac{n-1}{2})p$ (`dress`: `5 @ 25.4/25.0 mm`; `heavy-gun`: `7 @ 19.05 mm`); keeper strip $L_{\text{keeper}} = 2W + 4t + 12.0\text{ mm}$.
  - **Wallets (`wallet-template.ts`, `OR-12`):** Enforces ISO ID-1 card clearance (`85.6 × 53.98 mm` $\Rightarrow$ `slotWidth - 2*seam >= 86.1 mm`) and US banknote clearance (`155.96 × 66.29 mm` $\Rightarrow$ `outerWidth - 2*seam >= 165.96 mm` on bifolds) with verified 1:1 mating stitch counts.
  - **Watch Straps (`watch-strap-template.ts`):** `dress-standard` (`20/18 mm`, `115/75 mm`) & `heavy-tool` (`22/20 mm`); lug fold allowance $\pi(D_{\text{bar}}/2 + 0.6) + 9.0\text{ mm}$; buckle fold $\pi(D_{\text{bar}}/2 + 0.8) + 10.0\text{ mm}$; keeper $2W_{\text{buckle}} + 4t_{\text{tip}} + 8.0\text{ mm}$.

---

## 3. Exact Minkowski NFP/IFP 2D Hide Nesting (`EQ-LEATH-006`)

- **Provenance:** `exact-analytical` (ADR 011 `L-03`, `L-04`)
- **Source:** `packages/leather/src/nesting/{geometry-2d,nfp,nester}.ts` (`computeExactNfp`, `computeExactIfp`, `nestLeatherPatterns`, `convexMinkowskiSum`)
- **Usable Hide & Spacing Pre-Inflation:**
  $$H_{\text{usable}} = \operatorname{erode}(\partial H,\; m_{\text{border}}) \setminus \bigcup_d D_d, \qquad \delta_{\text{inflate}} = \frac{1}{2}(s_{\text{part}} + K_{\text{laser}}) + 10^{-3}\text{ mm}$$
- **Exact No-Fit Polygon (NFP) & Inner-Fit Polygon (IFP):**
  - Decomposes $A$ and $-B$ into convex polygons (ear-clipping + Hertel-Mehlhorn), computes pairwise $O(|A_i| + |B_j|)$ exact convex Minkowski sums, and unions via Clipper2: $\text{NFP}(A, B) = A \oplus (-B)$.
  - For irregular/concave hides with holes/defects: $\text{IFP}(H, P) = H \setminus \big((\partial H \oplus (-P)) \cup \bigcup_h \text{NFP}(h, P)\big)$.
  - Feasible placement region for part $i$: $F_i = \text{IFP}(H_{\text{usable}}, P_i) \setminus \bigcup_{j < i} \text{NFP}(P_j, P_i)$.
- **Grain-Angle Lock (`±1°`) & Optimization:** Restricts rotations to `'locked-0'`, `'bidirectional-0-180'`, `'orthogonal-90'`, or `'free-step'`, then runs 5 deterministic BLF seed orders + 1-opt polish + deterministic Mulberry32 Simulated Annealing ($T(k) = 80{,}000 \cdot 0.01^{k/K_{\max}}$).
- **Efficiency & Mandatory Post-Verification:**
  $$U_{\text{mat}} = \min\!\left(1,\; \frac{\sum A_{\text{placed}}}{\max(1, N_{\text{sheets}})\cdot A_{\text{usable}}}\right), \qquad U_{\text{bbox}} = \min\!\left(1,\; \frac{A_{\text{placed},0}}{W_{\text{bbox},0} H_{\text{bbox},0}}\right)$$
  Every final layout runs exact Clipper2 overlap and containment verification asserting pairwise overlap area $\le 10^{-5}\text{ mm}^2$ and out-of-bounds area $\le 10^{-5}\text{ mm}^2$.

---

## 4. Multi-Layer Leather Composite Physics, Global Belt Sizing, Stitching Parity & Leather DFM (`EQ-LEATH-007`..`EQ-LEATH-011`, `OR-17`)

### A. Dissimilar-Modulus Neutral Axis & Curved Lamination Kinematics (`EQ-LEATH-007`)
- **Provenance:** `exact-analytical` (`ADR 022` §3, `OR-17`, `L-02`)
- **Source:** `packages/leather/src/patterns/multi-layer-physics.ts` (`CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD = 0.018`, `LeatherLayerStackV2`, `computeDissimilarNeutralAxis`, `computeCurvedLaminationKinematics`)
- **Transformed-Section Neutral Axis ($k_{\text{eff}}$):** In a multi-ply `LeatherLayerStackV2` (`face`, `interlining`, `core`, `hardware-backer`, `liner`) with ply thicknesses $t_i$, elastic moduli $E_i$ (MPa), and midplane heights $y_i$ measured from the inner-bend liner surface ($y = 0$), total thickness $T = \sum_{i=1}^n t_i$:
  $$y_{\text{NA}} = \frac{\sum_{i=1}^{n} E_i t_i y_i}{\sum_{i=1}^{n} E_i t_i}, \qquad k_{\text{eff}} = \frac{y_{\text{NA}}}{T} \in (0, 1)$$
  A stiff outer face or steel/Texon core pulls $k_{\text{eff}}$ away from geometric midpoint `0.50`, shifting neutral-axis length and indicating bimetallic hygroscopic curl risk.
- **Curved Lamination ("Gluing on a Curve") & `1.8%` Buckle Threshold:** Bending a laminated strap by angle $\theta$ (rad) around inner mandrel radius $R_{\text{in}}$ requires pre-bend outer-face and inner-liner length differentials:
  $$\Delta L_{\text{face}} = +\theta\,(1 - k_{\text{eff}})\,T, \qquad \Delta L_{\text{liner}} = -\theta\,k_{\text{eff}}\,T$$
  When laminated flat instead of over a curved mandrel, the inner surface undergoes compressive strain:
  $$\varepsilon_{\text{in}} = -\frac{k_{\text{eff}}\,T}{R_{\text{in}} + k_{\text{eff}}\,T}$$
  Whenever $|\varepsilon_{\text{in}}| > \mathbf{0.018}$ (`1.8%`, `CURVED_LAMINATION_BUCKLE_STRAIN_THRESHOLD`), SJ Cad flags transverse liner rippling/buckling risk and recommends curved-mandrel lamination or an unglued `dry-hinge` slip zone.

### B. Raised *Bombé* Crown Drape, Drop-In Bag Liners & *Rembordé* Corner Notches (`EQ-LEATH-008`)
- **Provenance:** `exact-analytical` (`OR-17`, `L-02`)
- **Source:** `packages/leather/src/patterns/multi-layer-physics.ts` (`computeBombeDrapeExpansion`, `generateBombeLongitudinalProfile`, `computeDropInLinerNegativeEase`, `computeRembordeCornerNotch`)
- **Exact Raised *Bombé* Transverse Width Expansion $\Delta W$** (core chord $c$, crown height $h$, shoulder run $b$):
  - **Trapezoidal filler:** $\Delta W = 2\left(\sqrt{b^2 + h^2} - b\right)$
  - **Circular-arc dome:** $R_d = \dfrac{c^2 + 4h^2}{8h}$, $\theta_d = 2\arcsin\!\left(\dfrac{c}{2 R_d}\right)$, $\Delta W = R_d\,\theta_d - c$
  - **Parabolic dome $y(x) = h(1 - (2x/c)^2)$:** Exact closed-form hyperbolic-sine arc integral:
    $$u = \frac{4h}{c}, \qquad L = \frac{c}{2}\left[\sqrt{1 + u^2} + \frac{\operatorname{asinh}(u)}{u}\right], \qquad \Delta W = L - c$$
- **Bag Liners & Turned-Edge Notches:** `computeDropInLinerNegativeEase` deducts exact shell-thickness clearance so floating drop-in liners nest smoothly without bunching; `computeRembordeCornerNotch` calculates skived pie-wedge corner relief cuts for clean turned edges.

### C. Global Belt Sizing Datums (`D1`–`D4`) & Contoured Frustum Arc (`EQ-LEATH-009`)
- **Provenance:** `exact-analytical` (`OR-09`, `OR-10`, `OR-17`, `L-02`)
- **Source:** `packages/leather/src/patterns/belt-sizing-engine.ts` (`DEFAULT_US_BUCKLE_FOLD_MM = 50.8`, `DEFAULT_EU_BUCKLE_FOLD_MM = 50.0`, `convertBeltDatum`, `computeContouredBeltArc`, `computeBeltBlankLayout`, `convertGlobalBeltSize`)
- **Canonical Four-Datum Belt Conversion (`D1`–`D4`):** Converts losslessly (`<= 1e-12 mm`) across `D1_buckle_fold_to_center` (canonical anchor, US `26–60 in` / EU `70–130 cm`), `D2_buckle_tip_to_center`, `D3_end_to_end_overall` ($D_3 = F + D_1 + T_{\text{tip}}$ with $F = 50.8\text{ mm}$ US / $50.0\text{ mm}$ EU and $T_{\text{tip}} = 139.7\text{ mm}$ US / $150.0\text{ mm}$ EU), and `D4_pant_waist_over_clothing`, incorporating thick-stack neutral-axis circumference growth $+2\pi k_{\text{eff}}(T - T_{\text{ref}})$ (`DEFAULT_BASELINE_DRESS_THICKNESS_MM = 3.2 mm`) and optional IWB holster girth (`+50.8 mm`).
- **Contoured Curved Belt Frustum Arc:** For waist radius $r_{\text{waist}} = S / (2\pi)$ and torso half-cone taper angle $\alpha$, exact developable frustum unroll radius is $R_{\text{unroll}} = r_{\text{waist}} / \sin\alpha$, inner/outer edges $R_{\text{unroll}} \mp W/2$, angular sweep $\phi = L / R_{\text{unroll}}$, and camber rise $R_{\text{unroll}}(1 - \cos(\phi/2))$. Blanks exceeding `1016.0 mm` (`DEFAULT_BELT_LASER_BED_LENGTH_MM`) automatically flag Trotec Speedy 400 pass-through tiling.

### D. Mating-Seam Integer Parity, Turk's Head & Spiral Lace Disc (`EQ-LEATH-010`)
- **Provenance:** `exact-analytical` (`OR-17`, `L-01`)
- **Source:** `packages/leather/src/stitching/{mating-parity,generators,stitch-lace-dfm}.ts` (`solveMatingSeamParity`, `generateTurksHeadGeometry`, `computeSpiralLaceDiscRadius`, `computeStitchLaceBom`)
- **Mating-Seam Integer Hole Parity ($N_A \equiv N_B$):** When two joined leather panels have unequal edge arc lengths $L_A \neq L_B$ (e.g., curved gusset mated to a flat body), `solveMatingSeamParity` locks identical integer interval/hole counts from the mean seam length:
  $$N_A \equiv N_B = \max\!\left(1,\; \operatorname{round}\!\left(\frac{L_A + L_B}{2\,p_{\text{target}}}\right)\right), \qquad p_A = \frac{L_A}{N}, \qquad p_B = \frac{L_B}{N}$$
  guaranteeing 1:1 saddle-stitch / lacing alignment from start hole to final hole (warning when ease mismatch $|L_A - L_B|/\max(L_A, L_B) > 1.5\%$).
- **Turk's Head Knot Coprimality:** A single-strand Turk's Head braid of $L$ leads and $B$ bights is weaveable if and only if $\gcd(L, B) = 1$.
- **Spiral Lace-Disc Blank Conservation:** Cutting continuous lace of length $L_{\text{lace}}$ and width $w$ from a circular hide disc with inner core radius $r_0$ (default `20 mm`, blade-slit rotary cutter) requires exact outer radius:
  $$R_{\text{disc}} = \sqrt{r_0^2 + \frac{L_{\text{lace}}\,w}{\pi}}$$

### E. Leather & Stitch/Lace DFM Safety Rules (`EQ-LEATH-011`)
- **Provenance:** `normative` (`OR-17`, shop safety & Cobra Class 4 / Herman Schwabe press hardware limits)
- **Source:** `packages/leather/src/dfm/leather-dfm.ts`, `packages/leather/src/stitching/stitch-lace-dfm.ts`, `packages/leather/src/materials/material-physics.ts` (`ALL_LEATHER_DFM_RULES`, `COBRA_CLASS_4_MAX_STACK_MM = 22.2`, `validateLeatherStackDFM`, `validateStitchAndLaceFeature`, `isMaterialLaserSafe`)
- **Stack DFM (`DFM-L01`..`DFM-L12`, `12` rules):**
  - **`DFM-L01` vs `DFM-ST-04` Distinction:** `DFM-L01` enforces the nominal core-to-stitch centerline clearance (`>= 2.0 mm` for rigid spring-steel cores, `1.5 mm` standard) on laminated stacks, whereas `DFM-ST-04` enforces the stricter **`>= 3.0 mm`** 2D hole-edge envelope clearance to internal steel-core polygons (and `>= 2.0 mm` to hardware holes) across the `7` stitch/lace rules (`DFM-ST-01`..`DFM-ST-07`).
  - **`DFM-L04` Toxic Fume Hard Interlock (Zero-Byte CO₂ Ban):** Any ply with `laserCutSafe === false` — including **PVC, Kydex, FKM/Viton, Gore-Tex ePTFE, Neoprene, G10/FR4 epoxy, Poron XRD urethane, and spring steel** — triggers a hard `FAIL` and **zero-byte CO₂ laser refusal** (`EQ-INT-007`) to prevent lethal chlorine/HCl/HF/cyanide fume generation. **Chrome-tanned hides** emit a mandatory **HEPA + activated-carbon fume extraction** advisory.
  - **Machine Envelope Locks:** Cobra Class 4 maximum sewing stack height **`22.2 mm` (`7/8 in`)**; Herman Schwabe **`20T` and `40T`** clicker press tonnage verification via exact `2000 / 25.4` bridge (`EQ-INT-007`).

---

## 5. Multi-Ply Specialty Leather Construction Studio (`EQ-LEATH-012`, Option A, `Trap L1`–`L4`)

- **Provenance:** `exact-analytical` (`ADR 035` §3–§4, `L-01`, `L-05`, `K-08`)
- **Source:** `packages/leather/src/patterns/specialty-construction.ts` (`classifyNonLaserableMaterial`, `isPlySafeForCo2Laser`, `buildDefaultSpecialtyStack`, `buildBombeCrownPlyPatterns`, `buildCurvedMandrelPlyPatterns`, `buildDropInBagLinerPatterns`, `buildQuiltedPanelPatterns`, `buildMysteryBraidPatterns`, `buildSpecialtyLeatherConstruction`)
- **5 Cut-Ready Multi-Ply Specialty Modes (CCW-Normalized `LeatherPattern2D[]` feeding `L-04` Nesting & Tier-1 Export):**
  1. **Raised *Bombé* Crown Strap (`bombe-strap`):** Samples `generateBombeLongitudinalProfile` station-by-station along $[0, L]$ to synthesize a variable-width Face Blank $W_{\text{face}}(x) = W_{\text{fin}} + \Delta W(x) + 2\,a_{\text{trim}}$ (`<= 1e-9 mm` analytical closure across `trapezoidal`, `circular-dome`, and `parabolic-dome`), inset skived *Âme* core with ramp/taper creases, and flat liner with matched perimeter stitch lines & centerline V-notches.
  2. **Curved-Mandrel Lamination (`curved-mandrel-strap`):** Computes dissimilar-modulus $k_{\text{eff}}$ and emits exact differential outer/inner lengths $L_{\text{face}} = L_0 + \theta(1 - k_{\text{eff}})T$ and $L_{\text{liner}} = L_0 - \theta k_{\text{eff}} T$ satisfying $L_{\text{face}} - L_{\text{liner}} \equiv \theta T$ (`<= 1e-9 mm`), matched seam parity ($N_A \equiv N_B$, Reverse French Iron $\theta_B = -\theta_A$), `6–10 mm` dry-hinge glue-mask creases whenever $|\varepsilon_{\text{in}}| > 0.018$, and a mandrel assembly jig arc (closed annulus at $360^\circ$).
  3. **Drop-In / *Doublé-Collé* Bag Liner (`drop-in-bag-liner`):** Synthesizes exterior shell, negative-ease liner ($W_{\text{liner}} = W_{\text{shell}} - (2t_{\text{wall}} + E_w)$, $H_{\text{liner}} = H_{\text{shell}} - (t_{\text{wall}} + E_h)$) with linear top-collar blend back to $W_{\text{shell}}$, and shortened inner gusset ($\Delta P = \theta_{\text{total}} t_{\text{wall}}$) locked to exact integer mating-seam parity $N_A \equiv N_B$ with quarter-span V-notches.
  4. **Foam-Compensated Quilted Panel (`quilted-panel`):** Emits Pre-Quilt Oversize Cut Blank $(1 + k_{\text{quilt}})$, Post-Quilt Final Trim Pattern with diamond stitch tracks and corner registration fiducials, and Recessed Foam/Poron Batting Core clamped to `>= 4.0 mm` inside the stitch margin (flagged `laserCutSafe: false` for Poron XRD urethane per `Trap L1`).
  5. **Mystery Braid Strap (`mystery-braid-strap`):** Emits exact length-compensated blank ($f_{\text{veg}} = 1.28$, $f_{\text{chrome}} = 1.18$), `strandCount - 1` internal cut slits, `Ø1.5 mm` CW anti-tear relief circles at every slit terminus, and solid-end fold creases.
- **Physical Conversion Safety Interlocks (`Trap L2`–`L4`):**
  - **`Trap L2` (Faraday RFID & Waterproof Membrane):** Optional `rfidShielding` verifies continuous **`>= 8.0 mm`** card-shadow margin past ISO/IEC 7810 ID-1 (`85.60 × 53.98 mm`) across spine folds (`DFM-RFID-GAP` on gap/split; emits continuous non-laserable Cryptalloy shield ply); optional `waterproofMembrane` enforces **zero stitch penetrations below waterline** and **`18–22 mm`** hot-melt seam tape (`DFM-WATERPROOF-STITCH-LEAK`).
  - **`Trap L3` (Cobra Class 4 Ceiling & Parity):** Worst-case stack thickness including `OR-13` tolerances strictly checked against `COBRA_CLASS_4_MAX_STACK_MM = 22.2 mm` (`DFM-L11` blocking error).
  - **`Trap L4` (316L Metallic / Cantle Wire Anti-Kink):** Optional `metallicLace` verifies $R_{\min} \ge 3d$ (`DFM-WIRE-KINK` blocking error if violated), marks wire non-laserable, and computes curvature-compensated wire lace length $L_{\text{lace}} = L_{\text{run}} + \theta(R_{\min} + d/2)$.

---

## 6. Contoured Frustum Belts, Hardware Fastener Stackup, Edge-Lacing Spiral Discs & Tannery Hide-Region Yield (`EQ-LEATH-014`, `EQ-LEATH-015`, `Trap L5`–`L10`)

### A. Contoured Frustum Belt Arc Synthesis, Fastener Compression/Tear-Out Stackup & Kerf-Compensated Spiral Lace Disc (`EQ-LEATH-014`)
- **Provenance:** `exact-analytical` (`ADR 038` §3–§4, `L-01`, `L-02`, `K-08`)
- **Source:** `packages/leather/src/production/contoured-grading-and-lacing.ts` (`STANDARD_CHICAGO_POST_LENGTHS_MM`, `STANDARD_RIVET_POST_LENGTHS_MM`, `LEATHER_FASTENER_CATALOG`, `buildContouredBeltPattern`, `evaluateHardwareFastenerStackup`, `buildLacingAndSpiralDiscPatterns`, `buildGradedBeltSizeRun`, `buildLeatherProductionWorkbench`)
- **Contoured Frustum Belt Concentric-Arc Mapping & Piecewise $\phi > \pi$ AABB Guard (`Trap L5`):**
  Composes `computeContouredBeltArc` and `computeBeltBlankLayout` to emit a cut-ready concentric-arc `LeatherPattern2D` with polar-arc station mapping $\theta(s) = -\phi/2 + s/R_c$:
  $$r_{\text{waist}} = \frac{S}{2\pi}, \quad R_c = \frac{r_{\text{waist}}}{\sin\alpha}, \quad R_{\text{in}} = R_c - \frac{W}{2}, \quad R_{\text{out}} = R_c + \frac{W}{2}, \quad \phi = \frac{L}{R_c}$$
  $$C_{\text{span}} = \begin{cases} 2 R_{\text{out}} \sin(\phi/2) & \phi \le \pi \\ 2 R_{\text{out}} & \phi > \pi \end{cases}, \qquad H_{\text{AABB}} = \begin{cases} R_{\text{out}} - R_{\text{in}} \cos(\phi/2) & \phi \le \pi \\ R_{\text{out}}(1 - \cos(\phi/2)) & \phi > \pi \end{cases}$$
  $$L_{\text{stitch,in}} = \phi(R_{\text{in}} + m), \quad L_{\text{stitch,out}} = \phi(R_{\text{out}} - m), \quad \Delta L_{\text{stitch}} = \phi(W - 2m)$$
  - *Verified `US 36` / `10°` Reference (`S = 914.4 mm`, `L = 1,104.9 mm`, `W = 38.1 mm`, `m = 3.5 mm`):* $R_c = 838.081239\text{ mm}$, $h_{\text{camber}} = 175.584653\text{ mm}$, $C_{\text{span}} = 1{,}049.938208\text{ mm}$, $H_{\text{AABB}} = 209.693528\text{ mm}$, $\Delta L_{\text{stitch}} = 41.001264\text{ mm}$ (`±3.7%` pitch warp prevented by generating inner and outer stitch arcs independently). Frustum collapse ($R_{\text{in}} < 1.5 W$ or $\alpha \notin [2^\circ, 25^\circ]$) throws `LeatherProductionError`; small waist + steep taper (`US 26` @ `25°`, $\phi = 196.03^\circ > \pi$) is guarded by the piecewise AABB law. Blanks exceeding `1016.0 mm` (`OR-10`) flag laser pass-through tiling.
- **Hardware Fastener Compression Stackup & Strap-End Tear-Out Mechanics (`Trap L6`):**
  Evaluates all `5` commercial `reference-default` fasteners (`chicago-screw`, `double-cap-rivet`, `copper-rivet-burr`, `line-24-snap`, `line-20-snap`) against compressed stack $T_{\text{comp}} = T_{\text{raw}}(1 - c_{\text{comp}})$, effective grip base $T_{\text{base}} = T_{\text{comp}} + t_{\text{burr}}$, and protrusion $p = L_{\text{post}} - T_{\text{base}}$:
  - Chicago screw enforces negative recess $p \in [-1.5, -0.3]\text{ mm}$ (flagging `bottomed-out` when $p > -0.3\text{ mm}$, e.g. `1/4"` `6.35 mm` post on `T_comp = 5.76 mm` vs `3/16"` `4.7625 mm` PASS); tubular rivets and snaps enforce positive clinch $p \in [1.5, 2.5]\text{ mm}$ (`insufficient-clinch` / `post-buckling-bend` / `exceeds-max-stack`); `#9` copper rivet adds `1.2 mm` burr with $p \in [1.5, 3.0]\text{ mm}$.
  - Strap-end shear tear-out and net-section tension check $r_{\text{edge}} = e_{\text{end}}/d_{\text{shank}} \ge r_{\min}$, $A_{\text{shear}} = 2(e_{\text{end}} - d_{\text{shank}}/2)T_{\text{comp}}$, $A_{\text{net}} = (W - n_{\text{across}} d_{\text{shank}})T_{\text{comp}}$, composing `computeHardwareBackerPatch` when reinforcement is needed.
- **Edge-Lacing `2-Yard Rule` Splice Schedule & Kerf-Compensated Archimedean Spiral Lace Disc (`Trap L7`):**
  $$N_{\text{strands}} = \max\!\left(1, \left\lceil\frac{L_{\text{net}}}{L_{\max} - L_{\text{splice}}}\right\rceil\right), \quad L_{\text{gross}} = L_{\text{net}} + (N_{\text{strands}} - 1)L_{\text{splice}} + 2 L_{\text{tail}}, \quad p_{\text{spiral}} = w_{\text{lace}} + w_{\text{kerf}}$$
  Composes `generateLacingPath` and `computeSpiralLaceDiscRadius(L_gross, p_spiral, r_core)`: for `L_net = 3,200 mm`, `L_max = 1,828.8 mm`, `w_lace = 3.175 mm`, `r_core = 20 mm`, CO₂ kerf `0.14 mm` expands $R_{\text{disc}}$ from `61.609495 mm` to **`62.812919 mm`** (`+1.203424 mm`, preventing `4.409%` lace narrowing), verified by polygonal Archimedean spiral integration (`<= 0.5%`).

### B. Tannery Hide-Region Yield (`ft²`), Concentric-Arc Interlock Packing & Zero-Fabrication Shop BOM (`EQ-LEATH-015`)
- **Provenance:** `normative` (`ADR 038` §3–§4, `L-04`, `K-08`, `OR-02`, `OR-13`)
- **Source:** `packages/leather/src/production/hide-yield-and-shop-costing.ts` (`HIDE_CUT_REGION_CATALOG`, `mm2ToSqFt`, `sqFtToMm2`, `getHideCutRegion`, `planHideStripYield`, `buildLeatherProductionBom`, `renderLeatherProductionMarkdown`, `serializeLeatherProductionJson`)
- **Exact Imperial `ft²` Unit Law & Full-Side `220 mm` Belly Exclusion (`Trap L8`):**
  Imports `MM2_PER_SQ_FT = 92,903.04` directly from `specialty-cutlist.ts` (`<= 1e-12` round-trip). Approximating `1 ft² ≈ 100,000 mm²` overstates `mm²/ft²` by **`+7.6391%`** and under-orders hide `ft²` by **`-7.0970%`** (`Double Bend = 18.164099 ft²`, `Full Side = 24.864633 ft²`). On `full-side` (`2,100 × 1,100 mm`), excluding `60 mm` spine + `220 mm` stretchy belly yields `W_usable = 820 mm` (preventing `26.83%` fake width inflation: `5` stretchy belly rows on `38.1 mm` belts and `7` rows on `25.4 mm` dress straps).
- **Concentric-Arc Interlock Packing vs Naive AABB (`Trap L9`):**
  $$N_{\text{AABB}} = \left\lfloor\frac{W_{\text{usable}} + g}{H_{\text{AABB}} + g}\right\rfloor, \qquad N_{\text{interlock}} = 1 + \left\lfloor\frac{W_{\text{usable}} - H_{\text{AABB}}}{W + g}\right\rfloor, \qquad G_{\text{interlock}} = \frac{N_{\text{interlock}}}{N_{\text{AABB}}}$$
  On a Double Bend (`W_usable = 1,150 mm`) with `US 36` `10°` contoured belts (`H_AABB = 209.693528 mm`, `W = 38.1 mm`, `g = 4.0 mm`), interlock packing fits **`23` vs `5` belts/hide = `4.600×`** (`78.26%` waste reduction), while flagging any size exceeding `usableLengthMm` in `unplaceableSizes` (never silently clipped).
- **Zero-Fabrication Shop Costing, Clicker Tonnage & `DFM-L04` Interlock (`Trap L10`):**
  Omitted hide price (`$/ft²`) emits `costStatus: 'unpriced_todo_owner'` (`null` USD); omitted die factor emits `tonnageStatus: 'unknown_factor'` (`null` tons) via `evaluateMultiPlyClickerTonnage` (`20T`/`40T` Herman Schwabe checks); toxic/non-laserable plies preserve the `DFM-L04` CO₂ laser block; Markdown & JSON cut-sheets are `K-08 3×` byte-identical LF-only. Cross-linked in [Chapter 6 §17](./06-interchange-and-physical-manufacturing.md).

---

## 7. Wet-Molding Positive/Negative Tooling Compensation, Cased-Hide Wall-Thinning Blank Synthesis, Turned-Bag Corner Darts & Seam Tension Balance (`EQ-LEATH-016`, `EQ-LEATH-017`, `Trap L11`–`L16`)

### A. Wet-Molding Tooling Clearance, Biaxial Corner Thinning & 3-Pattern Blank Synthesis (`EQ-LEATH-016`)
- **Provenance:** `exact-analytical` (`ADR 041` §3–§4, `LG-4`, `MEASUREMENT-KIT.md` Test 4, `K-08`)
- **Source:** `packages/leather/src/forming/wet-molding-tooling.ts` (`LeatherFormingError`, `KN_PER_US_SHORT_TON`, `REFERENCE_WET_STRETCH_WARN_PCT`, `REFERENCE_WET_STRETCH_CRACK_PCT`, `DEFAULT_WET_COMPRESSION_RATIO`, `DEFAULT_WET_SLIDE_CLEARANCE_MM`, `DEFAULT_DRY_SHRINKAGE_FRACTION`, `evaluateWetMoldTooling`, `buildWetMoldPatternSet`, `renderWetMoldCalculationMarkdown`, `serializeWetMoldReportJson`)
- **Positive Buck & Female Clamp-Frame Cavity Clearance (`Trap L11`):**
  $$t_{\text{wet}} = t_0(1 - c_{\text{wet}}), \qquad g_{\text{rec}} = t_{\text{wet}} + c_{\text{slide}}, \qquad h_{\text{wall}} = H_b - R_e(1 - \sin\theta_d), \qquad \Delta_{\text{draft}} = h_{\text{wall}}\tan\theta_d$$
  $$L_{\text{base}} = L_b + 2\Delta_{\text{draft}}, \quad W_{\text{base}} = W_b + 2\Delta_{\text{draft}}, \quad R_{c,\text{base}} = R_c + \Delta_{\text{draft}}, \quad L_{\text{cav}} = L_{\text{base}} + 2 g_{\text{cand}}, \quad W_{\text{cav}} = W_{\text{base}} + 2 g_{\text{cand}}$$
  - Evaluates cavity fit: `pinch-shear-fail` ($g_{\text{cand}} < 0.85\,t_{\text{wet}}$), `tight-burnish-warn` ($0.85\,t_{\text{wet}} \le g_{\text{cand}} < t_{\text{wet}}$), `ok` ($t_{\text{wet}} \le g_{\text{cand}} \le t_0 + 1.0\text{ mm}$), and `loose-wrinkle-warn` ($g_{\text{cand}} > t_0 + 1.0\text{ mm}$).
- **Sidewall Draw Arc, Biaxial Corner Strain & Volume-Conserving Test 4 Wall Thinning (`Trap L12`):**
  $$s_{\text{wall}} = (R_e + R_f)\!\left(\frac{\pi}{2} - \theta_d\right) + \frac{h_{\text{wall}}}{\cos\theta_d}, \qquad x_{\text{proj}} = (R_e + R_f)\cos\theta_d + \Delta_{\text{draft}}, \qquad \Delta s_{\text{draw}} = s_{\text{wall}} - x_{\text{proj}}$$
  $$\varepsilon_{\text{bend}} = \frac{(1 - k_{\text{wet}})t_{\text{wet}}}{R_e + k_{\text{wet}}t_{\text{wet}}}, \quad \varepsilon_{\text{draw}} = (1 - \eta_{\text{slip}})\frac{\Delta s_{\text{draw}}}{\tfrac{1}{2}\min(L_b, W_b) + s_{\text{wall}}}, \quad \varepsilon_1 = \varepsilon_{\text{bend}} + \varepsilon_{\text{draw}}$$
  $$\varepsilon_{2,\text{crest}} = \frac{(1 - k_{\text{wet}})t_{\text{wet}}}{R_c + k_{\text{wet}}t_{\text{wet}}} + 0.5\varepsilon_{\text{draw}}, \qquad t_{\min} = \frac{t_0}{(1 + \varepsilon_1)(1 + \varepsilon_{2,\text{crest}})}, \qquad \text{Thinning\%} = \frac{t_0 - t_{\min}}{t_0}\times 100$$
  $$\varepsilon_{\text{hoop}} = -\frac{\Delta s_{\text{draw}}}{R_c + s_{\text{wall}}}, \qquad \Delta C_{\text{corner}} = \frac{\pi}{2}\Delta s_{\text{draw}}, \qquad \alpha_{\text{relief}} = \frac{\pi}{2}\max(0, |\varepsilon_{\text{hoop}}| - 0.15)$$
  - *Zero-Fabrication Test 4 Hook:* Retains `sourceTag: 'reference-default'` and `measuredWithinOwnerLimit: null` until the owner provides `measuredWetStretchLimitPct` (`sourceTag: 'owner-measured'`, checking $\max(\varepsilon_1, \varepsilon_{2,\text{crest}}) \le \text{limit}$). Cross-linked with Measurement Kit **Test 4** in [Chapter 8 §1–§2](./08-calibration-accuracy-audit-and-diagnostics.md).
- **Dry-Shrinkage Blank Oversize, Cobra Class 4 Presser-Foot Guard & 3-Pattern 2D CAM (`Trap L13`):**
  $$c_{\text{stitch,min}} = \max(t_0 + 2.0,\; w_{\text{foot,half}} + 0.5), \qquad L_{\text{trim}} = L_{\text{base}} + 2(c_{\text{stitch}} + m_{\text{trim}}), \qquad W_{\text{trim}} = W_{\text{base}} + 2(c_{\text{stitch}} + m_{\text{trim}})$$
  $$L_{\text{blank}} = \frac{L_b + 2s_{\text{wall}} + 2(c_{\text{stitch}} + m_{\text{trim}} + w_{\text{flange}})}{1 - s_{\text{dry}}}, \qquad A_{\text{proj}} = L_{\text{base}}W_{\text{base}} - (4 - \pi)R_{c,\text{base}}^2, \qquad F_{\text{tons}} = \frac{P_{\text{form}}A_{\text{proj}}/1000}{8.896443230521}$$
  - Emits `3` CCW/CW `LeatherPattern2D` patterns (**Pre-Mold Oversize Cased Blank**, **Post-Mold Final Trim & Stitch Template**, **Female Hold-Down Frame** with CW cavity cutout), enforces Zero-Fabrication platen force (`unmeasured_pressure_todo_owner` when `formingPressureMpa` is null; `fits_20t_and_40t` / `requires_40t_only` / `exceeds_40t_press` against Herman Schwabe `20T`/`40T`), and enforces `DFM-L04` CO₂ laser safety.
  - *Verified `LG-4` Holster Baseline A (`L_b=120, W_b=50, H_b=16, R_e=10, R_c=15, theta_d=8°, t_0=2.8 mm`):* $t_{\text{wet}} = 2.380000\text{ mm}$, $g_{\text{rec}} = 2.730000\text{ mm}$, $L_{\text{base}} = 122.077680\text{ mm}$, $L_{\text{cav}} = 127.537680\text{ mm}$, $\varepsilon_1 = 17.765138\%$, $t_{\min} = 2.139761\text{ mm}$ (`23.579952%` thinning), `finishedTrim = 140.077680 × 70.077680 mm`, `preMoldBlank = 234.251734 × 162.823162 mm`.

### B. Turned-Bag (*Piqué Retourné*) Corner Darts, Piping Mechanics & Cobra Class 4 vs Hand Saddle-Stitch Tension Balance (`EQ-LEATH-017`)
- **Provenance:** `exact-analytical` (`ADR 041` §3–§4, `LG-1`, `LG-2`, `LG-3`, `K-08`)
- **Source:** `packages/leather/src/forming/gusset-darts-and-seam-balance.ts` (`evaluateGussetCornerDart`, `buildDartedBagPanelAndPiping`, `evaluateSeamTensionBalance`, `buildLeatherFormingWorkbench`, `renderLeatherFormingMarkdown`, `serializeLeatherFormingJson`)
- **Turned-Corner Seam Bulk, Wrapped Piping Strip & V-Dart Relief Schedule (`Trap L14`):**
  $$t_{\text{seam}} = 2(t_{\text{shell}} + t_{\text{liner}}) + \mathbf{1}_{d_{\text{pipe}}>0}(2t_{\text{wrap}} + d_{\text{pipe}}), \qquad m_{\min,\text{pipe}} = \frac{d_{\text{pipe}}}{2} + t_{\text{wrap}} + 3.0, \qquad W_{\text{pipe}} = \pi(d_{\text{pipe}} + t_{\text{wrap}}) + 2m$$
  $$\Delta L_{\text{excess}} = \begin{cases} 2\theta_c m & R_s \ge m \\ \theta_c(R_s + m) & R_s < m \end{cases}, \qquad N_{\text{darts}} = \max\!\left(1, \left\lceil\frac{\Delta L_{\text{excess}}}{w_{\text{dart,max}}}\right\rceil\right), \qquad w_{\text{dart}} = \frac{\Delta L_{\text{excess}}}{N_{\text{darts}}}, \qquad h_{\text{dart}} = \max(0, m - c_{\text{dart\_stop}})$$
  - Computes `cornerHoopCompressionRatio = excessArc / (theta_c * R_s)` and `dartAngularStepDeg = cornerSweepDeg / N_darts`, evaluates `corner-radius-collapse` (`R_s <= m`) with strict top priority, guards piping cord pinch (`m < m_min,pipe`), and synthesizes cut-ready **Dart-Relieved Curved Bag Panel** + **Piping Bias Strip** `LeatherPattern2D` patterns (`Baseline B`: $W_{\text{pipe}} = 26.367256\text{ mm}$, $\Delta L_{\text{excess}} = 25.132741\text{ mm}$, `7` darts/corner, $\Lambda_{\text{turn}} = 0.195800$).
- **Turn-Inversion Stiffness Index & Edge-Skiving Solver (`Trap L15`):**
  $$t_{\text{seam,eff}} = t_{\text{seam}}(1 - \eta_{\text{skive}}), \qquad \Lambda_{\text{turn}} = \frac{t_{\text{seam,eff}}}{R_s}, \qquad \eta_{\text{skive,req}} = \max\!\left(0,\; 1 - \frac{\Lambda_{\text{ok,max}}R_s}{t_{\text{seam}}}\right)$$
  - Thresholds: `firm-vegtan` ($\Lambda_{\text{ok,max}} = 0.25$, $\Lambda_{\text{warn,max}} = 0.38$) vs `supple-chrome` ($\Lambda_{\text{ok,max}} = 0.40$, $\Lambda_{\text{warn,max}} = 0.55$). Un-skived firm veg-tan ($t_{\text{seam}} = 8.0\text{ mm}$, $R_s = 15\text{ mm}$, $\Lambda_{\text{turn}} = 0.533333$) fails `unturnable-crease-fail` and prescribes $\eta_{\text{skive,req}} = 53.125\%$; skiving `55%` recovers $\Lambda_{\text{turn}} = 0.240000$ (`ok`).
- **Cobra Class 4 `ISO 4915-301` Lockstitch vs Hand Saddle-Stitch Tension Balance & Seam Capacity (`Trap L16`):**
  $$d_{\text{ndl}} = \frac{Nm}{100}, \quad \rho_{\text{clr}} = \frac{d_{\text{ndl}}}{d_{\text{top}}}, \quad T_{\text{top,eff}} = \frac{F_{\text{top}}}{1 + \mu_{\text{drag}}(d_{\text{top}}/d_{\text{ndl}})}, \quad T_{\text{bob,eff}} = \frac{F_{\text{bob}}}{1 + \mu_{\text{drag}}(d_{\text{bob}}/d_{\text{ndl}})}$$
  $$z^* = \frac{T_{\text{bob,eff}}}{T_{\text{top,eff}} + T_{\text{bob,eff}}}, \qquad F_{\text{top,target}} = F_{\text{bob}}\,\frac{1 + \mu_{\text{drag}}(d_{\text{top}}/d_{\text{ndl}})}{1 + \mu_{\text{drag}}(d_{\text{bob}}/d_{\text{ndl}})}$$
  $$F_{\text{seam,thread}} = 2 N_{\text{st}}\eta_{\text{knot}}\min(F_{\text{break,top}}, F_{\text{break,bob}}), \qquad F_{\text{seam,leather}} = L_{\text{seam}}\max\!\left(0, 1 - \frac{d_{\text{hole}}}{p}\right)T\,\tau_{\text{leather}}$$
  - Enforces lockstitch needle clearance $\rho_{\text{clr}} \in [2.6, 4.2]$ (`needle-too-small-fray-skip` / `needle-too-large-gaping-hole`) and knot centering $z^* \in [0.35, 0.65]$ (`knots-on-top` / `knots-on-bottom`; `hand-pull-imbalance` for hand saddle-stitch), distinguishing `singleCutIntegrityRatio = 1.0` (hand saddle stitch, $\eta_{\text{knot}} = 0.80$) vs `0.0` (lockstitch, $\eta_{\text{knot}} = 0.65$). For Cobra Class 4 `#277/#207` (`Nm 200`, `6 SPI`, $F_{\text{bob}} = 10\text{ N}$), $F_{\text{top,target}} = 10.144828\text{ N}$ yields $z^* = 0.500000$. Markdown & JSON sheets are `K-08 3×` byte-identical LF-only.

---

## 8. Zipper-Channel & Curved-Corner Tape Mechanics and Rolled-Handle Core-Wrap, Arch-Bend & D-Ring / Box-X Strap-Chape Load-Path Mechanics (`EQ-LEATH-018`, `EQ-LEATH-019`, `Trap L17`–`Trap L22`)

### 8.1 Zipper-Channel Window, Feasible Stitch Corridor, Curved-Corner Teeth-Jam / Inner Woven-Tape Buckling & End-Tab Fold Mechanics (`EQ-LEATH-018`)
- **Provenance:** `exact-analytical` / `reference-default` (`ADR 044` §3–§4, `LG-2`, `LG-3`, `MG-4`, `K-08`)
- **Source:** `packages/leather/src/closures/zipper-channel-and-corners.ts` (`LeatherClosureError`, `ZIPPER_GAUGE_REFERENCE_CATALOG`, `MIN_ZIPPER_TAPE_ENGAGEMENT_MM`, `WARN_ZIPPER_TAPE_ENGAGEMENT_MM`, `DEFAULT_ZIPPER_FOOT_HALF_WIDTH_MM`, `evaluateZipperChannelAndCorners`, `buildZipperChannelPatternSet`, `renderZipperChannelMarkdown`, `serializeZipperChannelJson`)
- **Recessed Window, Slider Passage Clearance & Cobra Class 4 Presser-Foot Corridor (`Trap L17`):**
  $$h_{\text{win}} = w_t + 2 c_{\text{win}}, \qquad \Delta_{\text{slider,win}} = h_{\text{win}} - w_{\text{slider}}, \qquad y_{\text{stitch}} = \frac{h_{\text{win}}}{2} + m_{\text{win}}$$
  $$e_{\text{tape}} = \frac{w_{\text{tape}}}{2} - y_{\text{stitch}}, \qquad c_{\text{foot,teeth}} = c_{\text{win}} + m_{\text{win}} \ge w_{\text{foot}} + 0.5\text{ mm}, \qquad y_{\text{stitch}} \in \left[\frac{w_t}{2} + w_{\text{foot}} + 0.5,\; \frac{w_{\text{tape}}}{2} - 3.0\right]$$
  - Generic nominal metric zipper gauge envelopes (`#3` coil, `#5`/`#8`/`#10` metal teeth) and Cobra Class 4 narrow zipper foot (`3.2 mm`) carry `sourceTag: 'reference-default'`, flipping strictly to `'owner-measured'` on any caliper or presser-foot override.
  - `sliderWindowClearanceMm` ($\Delta_{\text{slider,win}} = h_{\text{win}} - w_{\text{slider}}$) emits a non-blocking advisory warning when `< 0` (`#3`: `+1.00 mm`, `#5`: `+0.30 mm`, `#8`: `-0.40 mm`, `#10`: `-1.50 mm` at default $c_{\text{win}} = 2.5\text{ mm}$), preserving `Trap L18b` `passed: true`. `e_tape < 3.0 mm` fails `'tape-tearout-fail'` (`Trap L17b`); `c_foot < w_foot + 0.5` fails `presserFootCollision = true` (`Trap L17a`, catching the `5.0 mm` standard harness foot colliding with `#5` metal teeth). An explicit corridor-collapse advisory warning is emitted whenever $y_{\text{stitch,min}} > y_{\text{stitch,max}}$.
- **Curved Zip-Around Corner Teeth-Jam & Inner Woven-Tape Buckling (`Trap L18`):**
  $$g_0 = p_t - L_{\text{tooth}} > 0, \qquad g_{\text{in}} = g_0 - \frac{p_t w_t}{2 R_z}, \qquad R_{z,\text{hard-jam}} = \frac{p_t w_t}{2 g_0}, \qquad R_{z,\min,\text{teeth}} = \frac{p_t w_t}{2(g_0 - g_{\min})}$$
  $$R_{z,\text{collapse}} = \frac{w_{\text{tape}}}{2}, \qquad R_{z,\text{smooth}} = 1.5\frac{w_{\text{tape}}}{2}, \qquad \varepsilon_{\text{tape,in}} = -\frac{w_{\text{tape}}}{2 R_z}\times 100\%, \qquad \Delta L_{\text{tape,in}} = \left(\theta_c\frac{\pi}{180}\right)\frac{w_{\text{tape}}}{2}$$
  - Straight channels ($R_z = \text{null}$) take a zero-branch guard (`g_in = g_0`, `eps = 0`, `dL = 0`, `cornerStatus = 'straight-ok'`). Curved precedence: `g_in < g_min` (`'teeth-jam-fail'`, `Trap L18a` `#8` metal @ `12 mm`: `g_in = 0.081667 < 0.15 mm`), else `R_z <= R_collapse` (`'inner-tape-collapse-fail'`, `Trap L18a-coil` `#3` coil @ `11 mm`: teeth clear `0.244545 >= 0.08 mm` while tape collapses), else `R_z < R_smooth` (`'tape-ripple-warn'`, `Trap L18b` `#8` @ `18 mm`, `passed: true`), else `'ok'`.
- **Slider Parking Clearance, 180° Neutral-Axis End-Tab Fold & 2-Pattern CAM (`Trap L19`):**
  $$L_{\text{park}} = L_{\text{slider}} + c_{\text{stop}}, \qquad L_{\text{usable}} = L_{\text{open}} - L_{\text{park}}, \qquad \Delta L_{\text{tab,fold}} = \pi\!\left(\frac{t_{\text{chain}}}{2} + k_{\text{tab}} t_{\text{tab,fold}}\right), \qquad L_{\text{tab,blank}} = 2 L_{\text{tab,face}} + \Delta L_{\text{tab,fold}}$$
  - `L_usable < 10.0` or `L_usable < 0.5 * L_open` fails `'slider-park-fail'` (`Trap L19`). Emits `2` cut-ready `LeatherPattern2D` patterns (`recessedZipperPanel` with CCW outer & CW interior window cutout `cutHoles[0]`, plus `zipperEndTabChape` with fold creases & flesh-side skive zone) enforcing `DFM-L04` (`classifyNonLaserableMaterial`, non-falsifying geometric `passed`) and `K-08 3×` LF-only Markdown/JSON.

### 8.2 Rolled-Handle Core-Wrap, Arch-Bend & D-Ring / Box-X Strap-Chape Load-Path Mechanics (`EQ-LEATH-019`)
- **Provenance:** `exact-analytical` / `reference-default` (`ADR 044` §3–§4, `LG-3`, `MG-4`, `K-08`)
- **Source:** `packages/leather/src/closures/rolled-handle-and-anchor.ts` (`DEFAULT_HANDLE_CORD_FOOT_MM`, `DEFAULT_CHAPE_ALLOWABLE_BEARING_MPA`, `DEFAULT_ANCHOR_KNOT_EFFICIENCY`, `DEFAULT_ANCHOR_LOAD_SHARE_FACTOR`, `evaluateRolledHandleWrap`, `evaluateDRingChapeAnchor`, `buildHandleAndAnchorPatternSet`, `buildLeatherClosureWorkbench`, `renderLeatherClosureWorkbenchMarkdown`, `serializeLeatherClosureWorkbenchJson`)
- **Rolled-Handle Core-Wrap Neutral-Axis Blank, Outer-Grain Strain & Arch-Bend Buckling (`Trap L20`):**
  $$W_{\text{core,wrap}} = \pi(d_c + 2 k_w t_w), \qquad W_{\text{handle,blank}} = W_{\text{core,wrap}} + 2(m_s + w_e), \qquad \Delta W_{\text{na}} = 2\pi k_w t_w$$
  $$\varepsilon_{\text{wrap,grain}} = \frac{(1 - k_w)t_w}{d_c/2 + k_w t_w}\times 100\%, \qquad D_{\text{out}} = d_c + 2 t_w, \qquad \varepsilon_{\text{arch,in}} = -\frac{D_{\text{out}}}{2 R_{\text{arch}}}\times 100\%, \qquad \Delta L_{\text{arch}} = \left(\theta_{\text{arch}}\frac{\pi}{180}\right) D_{\text{out}}$$
  - Enforces strictly positive `flangeEdgeMarginMm > 0`, Cobra Class 4 cord-foot flange clearance ($m_s \ge w_{\text{foot,cord}} + 0.5\text{ mm}$), outer-grain crack guard (`> 22%` fail `Trap L20a`, `> 16%` warn), and curved-arch underside buckle guard (`|\varepsilon_{\text{arch,in}}| > 18%` fail `Trap L20b`, `> 10%` pre-curve warn). For `BaseL2` (`d_c = 10 mm`, `t_w = 1.6 mm`, `R_arch = 75 mm`), $W_{\text{blank}} = 48.939820\text{ mm}$ ($\Delta W_{\text{na}} = +4.523893\text{ mm}$ over naive flat wrap), $\varepsilon_{\text{grain}} = 15.384615\%$, $\varepsilon_{\text{arch,in}} = -8.800000\%$ (`PASS`).
- **D-Ring Folded Chape Wrap, Bar Bearing Crush & Box-X Structural Load Path vs Top-Row "Postage-Stamp" Perforation (`Trap L21`–`Trap L22`):**
  $$\Delta W_{\text{bar}} = W_{\text{bar,in}} - W_{\text{chape}}, \qquad L_{\text{bar,wrap}} = \pi\!\left(\frac{d_{\text{bar}}}{2} + k_{\text{chape}} t_{\text{fold}}\right), \qquad L_{\text{chape,blank}} = L_{\text{anc}} + L_{\text{ret}} + L_{\text{bar,wrap}}$$
  $$\sigma_{\text{bear}} = \frac{F_{\text{load}}}{W_{\text{chape}} d_{\text{bar}}}, \qquad F_{\text{cap,bear}} = W_{\text{chape}} d_{\text{bar}} \sigma_{\text{bear,allow}}, \qquad F_{\text{cap,fold}} = 2 W_{\text{chape}} t_{\text{fold}} \sigma_{u,\text{leather}}$$
  $$W_{\text{box}} = W_{\text{chape}} - 2 m_{\text{side}}, \qquad n_{\text{horiz}} = \max\!\left(1, \operatorname{Math.round}\!\left(\frac{W_{\text{box}}}{p}\right)\right), \qquad n_{\text{row,holes}} = n_{\text{horiz}} + 1$$
  $$F_{\text{cap,thread}} = 2 N_{\text{st}}\eta_{\text{knot}}\eta_{\text{share}} F_{\text{thread,brk}}, \qquad \phi_{\text{perf}} = \min\!\left(1.0,\; \frac{n_{\text{row,holes}} d_{\text{hole}}}{W_{\text{chape}}}\right), \qquad F_{\text{cap,leather}} = \max(0, W_{\text{chape}} - n_{\text{row,holes}} d_{\text{hole}})\, t_{\text{chape}}\, \sigma_{u,\text{leather}}$$
  - *Eccentric Loaded-Face-Ply Peel Mode:* $F_{\text{cap,leather}}$ uses single loaded-ply thickness $t_{\text{chape}}$ (conservatively modeling eccentric outer-ply peel tear-out across the top stitch row closest to the D-ring bar rather than idealized symmetric $2 t_{\text{chape}}$ load sharing).
  - Enforces discrete ECMAScript `Math.round` stitch counts across `'box-x'`, `'box-only'`, and `'double-bar'`, clamped $\phi_{\text{perf}} \le 1.0$ (`>= 0.45` fails `'postage-stamp-perforation-fail'`, `Trap L22a`), composed two-tier `boxHeightMm` guard (hard throw `> min(L_anc, L_ret)`, advisory warning `> min(L_anc, L_ret) - 2.0`), deterministic strict-`<` governing-mode tie-break (`d-ring-bearing-governed` -> `leather-perforation-governed` -> `thread-shear-governed` -> `fold-crest-tensile-governed`, verified by `Trap L21a`, `Trap L22a`, `Trap L22b-1`, `Trap L22b-2`), and Cobra Class 4 sewn-stack warning ($t_{\text{chape}} + t_{\text{fold}} > \text{COBRA\_CLASS\_4\_MAX\_STACK\_MM} = 22.2\text{ mm}$). Emits `2` CCW `LeatherPattern2D` patterns (`rolledHandleWrapBlank`, `dRingAnchorChape`) and unified `buildLeatherClosureWorkbench` (`2` or `4` patterns, `DFM-L04` `co2LaserBlocked`, `OR-02`/`OR-11` zero-kerf cutting-rule parity, `K-08 3×` LF-only Markdown/JSON).
