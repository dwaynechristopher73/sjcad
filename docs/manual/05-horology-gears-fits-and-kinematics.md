# Chapter 5 — Mechanical Horology: Watch Gears, ISO 286 Fits, Tolerance Stacks & Escapements

This chapter documents the micron-scale horological mathematics in `@sjcad/horology`: ISO 53 involute gears, NIHS-20-02 epicycloidal/ogival watch gears (with strict standards provenance locks), normative ISO 286-1:2010 limits and fits, friction jewel press-fits, 1D/3D tolerance stack-up (`WC`/`RSS`/`MRSS`/`Cp`/`Cpk`), N-stage gear trains, three mechanical escapement architectures, the 48-month perpetual calendar cam, and VDA 4955 sub-threshold export advisories.

---

## 1. ISO 53 / DIN 867 Involute Gear Mathematics (`EQ-HORO-001`)

- **Provenance:** `normative` (ISO 53 / DIN 867; ADR 011 `H-01 <= 1e-5 mm` down to $m = 0.05\text{ mm}$)
- **Source:** `packages/horology/src/involute-gear.ts`, `packages/horology/src/gears/involute-gear-builder.ts` (`involute`, `inverseInvolute`, `computeInvoluteGearGeometry`, `analyzeInvoluteGearPair`, `evaluateInvolutePointAtRadius`, `sampleInvoluteFlank`, `buildInvoluteGear3D`)
- **Involute Function & Inverse:**
  $$\operatorname{inv}(\alpha) = \tan\alpha - \alpha \quad \left(\alpha \in [0, \tfrac{\pi}{2} - 10^{-9})\right)$$
  `inverseInvolute(y)` solves $\tan\alpha - \alpha = y$ via Newton-Raphson ($f'(\alpha) = \tan^2\alpha$) to **`1e-13 rad`** (max 64 iterations).
- **Transverse Geometry & Radii** (normal module $m_n \ge 0.05\text{ mm}$, teeth $z \ge 4$, normal pressure angle $\alpha_n = 20^\circ$, helix angle $\beta$, profile shift $x$, addendum $h_a^* = 1.0$, clearance $c^* = 0.25$, tip shortening $k$, backlash $j_t$):
  $$m_t = \frac{m_n}{\cos\beta}, \qquad \alpha_t = \arctan\!\left(\frac{\tan\alpha_n}{\cos\beta}\right)$$
  $$r_p = \frac{1}{2}m_t z, \qquad r_b = r_p\cos\alpha_t, \qquad r_a = r_p + m_n(h_a^* + x - k), \qquad r_f = r_p - m_n(h_a^* + c^* - x)$$
  $$p = \pi m_t, \qquad p_b = p\cos\alpha_t, \qquad s_p = m_t\left(\frac{\pi}{2} + 2x\tan\alpha_n\right) - j_t, \qquad \psi_b = \frac{s_p}{2r_p} + \operatorname{inv}(\alpha_t)$$
- **Undercut Threshold:**
  $$z_{\min} = \frac{2 h_a^* \cos\beta}{\sin^2\alpha_t} \quad (\approx 17.097\text{ for }\alpha=20^\circ,\beta=0), \qquad x_{\min} = h_a^* - \frac{z\sin^2\alpha_t}{2\cos\beta}$$
  Flags `hasUndercut` whenever $x < x_{\min} - 10^{-12}$.
- **Gear Pair Operating Center Distance & Contact Ratio:**
  $$\operatorname{inv}(\alpha_w) = \operatorname{inv}(\alpha_t) + \frac{2(x_1+x_2)\tan\alpha_n}{z_1+z_2}, \qquad a_0 = \frac{1}{2}m_t(z_1+z_2), \qquad a_w = a_0\frac{\cos\alpha_t}{\cos\alpha_w}$$
  $$\varepsilon_\alpha = \frac{\sqrt{r_{a1}^2 - r_{b1}^2} + \sqrt{r_{a2}^2 - r_{b2}^2} - a_w\sin\alpha_w}{p_b} \qquad (\text{warns if }\varepsilon_\alpha < 1.2)$$
- **Parametric Flank & Chebyshev BSpline Sampling:** At radius $r \ge r_b$, roll angle $t = \sqrt{(r/r_b)^2 - 1}$ and $\phi = t - \psi_b$:
  $$(x, y) = r_b\big(\cos\phi + t\sin\phi,\; \sin\phi - t\cos\phi\big)$$
  3D builder uses `25`-point Chebyshev-roll BSpline interpolation (`<= 7.88e-6 mm` max flank error at $m = 10\text{ mm}$), collapses tip arcs $< 10^{-3}\text{ mm}$ cleanly to apex points, and lofts external helical teeth across $K = \max(5, \lceil|\Delta\theta_{\text{twist}}|/0.15\rceil + 3)$ sections where $\Delta\theta_{\text{twist}} = b\tan\beta / r_p$.

---

## 2. Epicycloidal & Ogival Watch Gears & Standards Provenance (`EQ-HORO-002`)

- **Provenance:** `reference-default` (open classical reference until owner registers licensed `NIHSG-20-30` / `AFNOR NF S80-525` table at runtime — zero copyrighted FH tables committed to Git per ADR 016)
- **Source:** `packages/horology/src/gears/{watch-gear-profiles,watch-gear-builder}.ts` (`NIHS_20_02_CLASSICAL_REFERENCE`, `registerWatchGearProfileTable`, `analyzeWatchGearPairDepthing`, `buildSpokeCutoutHoleLoops`)
- **Exact Epicycloid Flank Equations** (rolling circle radius $r_r$ outside pitch circle $r_p$, $k = (r_p + r_r)/r_r$):
  $$x(t) = (r_p + r_r)\cos t - r_r\cos(k t), \qquad y(t) = (r_p + r_r)\sin t - r_r\sin(k t)$$
  Exact roll angle $t$ reaching target radius $r$ solved analytically via the law of cosines:
  $$\phi_c = \arccos\!\left(\operatorname{clamp}\!\left(\frac{(r_p+r_r)^2 + r_r^2 - r^2}{2(r_p+r_r)r_r},\; -1,\; 1\right)\right), \qquad t = \frac{\phi_c\,r_r}{r_p}$$
- **Ogival Circular-Arc Flank:** Convex 3-point arc midpoint displaced outward along the flank normal by sagitta $s = \rho - \sqrt{\max(0, \rho^2 - (\text{chord}/2)^2)}$ (`19`-point BSpline interpolation in epicycloid mode; exact OCCT circular arc in ogival mode).
- **Classical Reference Tooth Factors (`NIHS_20_02_CLASSICAL_REFERENCE`, `normativelyVerified: false`):**
  - Wheel addendum $h_{a,w}^*(z_p)$: `1.20` ($z_p \le 6$), `1.25` ($7$), `1.32` ($\le 9$), `1.40` ($\le 11$), `1.45` ($\ge 12$); dedendum $h_{f,w}^* = h_{a,p}^* + 0.40$; tooth thickness ratio `0.46`.
  - Pinion addendum $h_{a,p}^*(z_p)$: `0.55` semicircular ($\le 7$), `0.70` one-third ogive ($\le 10$), `0.82` full ogive ($\ge 11$); dedendum $h_{f,p}^* = h_{a,w}^* + 0.25$; tooth thickness ratio `0.34 / 0.36 / 0.38`.
  - Meshing pinion phase: $\pi / z_p$ if $z_p$ is even, `0` if $z_p$ is odd.
  - **Runtime Normative Override:** Calling `registerWatchGearProfileTable()` with a licensed table flips `provenance` to `'owner-licensed-table'` and `normativelyVerified` to `true` (the invariant forbids `'classical-reference'` from claiming `normativelyVerified: true`).

---

## 3. Normative ISO 286-1/286-2 Limits & Fits (`EQ-HORO-003`)

- **Provenance:** `normative` (ISO 286-1:2010 Tables 1–3; ADR 011 `H-05` exact `0 µm` error across `(0, 500] mm`)
- **Source:** `packages/horology/src/iso-286.ts`, `packages/horology/src/jewels/horology-assembly-fits.ts` (`ISO_286_MAIN_STEPS`, `getIso286DiameterStep`, `getIso286StandardToleranceUm`, `getIso286ZoneLimits`, `evaluateIso286Fit`, `evaluateBearingHousingHoleLimits`)
- **Nominal Size Steps & Standard Tolerance Factor $i$:** Across the 13 main steps `(0,3], (3,6], (6,10], ..., (400,500] mm` (with $D_{\min}=1\text{ mm}$ for `(0, 3]` per ISO 286-1 Annex A):
  $$D = \sqrt{D_{\min} D_{\max}}, \qquad i = 0.45\,\sqrt[3]{D} + 0.001\,D \quad (\mu\text{m})$$
- **Tolerance Grades `IT5`–`IT18`:** `IT5`–`IT11` come directly from normative ISO 286-1 Table 1; exact decade scaling governs `IT12`–`IT18`: $\text{IT}_g = 10 \times \text{IT}_{g-5}$.
- **Hole & Shaft Zone Deviations:**
  - Hole `H`: $EI = 0,\; ES = +\text{IT}$.
  - Shafts `f, g, h`: upper $es$ from Table 2, $ei = es - \text{IT}$.
  - Shaft `js`: symmetric $\pm \text{IT}/2$ (for odd IT in `IT7`–`IT11`, rounded down to integer $\mu\text{m}$ per ISO 286-1).
  - Shafts `k, m, n, p, s`: lower $ei$ from Table 2 (22 sub-steps for `s`), $es = ei + \text{IT}$.
  - **Bearing Housing Hole Mirror Rule (`K7`, `M7`):** Per ISO 286-1 Table 3, $\Delta = (\text{IT7} - \text{IT6})$ for $D > 3\text{ mm}$ (else `0`), $ES = -ei_{\text{shaft}} + \Delta$, $EI = ES - \text{IT7}$.
- **Fit Evaluation (`evaluateIso286Fit`):**
  $$C_{\max} = ES - ei, \qquad C_{\min} = EI - es, \qquad I_{\max} = \max(0, -C_{\min}), \qquad I_{\min} = \max(0, -C_{\max})$$
  Classified `'clearance'` ($C_{\min} \ge 0$), `'interference'` ($C_{\max} \le 0$), or `'transition'`.

---

## 4. Friction Jewels, Micro-Fasteners & Tolerance Stack-Up (`EQ-HORO-004`, `EQ-HORO-005`)

### A. Friction-Jewel Press-Fit & Shakes (`EQ-HORO-004`)
- **Provenance:** `reference-default` (per `OWNER-INPUTS.md §3.6`, pending per-diameter NIHS 04-04 / Seitz tables)
- **Source:** `packages/horology/src/iso-286.ts`, `packages/horology/src/jewels/{jewel-bearings,micro-fasteners}.ts` (`DEFAULT_FRICTION_JEWEL_INTERFERENCE_MM = 0.01`, `computeFrictionJewelPressFit`, `evaluateJewelBearingFit`, `validateSteadyPinPattern`)
- **Equations & Bounds:**
  $$D_{\text{hole}} = D_{\text{jewel,OD}} - 0.010\text{ mm} \quad (\text{configurable in } [0.002, 0.050]\text{ mm})$$
  - Diametral sideshake: $D_{\text{jewel,hole}} - D_{\text{pivot}} \in [0.005, 0.015]\text{ mm}$.
  - Axial endshake: $z_{\text{mainplateSeat}} + h_{\text{bridgeStand}} - L_{\text{shoulder}} - p_{\text{lower}} - p_{\text{upper}} \in [0.010, 0.030]\text{ mm}$.
  - Oil sink frustum: depth $\min(0.30\,t, 0.40\,w_{\text{radial}})$.
  - **Steady-Pin Foolproof Asymmetry (`validateSteadyPinPattern`):** Default `H7/m6`, min edge clearance `0.20 mm`, exact $180^\circ$ point-reflection check ($2\,\text{pivot} - p$) verifying plates cannot be assembled reversed (`asymmetryToleranceMm = 0.05 mm`).

### B. 1D & 3D Tolerance Stack-Up & Process Capability (`EQ-HORO-005`)
- **Provenance:** `exact-analytical` (ADR 011 `H-04 <= 1e-9 mm`)
- **Source:** `packages/horology/src/tolerance-stack.ts`, `packages/horology/src/jewels/horology-assembly-fits.ts` (`analyzeToleranceStack`, `project3DToleranceContributors`, `analyze3DToleranceStack`)
- For each contributor $i$ with signed sensitivity $s_i = d_i m_i$ (in 3D: $s_i = \text{scale}_i\,(\hat{a}_i \cdot \hat{g})$), nominal $n_i$, upper/lower bilateral deviations $(U_i, L_i)$, midpoint shift $\delta_i = \frac{1}{2}(U_i + L_i)$, half-band $t_i = \frac{1}{2}(U_i - L_i)$, and standard deviation $\sigma_i = t_i / p_{\sigma,i}$ (`normal`, default $p_\sigma = 3$) or $\sigma_i = t_i / \sqrt{3}$ (`uniform`):
  $$G_{\text{nom}} = \sum s_i n_i, \qquad \mu = \sum s_i (n_i + \delta_i), \qquad T_{\text{WC}} = \sum |s_i|\,t_i$$
  $$\sigma_{\text{asm}} = \sqrt{\sum (s_i \sigma_i)^2}, \qquad T_{\text{RSS}} = z_{\text{asm}}\,\sigma_{\text{asm}}, \qquad T_{\text{MRSS}} = k_{\text{Bender}}\,T_{\text{RSS}} \quad (k = 1.5\text{ default})$$
  $$C_p = \frac{\text{USL} - \text{LSL}}{6\sigma_{\text{asm}}}, \qquad C_{pu} = \frac{\text{USL} - \mu}{3\sigma_{\text{asm}}}, \qquad C_{pl} = \frac{\mu - \text{LSL}}{3\sigma_{\text{asm}}}, \qquad C_{pk} = \min(C_{pu}, C_{pl})$$

---

## 5. Going Trains, Escapements, Perpetual Calendar & VDA 4955 (`EQ-HORO-006`..`EQ-HORO-008`)

### A. N-Stage Going Train & `HG-3` Beat Rate (`EQ-HORO-006`)
- **Provenance:** `exact-analytical` (ADR 011 `A-08 <= 1e-9` relative ratio error)
- **Source:** `packages/horology/src/kinematics/{gear-train-kinematics,hg3-movement}.ts` (`simulateGearTrainKinematics`, `HG3_ENVELOPE_SPECS`, `createHg3GoingTrainSpec`)
- Stage signed ratio $r_i = s_{\text{mesh}}(Z_{\text{driver}}/Z_{\text{driven}})$ ($s_{\text{mesh}} = -1$ external, $+1$ internal), cumulative $R_k = \prod_{j\le k} r_j$, net output torque $\tau_{\text{net}} = (\tau_{\text{in}}/|R_{\text{tot}}|)\prod\eta_i$ (default $\eta_i = 0.92$), and beat rate (with center wheel at $1\text{ rev/h}$):
  $$\text{VPH (A/h)} = 2 \cdot Z_{\text{escape}} \cdot \left|R_{\text{center}\to\text{escape}}\right|$$
- **Clean-Room `HG-3` (`SJ-HG3-16.5L`, Ø`36.6 × 4.5 mm`, 17 jewels, 46.67 h power reserve):** Barrel `80T -> 12T` (`-20/3`), Center `64T -> 8T` (`-8`), Third `75T -> 10T` (`-7.5`), Fourth `80T -> 8T` (`-10`) $\Rightarrow R_{\text{center}\to\text{escape}} = -600$, $R_{\text{barrel}\to\text{escape}} = +4000$, beat rate $= 2 \times 15 \times 600 = \mathbf{18{,}000\text{ A/h}}$ ($2.5\text{ Hz}$) exact.

### B. Three Escapement Architectures & 48-Month Perpetual Calendar (`EQ-HORO-007`)
- **Provenance:** `exact-analytical`
- **Source:** `packages/horology/src/kinematics/{escapements,perpetual-calendar}.ts` (`analyzeSwissLeverEscapement`, `analyzeCoAxialEscapement`, `analyzeChronometerDetentEscapement`, `buildPerpetualCalendarCamProfile`)
- **Ruby-Steel Friction:** $\mu = 0.12 \Rightarrow \phi_{\text{friction}} = \arctan(0.12) \approx 6.8428^\circ$; positive draw requires $\theta_{\text{draw}} - \arctan(\mu) > 0$.
- **Swiss Lever (`15T`, `2.5T` span $\theta_{\text{span}} = 60^\circ$):** Escape-to-pallet center distance $d_{ep} = R_{\text{tip}} / \cos(\theta_{\text{span}}/2)$, half-beat $180^\circ/Z_e = 12^\circ$, escape impulse $12^\circ - \theta_{\text{drop}} = 10.5^\circ$, total pallet lift $10^\circ$, banking pin angular limits $[-5^\circ, +5^\circ]$ verified via `solveAssemblyMatesV2`. Also models **Co-Axial** (`8T`, `22.5°` half-beat, CW direct-radial vs CCW indirect-tangential impulse) and **Chronometer Detent** (`15T`, `24°` single-beat, `0°` return-swing impulse).
- **48-Month Perpetual Calendar Cam:** Exact 4-year Gregorian cycle (`1,461` days: Year 0 Feb `29`, Years 1–3 Feb `28`), sector angle $2\pi/48 = 7.5^\circ$ (`80%` dwell `6.0°` + `20%` cycloidal ramp `1.5°`), extra date-star jumps $= 31 - \text{daysInMonth} \in \{0,1,2,3\}$ mapped to lifts `{0.0, 0.3, 0.6, 0.9} mm` (`maxLiftErrorMm <= 1e-6 mm` across all 96 probes).

### C. VDA 4955 Micro-Feature Advisory & `H-07` Turning / Swiss-Type Lathe CAM (`EQ-HORO-008`)
- **Provenance:** `normative` (`VDA 4955` = `0.020 mm`; ADR 011 `H-06`, `H-07`; ADR 030 §4)
- **Source:** `packages/horology/src/quality/vda4955-report.ts` (`analyzeVda4955SubThresholdFeatures`)
- Flags non-pole edges with $10^{-12} < L < 0.020\text{ mm}$ and faces with $A < 4 \times 10^{-4}\text{ mm}^2$ as non-blocking advisories when exporting micro-scale watch gears (e.g., `m = 0.05 mm` tooth tip lands `~0.0136 mm`) to external CAD/CAM systems. As of `v1.7.0`, **`H-07` / `G-09` native 2-axis turning & Swiss-type lathe CAM** ships directly inside `@sjcad/cam` (see Chapter 7 §8–§9, `EQ-CAM-008` & `EQ-CAM-009`) for watch arbors, pinions, pivots, and NIHS `06-10` micro-screws down to `0.1 µm` (`<= 1e-4 mm`) with Swiss guide-bushing Z-zone sequencing (`L_zone <= 3 * D_stock`), constant-chip-area threading, and independent 3-dialect FK back-plot verification, alongside the Tier-1 **Turning Handoff Bundle** (exact AP242 STEP + JSON/Markdown setup sheet with datums and ISO 286 fits).

### D. 3D PMI-to-`H-04` Tolerance Stack-Up Link (`EQ-HORO-009`, Option C True MBD)
- **Provenance:** `normative` (ASME Y14.5-2018 / ISO 1101 / `ADR 034` §3; `H-04` / `X-04`)
- **Source:** `packages/horology/src/pmi-tolerance-link.ts`, `packages/horology/src/tolerance-stack.ts` (`convertPmiFrameToH04Contributor`, `evaluatePmiLinkedToleranceStack`, `buildDefaultMbdStackBindingsFromScene`, `analyzeToleranceStack`)
- Directly bridges canonical ISO 10303-242 / 3D PMI Feature Control Frames (`StepAp242PmiPayload` or `Pmi3DAnnotationScene`) into `H-04` Worst-Case, RSS, Modified RSS (`k = 1.5`), and `Cp`/`Cpu`/`Cpl`/`Cpk` capability analysis with explicit per-contributor provenance:
  - **Factor-of-2 Diametral `Ø` Radial / Planar Bilateral Base Half-Band:** Both cylindrical `Ø t` tolerance zones and planar total zones `t` project onto a 1D linear stack-up axis as bilateral half-band $b_{\text{base}} = t / 2$ (never `±t`!):
    $$b_{\text{base},j} = \frac{t_j}{2}$$
  - **Exact `MMC` / `LMC` Radial Bonus Half-Band:** Bonus is strictly `0` on `RFS`, `flatness`, `circular-runout`, `total-runout`, `concentricity` (ASME Y14.5-2009 §7.6.4), or `bonusMode === 'none'`. On eligible features of size with limits $[D_{\min}, D_{\max}]$ and measured actual size $D_{\text{act}} \in [D_{\min}, D_{\max}]$:
    $$b_{\text{bonus},j} = \begin{cases} \dfrac{|D_{\text{act}} - D_{\text{MMC}}|}{2} & (M_j = \text{MMC},\;\text{at-actual}) \\ \dfrac{|D_{\text{act}} - D_{\text{LMC}}|}{2} & (M_j = \text{LMC},\;\text{at-actual}) \\ \dfrac{D_{\max} - D_{\min}}{2} & (M_j \in \{\text{MMC},\text{LMC}\},\;\text{worst-case-max}) \\ 0 & (\text{otherwise}) \end{cases}, \qquad b_{\text{total},j} = b_{\text{base},j} + b_{\text{bonus},j}$$
  - **Closed-Form Loop Evaluation (`<= 1e-9 mm` across `horology` `0.1 µm`, `machining` `1 µm`, `leather` `0.05 mm`):** Delegates read-only to `analyzeToleranceStack` with signed sensitivities $s_j m_j$ (`m_j = |n_face · u_gap|` for 3D planar projection, `1.0` for diametral zones), preserving exact `sum(varianceContributionPct) === 100` and live `PASS -> FAIL` capability flips when any linked PMI tolerance widens.

> **`v1.2.0` Cross-References:** Cast precious-metal watch cases (`HG-1`, Ag925/Au/bronze) apply exact reciprocal compensation $S = 1/(1+\delta)$ (`OR-16`, `EQ-INT-006`) and verify STL/3MF watertightness, `0.019 mm` Elegoo Saturn 4 Ultra XY pixel resolution, and `>= 10.0 mm` investment flask clearance via `VM-3DP` (`OR-15`, `EQ-INT-008`); CNC-machined mainplates and bridges enforce horology-grade `<= 1e-4 mm` tip verification in `VM-CNC` (`EQ-CAM-007`).

---

## 6. Mainspring Barrel Torque, Power Reserve & Balance-Escapement Chronometry (`EQ-HORO-010`, `EQ-HORO-011`)

Wave 25 (`v1.14.0`, [ADR 037](../decisions/037-wave-25-v1-14-architecture.md)) extends the Horology Workbench with pure IEEE-754 TypeScript chronometry and power-reserve solvers (`packages/horology/src/chronometry/`) with zero OCCT WASM additions (`+0 B` frozen WASM) and explicit `Trap H1`–`Trap H6` physical conversion guardrails.

### 6.1 `EQ-HORO-010` — Mainspring Barrel `1/3` Arbor Rule, `50%` Equal-Area Occupancy, Neutral-Axis Bending Stress & Dual-Bounded Power Reserve

- **Source:** `packages/horology/src/chronometry/mainspring-barrel.ts` (`analyzeMainspringBarrel`, `computeGoingTrainPowerSummary`, `MAINSPRING_ALLOY_CATALOG`, `STANDARD_GRAVITY_M_PER_S2`, `NMM_PER_GFMM`, `MJ_PER_NMM`)
- **Provenance:** `exact-analytical` (classical Euler-Bernoulli beam & Reymondin *Theory of Horology* Ch. 5) + `reference-default` alloy catalog (`nivaflex-45-5`, `carbon-c1095`, `elgiloy`, carrying `TODO-OWNER` shop coil-wall friction annotations — `Trap H6`).
- **Geometry & Optimal Turn Count:**
  $$R_b = \frac{D_b}{2}, \quad r_a = \frac{d_a}{2} \;\; \left(\text{classical } \frac{d_a}{D_b} \in [0.30, 0.36],\;\text{optimal } \frac{1}{3}\right), \quad A_{\text{free}} = \pi (R_b^2 - r_a^2)$$
  $$L = \frac{\phi \cdot A_{\text{free}}}{e} \;\; (\phi = 0.50 \text{ maximizes } N_{\text{usable}}), \quad r_{\text{unwound}} = \sqrt{R_b^2 - \frac{L e}{\pi}}, \quad r_{\text{wound}} = \sqrt{r_a^2 + \frac{L e}{\pi}}$$
  $$N_{\text{usable,ideal}} = \frac{r_{\text{wound}} - r_a}{e} - \frac{R_b - r_{\text{unwound}}}{e}, \quad N_{\text{usable}} = N_{\text{usable,ideal}} \cdot (1 - f_{\text{dead}})$$
  with $f_{\text{dead}} = 0.05$ (`fixed-bridle`) or $0.08$ (`slipping-bridle`) and axial endshake enforcement $H_b - h \ge 0.05\text{ mm}$.
- **Neutral-Axis Stress, Exact SI Torque/Energy Parity & Dual-Bounded Reserve (`Trap H1`):**
  $$R_{\min} = \frac{d_a}{2} + \frac{e}{2}, \quad \sigma_{\text{flat}} = \frac{E e}{2 R_{\min}}, \quad \sigma_{\text{work}} = \frac{E e}{2}\left|\frac{1}{R_{\min}} - \frac{1}{R_0}\right|, \quad SF = \frac{\sigma_y}{\sigma_{\text{work}}}$$
  $$1\text{ N}\cdot\text{mm} \equiv 1\text{ mN}\cdot\text{m} \equiv 1\text{ mJ} \equiv 10^{-3}\text{ N}\cdot\text{m}, \quad 1\text{ gf}\cdot\text{mm} = 9.80665 \times 10^{-3}\text{ N}\cdot\text{mm}$$
  $$T_{\text{kin}} = N_{\text{usable}} \cdot \frac{Z_{\text{barrel}}}{Z_{\text{center}}}, \quad T_{\text{energy}} = \frac{E_{\text{usable}} \cdot 10^{-3} \cdot \eta_{\text{train}}}{P_{\text{esc}} \cdot 10^{-6} \cdot 3600}, \quad T_{\text{reserve}} = \min(T_{\text{kin}}, T_{\text{energy}})$$
  Yield refusal rejects `SF < 1.0` (e.g., thick blade `e = 0.16 mm` on small arbor `d_a = 3.20 mm` in Carbon Steel C1095 flags catastrophic plastic yield rather than returning an unphysical pass). Dual presets cross-check `HG-3` (`18,000 vph`, `80/12`, `>= 46 h`) and modern `4 Hz` wristwatch (`28,800 vph`, `>= 42 h`).

### 6.2 `EQ-HORO-011` — Balance-Hairspring Oscillator, Exact Bessel $J_1$ Poise Null (`219.5406°`), Timegrapher Lift Angle & ISO 3159 / COSC Screening

- **Source:** `packages/horology/src/chronometry/balance-escapement-chronometry.ts` (`besselJ1`, `balanceInertiaGmm2ToKgM2`, `hairspringStiffnessNmmToNm`, `analyzeBalanceHairspringOscillator`, `evaluatePoiseErrorCurve`, `computeTimegrapherIndicatedAmplitudeDeg`, `evaluateEscapementAndTimegrapher`, `resolveIso3159Category`, `evaluateIso3159CriteriaFromMetrics`, `evaluateIso3159CoscAudit`, `evaluateHorologyChronometryWorkbench`, `CALIBER_CHRONOMETRY_PRESETS`, `HAIRSPRING_ALLOY_CATALOG`, `ISO_3159_THRESHOLDS`)
- **Provenance:** `exact-analytical` (harmonic oscillator, IEEE-754 Bessel $J_1$ series/Hankel, acoustic impulse kinematics) + `reference-default` (hairspring alloys & ISO 3159 engineering pre-screening criteria — explicitly non-accredited per `Trap H5` / `Trap H6`).
- **Harmonic Oscillator & SI Inertia Scaling (`Trap H2`):**
  $$k_{\text{N}\cdot\text{mm}} = \frac{E b h^3}{12 L} \;\; (h < b \text{ strictly enforced}), \quad k_{\text{SI}} = 10^{-3} k_{\text{N}\cdot\text{mm}}, \quad I_{\text{SI}} = 10^{-9} I_{\text{g}\cdot\text{mm}^2}$$
  $$\omega_0 = \sqrt{\frac{k_{\text{SI}}}{I_{\text{SI}}}}, \quad f_0 = \frac{\omega_0}{2\pi}, \quad \text{VPH} = 7200 f_0, \quad 1\text{ g}\cdot\text{mm}^2 \equiv 1{,}000\text{ mg}\cdot\text{mm}^2 \equiv 10\text{ mg}\cdot\text{cm}^2 \equiv 10^{-9}\text{ kg}\cdot\text{m}^2$$
- **Exact Bessel $J_1$ Vertical Poise Error & Phillips vs Flat Grossmann Isochronism (`Trap H3`):**
  $$\Delta R_{\text{poise}}(\theta_0, \phi) = 86{,}400 \cdot \frac{m g_0 r_{\text{poise}}}{k_{\text{SI}}} \cdot \frac{J_1(\theta_0)}{\theta_0} \cdot \cos(\phi) \;\; [\text{s/day}]$$
  First positive root $x_{1,1} = 3.8317059702075125\text{ rad} = \mathbf{219.540580^\circ}$ ($|J_1(x_{1,1})| \le 10^{-14}$): bottom-heavy balance runs **fast** ($> 0$) at $180^\circ$, crosses **zero** at $219.5406^\circ$, and runs **slow** ($< 0$) at $270^\circ$ and $300^\circ$.
- **Timegrapher Lift-Angle Sensitivity & Swiss Lever Composition (`Trap H4`):**
  Composes `analyzeSwissLeverEscapement()` directly (`0` geometry duplication), separates pallet-fork lift ($\approx 10.5^\circ$) from balance-roller lift ($\alpha_L \in [48^\circ, 54^\circ]$), enforces $0 \le \Delta t_{\text{beat}} < T/2$, and exposes acoustic lift-angle inflation:
  $$\theta_{\text{indicated}} = \frac{\alpha_{\text{assumed}} / 2}{\sin(\pi f_0 t_i)}, \quad t_i = \frac{\arcsin(\alpha_{\text{true}} / (2\theta_0))}{\pi f_0}$$
  proving that entering $52^\circ$ for a true $49^\circ$ caliber at $270^\circ$ inflates indicated amplitude to $286.531^\circ$ ($+16.531^\circ$ / $+6.12\%$).
- **ISO 3159 / COSC 7-Criteria Screening (`Trap H5`):** Evaluates all `7` criteria for BOTH Category 1 ($\varnothing > 20\text{ mm}$ or area $> 314\text{ mm}^2$: `[-4.0, +6.0]`, `<= 2.0`, `<= 5.0`, `[-6.0, +8.0]`, `<= 10.0`, `<= 0.6 s/(day·°C)`, `[-5.0, +5.0]`) and Category 2 ($\varnothing \le 20\text{ mm}$ and area $\le 314\text{ mm}^2$: `[-5.0, +8.0]`, `<= 3.4`, `<= 7.0`, `[-8.0, +10.0]`, `<= 15.0`, `<= 0.7`, `[-6.0, +6.0]`), preserving signed vs unsigned bounds and deterministic `K-08 3×` Markdown/JSON timing sheets.

---

## 7. Watch-Case O-Ring Gland Mechanics & Automatic Winding Rotor / Magic-Lever Engineering (`EQ-HORO-012`, `EQ-HORO-013`, `Trap H7`–`H12`)

Wave 28 (`v1.17.0`, [ADR 040](../decisions/040-wave-28-v1-17-architecture.md)) extends `@sjcad/horology` with two pure IEEE-754 TypeScript modules — `packages/horology/src/sealing/case-oring-gland.ts` and `packages/horology/src/winding/automatic-rotor-and-magic-lever.ts` — closing **`HG-1`** watch-case sealing pre-screening and **`HG-3`** automatic rotor/barrel/shock mechanics under `+0 B` frozen WASM (`occt-wasm@5.18.6-sjcad.3`).

### 7.1 `EQ-HORO-012` — Watch-Case O-Ring Gland Squeeze, Poisson Stretch Thinning, Hot/Cold Thermal-Swell Fill & Hydrostatic/Extrusion Mechanics (`Trap H7`–`Trap H9`)

- **Source:** `packages/horology/src/sealing/case-oring-gland.ts` (`HorologySealingError`, `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`, `ELASTOMER_COMPOUND_CATALOG`, `WATCH_CASE_ALLOY_CATALOG`, `computeGentYoungsModulusMpa`, `computeHydrostaticPressureMpa`, `classifyWaterResistanceScreeningTier`, `analyzeWatchCaseORingGland`, `evaluateWatchCaseORingDepthSweep`, `renderCaseORingGlandMarkdown`, `serializeCaseORingGlandJson`)
- **Provenance:** `exact-analytical` (finite-strain Poisson stretch, Pappus toroidal volume, Gent 1958 modulus, Lindley 1967 Hertzian line load, continuum lip-shear extrusion) + `reference-default` elastomer/case-alloy catalogs (`fkm-70a`, `nbr-70a`, `nbr-60a`, `epdm-70a`, `silicone-70a`; `steel-316l`, `titanium-gr5`, `brass-c360`, `bronze-cusn8`, `gold-18k`; caller overrides flip `sourceTag` to `'owner-measured'`). Every report carries verbatim **`CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`** noting analytical pre-screening only (NOT `ISO 22810`, `ISO 6425`, or `DIN 8310` certification — verify physically via calibrated dry-vacuum and wet-pressure proof testing).
- **Circumferential Stretch & Exact Finite-Strain Poisson Thinning (`Trap H7`):**
  $$\varepsilon_\theta = \frac{D_{i,\text{inst}} - D_{i0}}{D_{i0}}, \quad d_{\text{eff}} = d_0 (1 + \varepsilon_\theta)^{-\nu}, \quad d_{\text{eff,incomp}} = \frac{d_0}{\sqrt{1 + \varepsilon_\theta}}, \quad \varepsilon_{\text{eff}} = \frac{d_{\text{eff}} - h_g}{d_{\text{eff}}}$$
  Static squeeze window `[15%, 30%]`; dynamic crown-stem `[8%, 18%]`; stretch warns `> 5%` and critically fails `> 8%`. Catches both `+12%` stretch false-pass ($\varepsilon_{\text{naive}} = 15\%$ vs $\varepsilon_{\text{eff}} = 10.095414\%$) and `+25%` negative-squeeze open-gap leaks ($\varepsilon_{\text{eff}} = -0.510855\% \implies f_{\text{line}} = 0,\; p_{c0} = 0,\; \text{unrated}$, zero `NaN` even at incompressible $\nu = 0.50$).
- **Pappus Toroidal Volume, Hot Thermal-Swell Overfill & Cold Contraction (`Trap H8`):**
  $$V_{\text{ring},0} = \frac{\pi^2}{4} d_0^2 (D_{i0} + d_0), \quad V_{\text{ring,inst}} = V_{\text{ring},0}(1 + \varepsilon_\theta)^{1 - 2\nu}, \quad V_{\text{ring,hot}} = V_{\text{ring,inst}}(1 + 3\alpha_{\text{elast}}\Delta T_{\text{hot}} + s_V)$$
  $$D_{g,\text{mean}} = \begin{cases} D_{i,\text{inst}} + w_g & (\text{axial-caseback}) \\ D_{i,\text{inst}} + h_g & (\text{radial-crown-stem / radial-crystal}) \end{cases}, \quad A_{\text{gland},0} = w_g h_g - \left(2 - \frac{\pi}{2}\right) r_f^2, \quad \Phi_{\text{hot}} = \frac{V_{\text{ring,hot}}}{V_{\text{gland},0}(1 + 3\alpha_{\text{case}}\Delta T_{\text{hot}})}$$
  Flags `> 85%` overfill, `> 90%` severe hydraulic-lock overfill (e.g., NBR 70A `11.25×` CTE mismatch + `10%` swell jumping $\Phi_{\text{dry}} = 82.205\%$ to $\Phi_{\text{hot}} = 92.025\%$), and cold contraction below $\varepsilon_{\min}$ or elastomer $T_{\min}$ (e.g., FKM 70A in Ti-5 at $-30^\circ\text{C} < -20^\circ\text{C}$ dropping $\varepsilon_{\text{cold}} = 14.967\% < 15\%$).
- **Gent (1958) Modulus, Lindley (1967) Hertzian Contact, Extrusion Blowout & Pre-Screening Tier (`Trap H9`):**
  $$E_{\text{Gent}}(S_A) = \frac{0.0981(56 + 7.62336\,S_A)}{0.137505(254 - 2.54\,S_A)}, \quad f_{\text{line}} = E d_{\text{eff}}\big(1.25\,\varepsilon_{\text{eff}}^{3/2} + 50\,\varepsilon_{\text{eff}}^6\big), \quad b_c = \sqrt{\frac{2 f_{\text{line}} d_{\text{eff}}(1 - \nu^2)}{\pi E}}, \quad w_{\text{contact}} = 2 b_c, \quad p_{c0} = \frac{2 f_{\text{line}}}{\pi b_c}$$
  $$\Pi_{\text{ext}} = \frac{\Delta P}{E}\frac{g_{\text{ext}}}{d_{\text{eff}}}, \quad P_{\text{ext,crit}} = \Pi_{\text{ext,crit}} E \frac{d_{\text{eff}}}{g_{\text{ext}}}, \quad SF_{\text{ext}} = \frac{P_{\text{ext,crit}}}{\Delta P}, \quad P_{\max,\text{safe}} = \min\!\left(\frac{P_{\text{ext,crit}}}{1.5},\; \frac{p_{c0}(1 - \nu)}{1 - 2\nu}\right)$$
  Decouples geometric gland gates (`geometricGatesPassed`) from depth-exceedance so `Trap H9` (`300 m` NBR 60A with `g_ext = 0.25 mm`, `SF_ext = 0.454593 < 1.0`, `passed: false`) still reports its honest `9.139 bar` analytical ceiling (`'5-atm-50m'`) while `200 m` FKM 70A (`g_ext = 0.05 mm`, `SF_ext = 5.195785`) screens `'30-atm-300m-plus'` PASS.

### 7.2 `EQ-HORO-013` — Composite Automatic Winding Rotor, Bearing Stiction/Shock & Magic-Lever vs Reverser Efficiency (`Trap H10`–`Trap H12`)

- **Source:** `packages/horology/src/winding/automatic-rotor-and-magic-lever.ts` (`HorologyWindingError`, `ROTOR_ALLOY_CATALOG`, `ROTOR_BEARING_CATALOG`, `CASE_ROTOR_WORKBENCH_PRESETS`, `computeCompositeRotorMassProperties`, `analyzeAutomaticRotorWinding`, `evaluateCaseRotorWorkbench`, `renderAutomaticRotorMarkdown`, `serializeAutomaticRotorJson`, `renderCaseRotorBenchMarkdown`, `serializeCaseRotorBenchJson`)
- **Provenance:** `exact-analytical` (composite 3-region polar inertia/centroid, Coulomb pivot friction, eccentric Magic-Lever pawl kinematics, Newtonian wrist acceleration & drop-shock load) + `reference-default` rotor alloy/bearing catalogs (`tungsten-heavy-18`, `gold-22k`, `platinum-950`, `brass-c360`, `steel-316l`; `ball-bearing`, `sleeve-bushing`), directly reusing `analyzeMainspringBarrel()`, `STANDARD_GRAVITY_M_PER_S2`, `NMM_PER_GFMM`, and `GFMM_PER_NMM` from `EQ-HORO-010` (`mainspring-barrel.ts`).
- **Composite 3-Region Oscillating Weight & `EQ-HORO-010` Barrel Coupling (`Trap H10`):**
  $$m_{\text{sec}} = \rho 10^{-3} t \theta_s (r_2^2 - r_1^2), \quad r_{\text{cm,sec}} = \frac{2\sin\theta_s}{3\theta_s}\frac{r_2^3 - r_1^3}{r_2^2 - r_1^2}, \quad I_{\text{sec}} = \frac{1}{2} m_{\text{sec}}(r_2^2 + r_1^2), \quad \tau_{\text{grav,max}} = M_1 \cdot \text{NMM\_PER\_GFMM}$$
  Exact $\sin(\pi)$ clamp enforces $M_1 = r_{\text{cm}} = \tau_{\text{grav,max}} = 0$ identically at $\theta_s = 180^\circ$. Coupled to live `wrist-28k8` slipping bridle ($\tau_{\text{slip}} = 4.725742\text{ N}\cdot\text{mm}$, $N_{\text{usable}} = 6.851592\text{ turns}$, $3.84\text{ barrel rev/24h}$), semicircular tungsten rim (`2.631736 g`, $r_{\text{cm}} = 6.300539\text{ mm}$, $I = 277.697176\text{ g}\cdot\text{mm}^2$) + Magic Lever achieves `SF_wind = 2.734395`, $\phi_{\min} = 21.496010^\circ$, $\alpha_{\text{rotor}} = 663.766208\text{ rad/s}^2$ (exact $1\text{ N}\cdot\text{mm}/1\text{ g}\cdot\text{mm}^2 = 10^6\text{ rad/s}^2$), and $5{,}000\text{ g}$ shock safety $SF_{\text{shock}} = 1.394888$ on a `180 N` ball bearing (vs `0.736191` overload on a `95 N` sleeve).
- **Bearing Friction Stall & Tungsten Rescue (`Trap H11`):**
  $$\tau_{\text{brg}} = \mu_b (m_{\text{tot}} \cdot \text{NMM\_PER\_GFMM}) r_b, \quad \tau_{\text{load}} = \tau_{\text{brg}} + \frac{\tau_{\text{barrel}}}{i_{\text{auto}}\eta_{\text{torque}}}, \quad SF_{\text{wind}} = \frac{\max(0, \tau_{\text{grav,max}} - \tau_{\text{brg}}) i_{\text{auto}} \eta_{\text{torque}}}{\tau_{\text{barrel}}}$$
  Monolithic brass rotor + jeweled sleeve + twin reverser stalls (`SF_wind = 0.750805`, `stalled = true`, `phi_min = null`, $i_{\min} = 183.137$) despite a naive frictionless false-pass (`1.370308`); upgrading to a heavy tungsten rim + micro ball bearing rescues to `SF_wind = 2.172479` ($\phi_{\min} = 27.447307^\circ$).
- **Magic-Lever Pawl-Skip & Unidirectional / Dead-Angle TPD Inflation (`Trap H12`):**
  $$p_{\text{pw}} = \frac{2\pi R_{\text{pw}}}{Z_{\text{pw}}}, \quad \text{pawlSkip} \iff 2 e_{\text{cam}} \le p_{\text{pw}}, \quad \theta_{\text{dead,ml}} = \frac{180\,\alpha_{\text{drop}}\,p_{\text{pw}}}{2 e_{\text{cam}}}\;[^\circ], \quad \kappa_{\text{dead}} = \max\!\left(0, 1 - \frac{\theta_{\text{dead}}}{\theta_{\text{swing}}}\right), \quad \text{TPD}_{\text{eff}} = \frac{i_{\text{auto}}(24 / R_{\text{b2c}})}{\kappa_{\text{dir}}\kappa_{\text{dead}}}$$
  Refuses undersized Magic-Lever cam stroke ($2 e_{\text{cam}} = 0.50 \le 0.575959\text{ mm} \implies \text{pawlSkip} = \text{true}$, $\theta_{\text{dead}} = 72.570790^\circ$), guards $\theta_{\text{swing}} \le \theta_{\text{dead}}$ without `NaN` (`effectiveTurnsPerDay = Infinity`, `passed = false`), and exposes `+136.842%` TPD inflation (`576 -> 1,364.211 TPD`, `20.284 h` to full wind) on unidirectional clutches under $90^\circ$ desk wear.

---

## 8. Mechanical Chronograph & Calendar Complications Mechanics (`EQ-HORO-014`, `EQ-HORO-015`, `Trap H13`–`H18`)

Wave 33 (`v1.22.0`, [ADR 045](../decisions/045-wave-33-v1-22-architecture.md)) extends `@sjcad/horology` with two pure IEEE-754 TypeScript modules — `packages/horology/src/complications/chronograph-mechanics.ts` and `packages/horology/src/complications/calendar-jumper-quickset.ts` — delivering **`HG-3`** chronograph column-wheel, horizontal/vertical clutch, and heart-cam zero-reset mechanics alongside date-ring cantilever jumper-spring, 24-hour quickset danger-zone, and End-of-Power-Reserve (EoPR) midnight torque-budget engineering under `+0 B` frozen WASM (`occt-wasm@5.18.6-sjcad.3`).

### 8.1 `EQ-HORO-014` — Mechanical Chronograph: Column-Wheel Indexing, Horizontal vs. Vertical Clutch & Heart-Cam Zero-Reset Mechanics (`Trap H13`–`Trap H15`)

- **Source:** `packages/horology/src/complications/chronograph-mechanics.ts` (`HorologyComplicationsError`, `CHRONOGRAPH_FRICTION_CATALOG`, `evaluateColumnWheelIndexing`, `evaluateChronographClutch`, `evaluateHeartCamZeroReset`, `evaluateChronographMechanics`, `buildChronographSchematic2D`, `renderChronographMarkdown`, `serializeChronographJson`)
- **Provenance:** `exact-analytical` (inclined-plane wedge equilibrium, involute/triangular mesh backlash, annular friction clutch mechanics, Archimedean spiral differential geometry, rigid-body flyback impact deceleration) + `reference-default` friction-pair catalog (`steel-steel-lubricated`, `steel-steel-dry`, `brass-steel-lubricated`, `ruby-steel-lubricated`; any caller override flips `sourceTag` strictly to `'owner-measured'`).
- **Column-Wheel Indexing, Slot Clearance & Jumper Click Retention (`Trap H13a/b`):**
  $$Z_r = k_r N_c, \quad p_c = \frac{2\pi R_c}{N_c}, \quad c_{\text{slot}} = (p_c - w_p) - w_{\text{beak}}, \quad c_{\text{rad}} = h_{\text{slot}} - d_{\text{eng}}$$
  $$\gamma_{\text{eff}} = \gamma_r + \arctan(\mu_{\text{cw}}), \quad F_{t,\text{index}} = F_j \tan(\gamma_{\text{eff}}), \quad \tau_{\text{detent}} = F_{t,\text{index}} R_r, \quad F_{\text{pusher}} = F_{\text{return}} + \frac{F_{t,\text{index}}}{i_{\text{lever}}\eta_{\text{hook}}}, \quad \text{SF}_{\text{detent}} = \frac{\tau_{\text{detent}}}{\tau_{\text{disturb}}}$$
  Catches beak slot jam (`c_slot < 0.05 mm` -> `'column-slot-jam-fail'`, `Trap H13a`) and steep dry ratchet self-lock (`gamma_eff >= 85°` -> `'ratchet-self-lock-fail'` with nullable outputs and zero `Infinity`, `Trap H13b`).
- **Horizontal Lateral Coupling Clutch vs. Vertical Friction Clutch (`Trap H14a`, `Trap H14b-slip/lift`):**
  $$j_t = j_0 + 2\Delta a_{\text{depth}}\tan\alpha_{\text{ch}}, \quad \Delta\theta_{\text{stutter}} = \frac{j_t}{r_{\text{chrono}}}\frac{180^\circ}{\pi} + \kappa_{\text{clash}}\frac{180^\circ}{Z_{\text{chrono}}}, \quad \Delta t_{\text{stutter}} = \frac{\Delta\theta_{\text{stutter}}}{6.0}\;[\text{s}]$$
  $$R_{\text{eff,uw}} = \frac{R_o + R_i}{2}, \quad R_{\text{eff,up}} = \frac{2}{3}\frac{R_o^3 - R_i^3}{R_o^2 - R_i^2}, \quad \tau_{\text{slip,s}} = n_{\text{iface}}\mu_s F_{\text{clamp}} R_{\text{eff,uw}}, \quad \text{SF}_{\text{slip}} = \frac{\tau_{\text{slip,s}}}{\tau_{\text{drag}} + \tau_{\text{start,shock}}}, \quad c_{\text{disc}} = z_{\text{lift}} - \delta_{\text{runout}}$$
  Guards over-deep horizontal bind (`j_t <= 0` -> zeroes angular stutter while preserving signed `tangentialBacklashMm`), coarse-tooth horizontal stutter (`> 2.5°`, `Trap H14a`), vertical slip (`SF_slip < 2.0`, `Trap H14b-slip`), and disengaged vertical lift-off drag (`c_disc < 0.020 mm`, `Trap H14b-lift`).
- **Archimedean Heart-Cam Zero-Reset Torque & Hammer Impact Hand-Pipe Slip (`Trap H15a/b`):**
  $$a = \frac{r_{\max} - r_{\min}}{\pi}, \quad \alpha_{\max} = \arctan\!\left(\frac{a}{r_{\min}}\right), \quad \alpha_{\min} = \arctan\!\left(\frac{a}{r_{\max}}\right), \quad \tau_{\text{restore,min}} = r_{\max} F_h \tan(\alpha_{\min} - \phi_h), \quad \tau_{\text{restore,max}} = r_{\min} F_h \tan(\alpha_{\max} - \phi_h)$$
  $$E_{\text{impact}} = \max\!\left(0,\;\frac{\tau_{\text{restore,max}} + \tau_{\text{restore,min}}}{2} - \tau_{\text{reset,drag}}\right)\pi, \quad \omega_{\text{impact}} = \sqrt{\frac{2 E_{\text{impact}}}{(I_{\text{runner}} + I_{\text{hand}})\cdot 10^{-6}}}, \quad \tau_{\text{hand}} = I_{\text{hand}}\frac{\omega_{\text{impact}}}{\Delta t_{\text{stop}}}\cdot 10^{-6}$$
  Detects dry heart-cam near-180° nose self-lock (`alpha_min <= phi_h`, exact dead-center zone `thetaLock = 128.4353614°` on `BaseH1` dry steel, returning `handPipeSlipSafetyFactor: null` with zero `Infinity`, `Trap H15a`) and heavy-hand flyback pipe slip (`SF_hand < 1.5`, `Trap H15b`). `buildChronographSchematic2D()` emits exact `14.8000 × 5.6000 mm` (`<= 1e-4 mm`, CCW outer) 1:1 `horology` SVG/AC1015 DXF schematics.

### 8.2 `EQ-HORO-015` — Calendar Jumper-Spring Bending/Fatigue, 24-Hour Quickset Danger-Zone & EoPR Torque Budget (`Trap H16`–`Trap H18`)

- **Source:** `packages/horology/src/complications/calendar-jumper-quickset.ts` (`CALENDAR_SPRING_ALLOY_CATALOG`, `COMPLICATIONS_WORKBENCH_PRESETS`, `computeTaperedBeamComplianceFactor`, `evaluateDateRingJumperSpring`, `evaluateQuicksetDangerZone`, `evaluateCalendarTorqueBudget`, `evaluateCalendarJumperQuickset`, `buildCalendarSchematic2D`, `buildHorologyComplicationsWorkbench`, `renderCalendarJumperMarkdown`, `serializeCalendarJumperJson`, `renderHorologyComplicationsWorkbenchMarkdown`, `serializeHorologyComplicationsWorkbenchJson`)
- **Provenance:** `exact-analytical` (Euler-Bernoulli uniform & linearly tapered cantilever compliance with 5-term Taylor stabilization for $|1-\lambda_t| < 10^{-3}$, Modified Goodman fatigue, circle-circle law-of-cosines engagement, energy-balance torque budgeting) + `reference-default` spring-alloy catalog (`spring-steel-c1095`, `beryllium-copper-c17200`, `phosphor-bronze-c51000`, `nickel-silver-cw409j`; any caller override flips `sourceTag` strictly to `'owner-measured'`).
- **Date Ring & Linearly Tapered Cantilever Jumper Spring (`Trap H16a/b`):**
  $$C_{\text{taper}}(\lambda_t) = \begin{cases} 1 + \frac{3}{4}\alpha + \frac{3}{5}\alpha^2 + \frac{1}{2}\alpha^3 + \frac{3}{7}\alpha^4 & (|\alpha| < 10^{-3}) \\ \frac{3}{\alpha^3}\left(-\ln\lambda_t - \frac{\alpha(3-\lambda_t)}{2}\right) & (\lambda_t \in [0.40, 0.999]) \end{cases}, \quad k_s = \frac{3 E I_0}{C_{\text{taper}} L_s^3}, \quad \sigma_{\max} = \frac{6 F_{\text{peak}} L_s}{b_s h_{s,0}^2}, \quad \text{SF}_{\text{fatigue}} = \frac{1}{\frac{\sigma_a}{\sigma_e} + \frac{\sigma_m}{\sigma_y}}$$
  Separates static yield failure (`SF_y < 1.25`, `Trap H16a` short thick nickel-silver) from Modified Goodman fatigue failure (`SF_y >= 1.25` but `SF_f < 1.10`, `Trap H16b` 2:1 tapered CuBe), and guards both forward and reverse tooth-flank self-lock (`>= 88.0°`).
- **24-Hour Driving Finger Engagement & Quickset Midnight Danger-Zone (`Trap H17a/b/c`):**
  $$\Delta\psi_{\text{finger}} = \frac{w_f}{R_f}\frac{180^\circ}{\pi}, \quad \Delta t_{\text{pre}} = \frac{\psi_{\text{eng}} + \Delta\psi_{\text{finger}}/2 + \psi_{\text{guard}}}{15.0}\;[\text{h}] \;\text{(finger)}, \quad t_{\text{start}} = \big((24 - \Delta t_{\text{pre}}) \bmod 24 + 24\big) \bmod 24$$
  Flags rigid-finger quickset jam inside `[20.84h, 3.16h]` (`Trap H17a`), non-blocking spring safety-clutch rescue (`'danger-zone-clutch-slip-warn'`, `passed: true`, `Trap H17b`), and oversized finger root bottoming (`c_root < 0.05 mm`, `Trap H17c`).
- **End-of-Power-Reserve Midnight Date-Change Torque Budget (`Trap H18a/b`):**
  $$\tau_{24,\text{budget}} = \beta_{\text{budget}}\cdot 24.0\,\frac{\tau_{\text{barrel,eopr}}}{R_{b\to c}}\eta_{b\to c}\eta_{\text{cal}}, \quad \tau_{24,\text{req}} = \begin{cases} \frac{\tau_{\text{jump,peak}} + \tau_{\text{ring,drag}}}{\eta_{\text{finger}}}\frac{R_f}{R_d} & (\text{finger}) \\ \frac{2 E_{\text{jump,req}}}{\eta_{\text{snail}}\theta_{\text{snail,rad}}} & (\text{snail}) \end{cases}, \quad \text{SF}_{\text{cal,torque}} = \frac{\tau_{24,\text{budget}}}{\tau_{24,\text{req}}}$$
  Proves `4.1×` lower peak torque on a `90°` instantaneous snail cam (`SF_trq = 30.067` vs `7.335` direct finger) while catching EoPR midnight stalls on both stiff direct-finger (`Trap H18a`, `SF_trq = 0.322`) and steep `30°` snail-cam (`Trap H18b`, `SF_trq = 0.351`) setups. `buildCalendarSchematic2D()` emits exact `26.0500 × 26.0500 mm` (`<= 1e-4 mm`, jumper strictly inside `R_outer = 13.0250 mm`) 1:1 `horology` SVG/AC1015 DXF schematics with `K-08 3×` deterministic exports across all `3` modes.
