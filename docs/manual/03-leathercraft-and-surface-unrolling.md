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
- **Provenance:** `exact-analytical` (ADR 011 `U-02`, `U-03`)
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
