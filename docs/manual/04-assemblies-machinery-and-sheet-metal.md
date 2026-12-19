# Chapter 4 — Assemblies (`SE(3)`), Mass Properties, Sheet Metal & Machinery Standards

This chapter details the Lie-group rigid-body kinematics behind SJ Cad's 19-mate assembly solver, exact Steiner inertia rollup, 3-stage B-Rep interference detection, neutral-axis sheet-metal bend/hem/DFM equations, and ISO standard fasteners, deep-groove bearings, and structural profiles.

---

## 1. `SO(3)` / `SE(3)` Lie Algebra Engine (`EQ-ASSY-001`)

- **Provenance:** `exact-analytical` (ADR 007, ADR 011 `A-02`)
- **Source:** `packages/assembly/src/se3.ts` (`expSO3`, `logSO3`, `leftJacobianSO3`, `leftJacobianInverseSO3`, `expSE3`, `logSE3`, `verifyJacobianSE3`)
- **Conventions:** Rigid pose $T = (R, t)$ with row-major $R \in SO(3)$ (`Float64Array(9)`) and $t \in \mathbb{R}^3$ (`mm`). Tangent twist $\xi = [\omega_x, \omega_y, \omega_z, v_x, v_y, v_z]^T \in \mathfrak{se}(3)$ (`rad` first, `mm` second).
- **Rodrigues Exponential Map `expSO3` ($\theta = \|\omega\|_2$):**
  $$R = I + a[\omega]_\times + b[\omega]_\times^2, \qquad a = \begin{cases} 1 - \frac{\theta^2}{6} + \frac{\theta^4}{120} & \theta < 10^{-6} \\ \frac{\sin\theta}{\theta} & \text{otherwise} \end{cases}, \qquad b = \begin{cases} \frac{1}{2} - \frac{\theta^2}{24} + \frac{\theta^4}{720} & \theta < 10^{-6} \\ \frac{1-\cos\theta}{\theta^2} & \text{otherwise} \end{cases}$$
- **Singularity-Safe Logarithm `logSO3(R)`:** Extracts $\cos\theta = \operatorname{clamp}(\frac{1}{2}(\operatorname{tr} R - 1), -1, 1)$ and $v = [R_{21}-R_{12},\, R_{02}-R_{20},\, R_{10}-R_{01}]^T$:
  - Small angle ($\theta < 10^{-6}$): $\omega = (\frac{1}{2} + \frac{\theta^2}{12} + \frac{7\theta^4}{720}) v$.
  - Near $\pi$ ($\theta > \pi - 10^{-5}$): avoids $0/0$ by extracting the unit axis $u$ from the largest diagonal column of the symmetric rank-1 matrix $S = \dfrac{\frac{1}{2}(R+R^T) - \cos\theta\,I}{\max(10^{-15}, 1 - \cos\theta)} = u u^T$, sign-matched to $v$, returning $\theta u$.
  - General: $\omega = \dfrac{\theta}{2\sin\theta}\,v$.
- **`SE(3)` Exponential, Logarithm & Left Jacobian:**
  $$\exp_{SE(3)}(\omega, v) = \big(\exp_{SO(3)}(\omega),\; J_l(\omega)\,v\big), \qquad \log_{SE(3)}(R, t) = \big[\log_{SO(3)}(R),\; J_l^{-1}(\omega)\,t\big]$$
  $$J_l(\omega) = I + \frac{1-\cos\theta}{\theta^2}[\omega]_\times + \frac{\theta-\sin\theta}{\theta^3}[\omega]_\times^2, \qquad J_l^{-1}(\omega) = I - \frac{1}{2}[\omega]_\times + \frac{1 - \frac{\theta}{2}\cot(\theta/2)}{\theta^2}[\omega]_\times^2$$
  with 5th/6th-order Taylor series for $\theta < 10^{-6}$. Right manifold updates $T_k \leftarrow T_k \exp_{SE(3)}(\Delta\xi_k)$ are followed by Gram-Schmidt `orthonormalizeSO3` keeping $|R^T R - I| \le 10^{-9}$ and $\det R = +1$.

---

## 2. 19-Mate Residuals & Active-Set KKT Damped LM Solver (`EQ-ASSY-002`)

- **Provenance:** `exact-analytical` (ADR 011 `A-01`, `A-02`, ADR 015)
- **Source:** `packages/assembly/src/{mate-schema,mate-residuals,mate-solver}.ts` (`ALL_ASSEMBLY_MATE_KINDS_V2`, `evaluateCamLiftLaw`, `evaluateMateSystemV2`, `solveAssemblyMatesV2`)
- **Hemisphere-Safe 2-Row Axis Alignment:** To avoid the false local minimum at $180^\circ$ antiparallel orientation ($u_a \times u_b = 0$), SJ Cad uses:
  $$c = s(u_a \cdot u_b), \quad g = \sqrt{\max\!\left(10^{-6},\; \frac{1+c}{2}\right)}, \quad r_1 = \frac{s(u_b \cdot x_a)}{g}, \quad r_2 = \frac{s(u_b \cdot y_a)}{g}$$
  whose Euclidean norm equals $2\sin(\theta/2)$, strictly monotone on $[0, \pi)$.
- **All 19 Supported Mate Kinds (`d = o_b - o_a`):**
  - *Core 11:* `coincident` (3 eq: $d\cdot u_a$ + align), `concentric` (4 eq: $d\cdot x_a, d\cdot y_a$ + align), `distance` (`point-to-point` $\|d\|-d_t$ or `planar` $d\cdot u_a - d_t$), `angle` ($u_a\cdot u_b - \cos\theta_t$, or 2-row align at $0/\pi$), `parallel` (2 eq), `perpendicular` ($u_a\cdot u_b$), `revolute` (5 eq: 3 lin + align), `slider` (5 eq: 2 lin + align + roll $x_b\cdot y_a$), `cylindrical` (4 eq + optional linear/angular limits), `gear_ratio` ($\theta_b - (r_g\theta_a + \phi_0)$ with multi-turn unwrapping), `cam_follower` ($\rho - (R_{\text{base}} + L(\theta_{\text{cam}}) + R_{\text{roller}})$ with exact `dwell`, `constant_velocity`, `cycloidal`, and $C^2$ `modified_sine` lift laws).
  - *Extended 8 (`G-07`):* `tangent` (plane-sphere/cyl, sphere-sphere, cyl-sphere, skew cyl-cyl), `rigid` (6 eq exact $\log_{SO(3)}(R_{\text{target}}^T R_{f_b})$ + position, or `lockCurrentOffset`), `planar` (3 eq), `ball` (3 eq), `pin_slot` (4 eq + slot limits), `limits` (KKT inequality $q \in [q_{\min}, q_{\max}]$), `rack_pinion` ($d\cdot u_b - (R_p\theta_a + s_0)$), `screw` ($d\cdot u_a - (\frac{h\,p}{2\pi}\theta_{ab} + s_0)$).
- **Damped LM & Active-Set KKT Outer Loop:**
  - Defaults: `linearTolMm = 1e-6`, `angularTolRad = 1e-6`, `internalStopTol = 1e-8`, `maxIterations = 100`, `maxActiveSetPasses = 16`.
  - Solves $(H + \lambda\operatorname{diag}(\max(1, H_{ii})) + 10^{-12}I)\Delta\xi = -J^T r$ using dense Cholesky (`nCols < 24`) or sparse symmetric `LDL^T` (`nCols >= 24`), clamping step norm `<= 100.0`.
  - Active-set KKT dual check: solves $(J_A J_A^T + 10^{-12}I)\mu = J_A\cdot\text{pullDir}$ and releases `'max'` if $\mu < -10^{-9}$ or `'min'` if $\mu > +10^{-9}$ (visited-signature cycle guard).
  - Diagnostics: Jacobi eigendecomposition of row-equilibrated $J^T J$ reports per-body DOF, 2-pass MGS flags redundant mates, and bounded IIS deletion isolates minimal conflicting mate subsets.

---

## 3. Parallel-Axis Mass/Inertia Rollup & 3-Stage B-Rep Interference (`EQ-ASSY-003`, `EQ-ASSY-004`)

### A. Steiner Parallel-Axis Theorem (`EQ-ASSY-003`)
- **Provenance:** `exact-analytical` (ADR 011 `A-06`)
- **Source:** `packages/assembly/src/mass-properties.ts` (`computePartMassProperties`, `computeAssemblyMassProperties`)
- With material density $\rho_k$ converted via $1\text{ g/cm}^3 = 10^{-3}\text{ g/mm}^3$, part volume $V_k$ ($\text{mm}^3$), local CoM $c_{L,k}$, local inertia tensor $I_{L,k}$ ($\text{g}\cdot\text{mm}^2$), and world pose $(R_k, p_k)$:
  $$M_k = \rho_k V_k, \qquad c_{W,k} = R_k c_{L,k} + p_k, \qquad c_{\text{asm}} = \frac{\sum_k M_k c_{W,k}}{\sum_k M_k}$$
  $$I_{\text{asm}} = \sum_k \left[ R_k I_{L,k} R_k^T + M_k \left(\|d_k\|_2^2\,I_3 - d_k d_k^T\right) \right], \qquad d_k = c_{W,k} - c_{\text{asm}}$$
  Off-diagonal entries are explicitly symmetrized. Assembly DAG validation (`assembly-dag.ts`) runs 3-color DFS rejecting cycles while permitting diamond-shared subassemblies; BOM (`bom.ts`) aggregates non-suppressed leaves deterministically.

### B. 3-Stage Exact B-Rep Interference Detection (`EQ-ASSY-004`)
- **Provenance:** `exact-analytical` (ADR 011 `A-05`)
- **Source:** `packages/assembly/src/interference.ts` (`DEFAULT_INTERFERENCE_VOLUME_THRESHOLDS`, `sweepAndPrunePairs`, `checkAssemblyInterference`)
- **3-Stage Pipeline (zero false clashes at tangent contact):**
  1. **Broad-Phase Sweep-and-Prune:** Transforms 8 local AABB corners into world space and sweeps sorted X intervals padded by $\frac{1}{2}\max(c_{\text{limit}}, \min(\text{brepTol}, 10^{-5})) + 10^{-6}\text{ mm}$.
  2. **Mid-Phase Exact Distance:** Lazily locates candidate shapes via $O(1)$ `kernel.locateShape` and runs `getMinimumDistance`.
  3. **Narrow-Phase Volumetric Clash:** Only when $d_{\min} \le \min(\text{brepTol}, 10^{-5})\text{ mm}$, computes exact `measureOverlapVolume(A, B)` (`Common(fuzzy=0)`) and classifies `'interference'` iff $V_{\text{overlap}} > V_{\text{thresh}}$ (`horology: 1e-9`, `machining: 1e-7`, `leather: 1e-5 mm³`), else `'tangent_contact'`.

---

## 4. Sheet-Metal Bend, Hem & DFM Engineering (`EQ-SM-001`)

- **Provenance:** `empirical-calibrated` (exact neutral-axis geometry; K-factor calibrated by Measurement Kit Test 5, `U-07 <= 1e-6 mm`)
- **Source:** `packages/kernel/src/sheet-metal/{bend-math,sheet-metal-schema}.ts` (`computeBendParameters`, `computeTwoFlangeFlatLength`, `resolvePresetKFactor`, `computeHemParameters`, `evaluateSheetMetalDfm`, `SHEET_METAL_MATERIAL_PRESETS`)
- **Exact Bend Equations** (thickness $t > 0$, inside bend radius $R_i > 0$, bend angle $\theta \in (0, \pi)\text{ rad}$, neutral-axis factor $K \in (0, 1)$):
  $$\text{OSSB} = (R_i + t)\tan\!\left(\frac{\theta}{2}\right), \qquad \text{ISSB} = R_i\tan\!\left(\frac{\theta}{2}\right), \qquad R_n = R_i + K\,t$$
  $$\text{BA} = \theta(R_i + K\,t), \qquad \text{BD} = 2\,\text{OSSB} - \text{BA}, \qquad L_{\text{flat}} = L_1 + L_2 - \text{BD}$$
  Inverse calibration from measured bend allowance / bend deduction (Test 5):
  $$K = \frac{\text{BA}/\theta - R_i}{t} = \frac{(2\,\text{OSSB} - \text{BD})/\theta - R_i}{t}$$
- **Parent Edge Tangent Offsets:** `'material_inside' -> -OSSB`, `'material_outside' -> -ISSB`, `'bend_outside' -> 0`.
- **Reference-Default Material Presets** (selected by $R_i < t$ sharp / $t \le R_i \le 2t$ nominal / $R_i > 2t$ large; badged amber until overridden via `mach-sm-kfactor-override` or `ShopCalibrationProfileV1`):
  - `mild_steel_crs`: `K = 0.40` (`0.33` sharp / `0.44` large), min $R_i = 1.0T$, V-die `8T`
  - `stainless_304`: `K = 0.44` (`0.42` / `0.45`), min $R_i = 1.5T$, V-die `10T`
  - `aluminum_5052_h32`: `K = 0.40` (`0.38` / `0.42`), min $R_i = 1.0T$, V-die `8T`
  - `aluminum_6061_t6`: `K = 0.45` (`0.44` / `0.48`), min $R_i = 2.0T$, V-die `10T`
- **Hems & DFM Rules:** Closed hem (`R_i = 0, \theta = \pi, K = 0.33`), open hem (`R_i = \text{gap}/2, \theta = \pi`), teardrop (`195°` default), rolled (`225°` default): `flatAdd = BA + legLength`. DFM automatically warns on `TIGHT_INSIDE_RADIUS` ($R_i < R_{\min}$), `SHORT_FLANGE_LEG` ($L < 4t + R_i$), `HOLE_NEAR_BEND` ($d < 2t + R_i$), `MISSING_CORNER_RELIEF`, and `REFERENCE_K_FACTOR_UNMEASURED`.

---

## 5. Standard Machinery Libraries (`EQ-MACH-001`)

- **Provenance:** `normative` (ISO 68-1 / ISO 724, ISO 4017/4762/4032/7089, ISO 15 deep-groove bearings)
- **Source:** `packages/kernel/src/features/hole-thread-builder.ts` & `packages/kernel/src/machinery/{fasteners,bearings,structural-profiles}.ts`
- **ISO 68-1 Metric Screw Threads (`M1.6`–`M24`, 16 designations):**
  $$H = \frac{\sqrt{3}}{2}\,P, \qquad d_2 = d - 0.75\,H \text{ (pitch dia)}, \qquad d_1 = d - 1.25\,H \text{ (minor dia)}$$
- **ISO Fasteners (`M3`–`M24`):** Hex head/nut area $A = \frac{\sqrt{3}}{2} s^2$, circumradius $r_{\text{circ}} = s/\sqrt{3}$, SHCS socket depth $0.55\,k$.
- **ISO Deep-Groove Bearings (`608`, `6000`–`6005`, `6200`–`6206`, `6300`–`6305`):** Exact revolution volume via Green's theorem:
  $$V = \left|\frac{\pi}{3}\sum \left(r_0^2 + r_0 r_1 + r_1^2\right)(z_1 - z_0)\right|$$
- **Structural Profiles:** `l_angle` ($A = at + (b-t)t + (1 - \frac{\pi}{4})r^2$), `c_channel`, `rect_tube` ($A = wh - (4-\pi)r^2$), and canonical T-slot extrusions (`2020`, `2040`, `4040`: `6 mm` / `8 mm` mouths, `Ø5 mm` / `Ø10 mm` center bores).

---

## 6. Non-Destructive Parametric Assembly Exploded Views (`EQ-ASSY-005`, `G-11` #2)

- **Provenance:** `exact-analytical` (canonical `SE(3)` display overlay, `ADR 026` §5, `K-08`)
- **Source:** `packages/assembly/src/exploded-view.ts` (`EXPLODED_VIEW_SCHEMA_VERSION`, `MAX_EXPLODE_STEP_DISTANCE_MM`, `validateExplodedViewSpec`, `generateAutoExplodedView`, `evaluateExplodedView`, `serializeExplodedViewSpec`, `deserializeExplodedViewSpec`)
- **Exact Linear & Radial Displacement Kinematics** (normalized playback factor $t \in [0, 1]$, step distance $d_k \in [0, 5000]\text{ mm}$, canonical world pose $T_i = (R_i, \mathbf{p}_i) \in SE(3)$):
  $$\mathbf{p}'_i(t) = \mathbf{p}_i + t \sum_{k : i \in S_k} d_k \,\hat{\mathbf{u}}_{k,i}, \qquad R'_i(t) \equiv R_i \in SO(3)$$
  - **Linear Step (`mode: 'linear'`):** $\hat{\mathbf{u}}_{k,i} = \mathbf{a}_k / \|\mathbf{a}_k\|$.
  - **Radial Step (`mode: 'radial'`):** Given axis normal $\hat{\mathbf{n}}_k = \mathbf{a}_k / \|\mathbf{a}_k\|$ and radial origin $\mathbf{o}_k$ (defaulting to assembly centroid), project the instance centroid offset $\mathbf{r}_i = \mathbf{c}_i - \mathbf{o}_k$ orthogonal to $\hat{\mathbf{n}}_k$:
    $$\mathbf{r}_{\perp, i} = \mathbf{r}_i - (\mathbf{r}_i \cdot \hat{\mathbf{n}}_k)\hat{\mathbf{n}}_k, \qquad \hat{\mathbf{u}}_{k,i} = \begin{cases} \mathbf{r}_{\perp,i} / \|\mathbf{r}_{\perp,i}\|, & \|\mathbf{r}_{\perp,i}\| > 10^{-9}\text{ mm} \\ \hat{\mathbf{n}}_k, & \text{otherwise (deterministic on-axis fallback)} \end{cases}$$
  - **Trace Line Segments:** For every moved instance ($\|\Delta \mathbf{p}_i\| > 0$), canonical-to-exploded centroid segments $[\mathbf{c}_i, \mathbf{c}_i + \Delta \mathbf{p}_i]$ are packed into a zero-copy `Float32Array` (`6 * movedCount` floats, `<= 1e-5 mm`).
- **Non-Destructive Canonical `SE(3)` Isolation Invariant:** Exploded poses exist **strictly as an ephemeral GPU display overlay** (`AssemblyViewportRenderer.applyExplodedView`). Evaluating an exploded view at any $t \in [0, 1]$ **never mutates `AssemblyDocument`**, guaranteeing exact `0.000000` delta on `computeAssemblyMassProperties` (`A-06`), `extractAssemblyBom` (`A-07`), `checkAssemblyInterference` (`A-05`), and byte-identical `K-08` `EXPORT_ASSEMBLY_STEP` (`AP242`) output at $t = 1$ vs $t = 0$.

---

## 7. Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Engineering (`EQ-ASSY-006`, `EQ-ASSY-007`, `Trap M4`–`M9`)

### 7.1 Planar Mechanism Kinematics: Grashof 4-Bar, Offset Crank-Slider & Radial Disc Cam-Follower (`EQ-ASSY-006`)

- **Provenance:** `exact-analytical` (`ADR 039` §3–§4, `machining` profile, canonical IEEE-754 `mm` & `rad`, `Trap M4`–`M6`)
- **Source:** `packages/assembly/src/mechanisms/planar-kinematics.ts` (`MechanismError`, `PLANAR_MECHANISM_PRESETS`, `classifyGrashofFourBar`, `solveFourBarPose`, `sweepFourBarCycle`, `solveCrankSliderPose`, `sweepCrankSliderCycle`, `evaluateRadialCamMotionLaw`, `synthesizeRadialDiscCam`)
- **Grashof 4-Bar Linkage (`Trap M4`):** Sorted link lengths $S \le P \le Q \le L$, Grashof margin $\Delta_G = (P + Q) - (S + L)$. Vector-loop closure $L_2 e^{i\theta_2} + L_3 e^{i\theta_3} = L_1 + L_4 e^{i\theta_4}$, diagonal $s = \sqrt{(L_1 - L_2\cos\theta_2)^2 + (L_2\sin\theta_2)^2}$, acute transmission angle:
  $$\mu_{\text{eff}} = \arccos\!\left(\left|\frac{L_3^2 + L_4^2 - s^2}{2 L_3 L_4}\right|\right) \in [0, 90^\circ]$$
  Closed-form angular velocity & acceleration ($\det \propto \sin(\theta_4 - \theta_3) = \pm\sin\mu$):
  $$\omega_3 = \frac{L_2\omega_2\sin(\theta_4 - \theta_2)}{L_3\sin(\theta_3 - \theta_4)}, \qquad \omega_4 = \frac{L_2\omega_2\sin(\theta_3 - \theta_2)}{L_4\sin(\theta_3 - \theta_4)}$$
  Reference `100/40/90/70 mm` (`open`) yields $\mu_{\min} = 41.752205^\circ \ge 40^\circ$ (PASS); `Trap M4` (`100/45/80/70 mm`) satisfies Grashof yet jams at $\mu_{\min} = 29.737902^\circ < 40^\circ$; change-point toggles flag `singular: true` when $|\sin(\theta_3 - \theta_4)| < 10^{-6}$ (never emitting `NaN`/`Infinity`).
- **Offset Crank-Slider (`Trap M5`):** Strict full-rotation feasibility $|e| + r < l$ (throws `MechanismError('CRANK_SLIDER_LOCKUP')` when $|e| + r \ge l$). Exact offset stroke and quick-return ratio:
  $$x(\theta_2) = r\cos\theta_2 + l\cos\beta, \qquad S = \sqrt{(l + r)^2 - e^2} - \sqrt{(l - r)^2 - e^2} > 2r \;\;(e \ne 0), \qquad Q_R = \frac{\max(\Delta\theta_1, \Delta\theta_2)}{\min(\Delta\theta_1, \Delta\theta_2)}$$
  For `r = 30, l = 100, e = 20 mm`, exact stroke $S = 61.370286\text{ mm}$ (`+1.370286 mm` longer than naive $2r = 60\text{ mm}$) and $Q_R = 1.090006$.
- **Radial Disc Cam-Follower (`Trap M6` + Decoupled Fine Internal Extrema Sub-Grid):** Prime circle $R_p = R_b + r_f$, $s_0 = \sqrt{R_p^2 - e^2}$, $R(\theta) = s_0 + s(\theta)$, supporting `cycloidal`, `harmonic` (SHM), `poly345`, and `dwell` motion laws:
  $$\alpha(\theta) = \arctan\!\left(\frac{s'(\theta) - e}{R(\theta)}\right), \qquad \rho_{\text{pitch}}(\theta) = \frac{\big(R^2 + (s' - e)^2\big)^{3/2}}{R^2 + (s' - e)(2s' - e) - R\,s''}, \qquad \rho_{\text{cam}}(\theta) = \rho_{\text{pitch}}(\theta) - r_f$$
  Extrema (`maxAbsPressureAngleDeg`, `minConvexPitchRadiusMm`, `minConvexCamRadiusMm`, `hasUndercutOrCusp`) are solved on a fine internal sub-grid (`600` sub-steps/active segment + golden-section polish) decoupled from the exported `180`-pt 1:1 DXF/SVG polyline, auditing both rise and return segments across `360°`. `Trap M6` (`Rb = 18, rf = 14, h = 20, beta = 45°`, `cycloidal`) proves true convex-nose undercutting ($\rho_{\text{cam,min}} = -2.004599\text{ mm} < 0$, $|\alpha_{\max}| = 51.151272^\circ > 30^\circ$).

### 7.2 Bolted-Joint Preload/Fatigue/Stripping & Shaft-Keyway Torque-Deflection Bench (`EQ-ASSY-007`)

- **Provenance:** `reference-default` (exact classical Shigley / Rotscher / von Mises mechanics with `sourceTag: 'reference-default'` nominal bolt/material/key catalogs; `ADR 039` §3–§4, `Trap M7`–`M9`, `K-08`)
- **Source:** `packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts` (`BOLT_PROPERTY_CLASS_CATALOG`, `BOLT_LUBRICATION_CATALOG`, `CLAMPED_MEMBER_MATERIAL_CATALOG`, `PARALLEL_KEY_CATALOG`, `SHAFT_MATERIAL_CATALOG`, `computeMetricTensileStressAreaMm2`, `computeFrustumMemberStiffnessNPerMm`, `evaluateBoltedJoint`, `selectParallelKeyForShaft`, `evaluateShaftKeyway`, `buildMachineryMechanismsBenchReport`, `renderMachineryBenchMarkdown`, `serializeMachineryBenchJson`)
- **Bolted Joint Preload, Two-Frusta Stiffness, Fatigue & Thread Stripping (`Trap M7`, `Trap M8`):**
  $$A_t = \frac{\pi}{4}(d - 0.938194\,p)^2, \qquad k_b = \frac{A_d A_t E_b}{A_d l_t + A_t l_d}, \qquad k_m = \frac{1}{2}\,k_{\text{frustum}}\!\left(E_m, d, D_w, \frac{L_{\text{grip}}}{2}\right), \qquad C = \frac{k_b}{k_b + k_m}$$
  $$T_{\text{N}\cdot\text{m}} = \frac{K F_i d}{1000}, \qquad n_0 = \frac{F_i}{(1 - C)P}, \qquad n_p = \frac{S_p A_t}{F_i + CP}, \qquad n_f^{\text{Goodman}} = \max\!\left(0, \frac{S_e(S_{ut} - \sigma_i)}{\sigma_a(S_{ut} + S_e)}\right), \qquad L_{e,\min} = \frac{\sqrt{3}\,S_{ut,\text{bolt}} A_t}{0.75\,\pi\,d\,S_{ut,\text{host}}}$$
  - **`Trap M7` (Dry-vs-Lubricated Over-Yield):** Applying dry-spec torque (`72.197 N·m`, $K = 0.20$) to a moly-lubricated M10 Class 10.9 bolt ($K = 0.12$) drives preload to **`125.00%` proof load** (`preloadStatus = 'over-yield-trap'`, non-negative Soderberg clamp `>= 0`).
  - **`Trap M8` (Aluminum Tapped-Hole Stripping):** M10 Class 10.9 tapped into 6061-T6 aluminum requires $L_{e,\min} = 14.301159\text{ mm}$ (`1.43D`); shop `1D = 10 mm` strips at `SF = 0.6992 < 1.0`.
- **Shaft-Keyway Wind-Up Deflection & Hub Crushing Governance (`Trap M9`):**
  $$J = \frac{\pi}{32}(d_o^4 - d_i^4), \qquad \theta_{\text{deg/m}} = \frac{T_{\text{Nmm}}\cdot 1000}{G J}\cdot\frac{180}{\pi}, \qquad k_w = 1 - 0.2\frac{b}{d_o} - 1.1\frac{t_1}{d_o}, \qquad h_{\text{eff}} = \min(t_1,\, h - t_1)$$
  $$\tau_{\text{key}} = \frac{2\,T_{\text{Nmm}}}{d_o b L_{\text{eff}}}, \qquad \sigma_{\text{crush}} = \frac{2\,T_{\text{Nmm}}}{d_o h_{\text{eff}} L_{\text{eff}}}$$
  For a solid `25 mm` 1045 CD shaft @ `120 N·m` (`M = 60 N·m`, `8×7` key $t_1 = 4.0\text{ mm}$, $h_{\text{eff}} = 3.0\text{ mm}$ — NEVER $\min(t_1, t_2) = 3.3\text{ mm}$!, `6061-T6` hub), wind-up hits **`2.260845°/m`** (`exceeds-stiffness-limit` despite `n_y = 6.78`) and **hub crushing governs over key shear by `2.3736×`** (`n_crush = 2.4000` vs `n_shear = 5.6965`). Calculation sheets emit `K-08 3×` byte-identical LF-only Markdown & JSON.

> **`v1.16.0` Cross-References:** XCAF STEP AP242 assemblies (`A-07`), sheet-metal flat DXF/SVG patterns (`U-07`), Bridgeport DRO hole tables (`OR-04`), and **1:1 radial disc cam / planar linkage DXF/SVG & bolted-joint / shaft-keyway calculation sheets (`EQ-ASSY-006`, `EQ-ASSY-007`)** are generated off-thread from the **Machinery Workbench `HLR 2D Drawing` tab** (`source = 'mechanisms-bench'`, `0` OCCT calls, `P-13 = 0`) alongside full **Dimensioned 2D Technical Drawing Packs (`D-02` Ph. 1 & Ph. 2, `EQ-INT-010`..`EQ-INT-013`)**, **ISO 10303-242 STEP AP242 Semantic PMI + `X-02` CAx-IF GVP v4.6 (`X-04`, `EQ-INT-014`)**, **Offline Virtual Machine Verification (`OR-15`, `EQ-INT-008`, `EQ-CAM-007`)**, **Bidirectional Material Compensation (`OR-16`, `EQ-INT-006`)**, and **Non-Destructive Parametric Exploded Views (`G-11` #2, `EQ-ASSY-005`)**.

---

## 8. Helical Compression/Torsion Springs & Almen–Laszlo Belleville Disc Springs (`EQ-ASSY-008`, `EQ-ASSY-009`, `Trap S1`–`Trap S6`)

### 8.1 Helical Compression & Helical Torsion Springs: Wahl Curvature, Exact Euler–Haringx Buckling, Surge Resonance & Fatigue (`EQ-ASSY-008`)

- **Provenance:** `exact-analytical` (exact Wahl 1944/1963, Haringx 1948, 1D wave surge, and Goodman/Soderberg/Gerber + Basquin mechanics with `sourceTag: 'reference-default'` wire presets overridable to `'owner-calibrated'` via `customMaterial`; `ADR 043` §3–§4, `machining` profile `1e-3 / 1e-5 mm`, `Trap S1`–`Trap S4b`)
- **Source:** `packages/assembly/src/springs/helical-springs-fatigue-buckling.ts` (`SpringBenchError`, `SPRING_WIRE_MATERIAL_CATALOG`, `SPRING_BUCKLING_FIXITY_ALPHA`, `TORSION_UNWIND_YIELD_KNOCKDOWN`, `computeWahlFactor`, `computeBergstrasserFactor`, `computeTorsionCurvatureFactors`, `evaluateHelicalCompressionSpring`, `evaluateHelicalTorsionSpring`)
- **Helical Compression Spring Mechanics (`BaseS1`, `Trap S1`–`Trap S3`):**
  $$C = \frac{D}{d}, \qquad k = \frac{G\,d^4}{8\,D^3\,N_a}, \qquad K_s = 1 + \frac{0.5}{C}, \qquad K_B = \frac{4C + 2}{4C - 3}, \qquad K_W = \frac{4C - 1}{4C - 4} + \frac{0.615}{C}$$
  $$\tau_0(F) = \frac{8 F D}{\pi d^3}, \qquad \tau_W = K_W \tau_0, \qquad S_{ut}(d) = \frac{A}{d^m}, \qquad S_{su} = 0.67\,S_{ut}, \qquad S_{se} = \frac{S_{sa}}{1 - S_{sm}/S_{su}}$$
  - **Exact Material-Dependent Euler–Haringx Buckling (`Trap S2`, Hamilton Reconciliation `#1a`):**
    $$C_1 = \frac{E}{2(E - G)}, \qquad C_2 = \frac{2\pi^2(E - G)}{2G + E}, \qquad L_{0,\text{abs}} = \frac{\pi D}{\alpha}\sqrt{\frac{2(E - G)}{2G + E}}, \qquad y_{\text{cr}} = L_0 C_1\!\left(1 - \sqrt{1 - \frac{C_2}{(\alpha L_0 / D)^2}}\right)$$
    Exact alloy-dependent stability constants replace the `2.63 / alpha` textbook rule-of-thumb (which drifts up to `+3.40%` on 302 stainless).
  - **1D Wave Longitudinal Surge Resonance (`Trap S3`):** $f_{n,\text{fixed-fixed}} = \frac{1000\,d}{2\pi D^2 N_a}\sqrt{\frac{500\,G}{\rho}}$ (`0.5×` for `'fixed-free'`); flags `'surge-resonance-fail'` when $f_n / f_{\text{exc}} < 10.0$.
  - **Tri-Criteria Fatigue + Basquin Finite Life (`Trap S1`, Hamilton Reconciliation `#1b`):** Evaluates Soderberg, Goodman, and Gerber ($n_{\text{Sod}} < n_{\text{Good}} < n_{\text{Gerb}}$ for $\tau_a, \tau_m > 0$) with exact $\tau_a \le 10^{-12}$ and $|\tau_m| \le 10^{-12}$ zero-branch `NaN` guards and compressive mean clamping $\tau_m^+ = \max(0, \tau_m)$, plus Basquin $S_{sf}(N) = a_{\text{SN}} N^{b_{\text{SN}}}$ on $10^3 < N < 10^7$.
  - **`BaseS1` & Traps:** `BaseS1` (`music-wire-a228`, `d=2.5, D=20, Na=8, L0=60`, `y=[4, 16]`, `f_exc=10 Hz`) passes with $k = 6.179810\text{ N/mm}$, $K_W = 1.184018$, $n_{s,W} = 2.282951$, $n_{\text{Good}} = 1.655230$, $L_{0,\text{abs}} = 103.847717\text{ mm}$, $f_n = 282.424810\text{ Hz}$. `Trap S1` ($C=3.0$) proves Wahl yield failure ($n_{s,W} = 0.980644 < 1.0$) where nominal/direct factors falsely pass (`1.5494`/`1.3281`) and predicts $N_{\text{est}} = 193{,}059.56$ cycles. `Trap S2` ($L_0 = 96, D = 12$) fails Euler–Haringx buckling ($y_{\text{cr}} = 18.866787 < 28\text{ mm}, n_{\text{buck}} = 0.673814$), clearing when `isGuided: true`. `Trap S3` catches 6th-harmonic surge ($f_n/f_{\text{exc}} = 6.002078 < 10$).
- **Helical Torsion Spring Mechanics (`BaseS2`, `Trap S4a`–`Trap S4b`):**
  $$K_i = \frac{4C^2 - C - 1}{4C(C - 1)}, \qquad K_o = \frac{4C^2 + C - 1}{4C(C + 1)}, \qquad N_e = N_b + \frac{l_1 + l_2}{3\pi D}, \qquad k_{\theta,\text{rad}} = \frac{E d^4}{64 D N_e}$$
  - **`BaseS2`:** `music-wire-a228`, `d=2, D=12, Nb=8, l1=l2=20, M=[100, 700] N·mm, d_arbor=8.5 mm` yields $k_{\theta,\text{rad}} = 516.239695\text{ N·mm/rad}$, $\theta_{\max} = 77.690743^\circ$, $n_y = 1.532804$, $n_{\text{Good}} = 1.094222$ (`passed: true`, `fatigueStatus: 'fatigue-margin-warn'` per Hamilton Reconciliation `#1c`), and $D_i' = 9.684792\text{ mm}$ (`+1.184792 mm` arbor clearance).
  - **`Trap S4a` (`'unwind'`):** Applies `TORSION_UNWIND_YIELD_KNOCKDOWN = 0.60` ($n_y = 0.757385 < 1.0$) and flags `'unwind-residual-stress-fail'`. **`Trap S4b` (arbor bind):** Wind-up contracts $D_i' = 9.662909 < 9.75\text{ mm}$ (`-0.087091 mm` clearance, `'arbor-bind-fail'`).

### 8.2 Almen–Laszlo (1936) Belleville Conical Disc Springs & Stack Hysteresis (`EQ-ASSY-009`)

- **Provenance:** `exact-analytical` (exact Almen & Laszlo 1936 ASME *Transactions* closed-form nonlinear elasticity with `sourceTag: 'reference-default'` disc presets overridable to `'owner-calibrated'` via `customMaterial`; `ADR 043` §3–§4, `Trap S5a`–`Trap S6`, `K-08`)
- **Source:** `packages/assembly/src/springs/belleville-disc-springs.ts` (`BELLEVILLE_MATERIAL_CATALOG`, `BELLEVILLE_CYCLIC_DEFLECTION_LIMIT_RATIO`, `SPRING_BENCH_PRESETS`, `computeAlmenLaszloConstants`, `evaluateBellevilleDiscPoint`, `evaluateBellevilleDiscSpring`, `buildSpringsBenchReport`, `renderSpringsBenchMarkdown`, `serializeSpringsBenchJson`)
- **Almen–Laszlo Constants, Nonlinear Load/Stiffness & 15-Digit Stress Identity ($\delta = D_e/D_i \in (1.1, 5.0]$, $\gamma = h_0/t$, $u = s/t$):**
  $$M_{\text{AL}} = \frac{6}{\pi \ln\delta}\left(\frac{\delta - 1}{\delta}\right)^2, \qquad C_1 = \frac{6}{\pi \ln\delta}\left(\frac{\delta - 1}{\ln\delta} - 1\right), \qquad C_2 = \frac{6}{\pi \ln\delta}\left(\frac{\delta - 1}{2}\right)$$
  $$F(s) = \frac{4 E}{1 - \nu^2}\,\frac{t^4}{M_{\text{AL}} D_e^2}\,u\!\left[(\gamma - u)\!\left(\gamma - \frac{u}{2}\right) + 1\right], \qquad k(s) = \frac{4 E}{1 - \nu^2}\,\frac{t^3}{M_{\text{AL}} D_e^2}\!\left[\frac{3}{2}(u - \gamma)^2 + 1 - \frac{\gamma^2}{2}\right]$$
  $$\sigma_{OM} = -P_\sigma\frac{3}{\pi}, \quad \sigma_I = -P_\sigma\!\left[C_1\!\left(\gamma - \frac{u}{2}\right) + C_2\right], \quad \sigma_{II} = -P_\sigma\!\left[C_1\!\left(\gamma - \frac{u}{2}\right) - C_2\right], \quad \sigma_{III} = +\frac{P_\sigma}{\delta}\!\left[(2C_2 - C_1)\!\left(\gamma - \frac{u}{2}\right) + C_2\right]$$
  All rim stresses match exact rigid-section elasticity to `<= 9.09e-13 MPa` (`15` significant digits), and at $h_0/t = \sqrt{2}$ the zero-stiffness plateau satisfies $|k(h_0)| \le 10^{-12}\text{ N/mm}$.
- **Stack Hysteresis & Kinematic Radial Guide Clearance (`BaseS3`, `Trap S5a`–`Trap S6`):**
  $$f_{\text{fric}} = \mu_M(n_p - 1) + \mu_R, \qquad F_{\text{load}} = \frac{n_p F_{\text{disc}}}{1 - f_{\text{fric}}}, \qquad F_{\text{unload}} = \frac{n_p F_{\text{disc}}}{1 + f_{\text{fric}}}, \qquad \eta_{\text{hyst}} = \frac{2 f_{\text{fric}}}{1 - f_{\text{fric}}^2}$$
  $$\Delta D_e = 2\!\left[(a - r_0)\varphi\!\left(\beta - \frac{\varphi}{2}\right) + \frac{t}{2}\varphi\right], \qquad \Delta D_i = 2\!\left[(r_0 - b)\varphi\!\left(\beta - \frac{\varphi}{2}\right) + \frac{t}{2}\varphi\right]$$
  - **`BaseS3`:** `51CrV4`, `De=50, Di=25.4, t=2, h0=1.2, s=[0.2, 0.8], 1P x 4S` yields $F_{\text{disc}} = 3667.602436\text{ N}$, $F_{\text{load}} = 3781.033440\text{ N}$, $\eta_{\text{hyst}} = 6.005405\%$, $n_{s,OM} = 1.726864$, $n_{f,\text{III}} = 1.212695$ (`passed: true`, `fatigueStatus: 'fatigue-margin-warn'` per Hamilton Reconciliation `#1c`).
  - **`Trap S5a` (`h0/t = 2.0`):** Negative tangent stiffness $k(s_{\max}) = -548.853627\text{ N/mm}$ past $s_{\text{peak}} = 1.479379\text{ mm}$ (`'snap-through-unstable-fail'`). **`Trap S5b` (`h0/t = 3.2`):** Bistable inversion with $F_{\text{valley}} = -717.426991\text{ N} < 0$ (`'bistable-inversion-fail'`). **`Trap S6` (`5P x 2S` dry):** $f_{\text{fric}} = 0.45$ spikes $F_{\text{load}} = 49{,}639.521940\text{ N}$ (`112.852665%` hysteresis), exceeds the `75%` cyclic deflection limit (`89.29%`), and seizes both bore (`-0.090835 mm`) and guide rod (`-0.073189 mm`).
- **Scope Boundary (`V8`) & `K-08 3×` Determinism:** Executed off-thread in `Machinery Workbench -> HLR 2D Drawing` (`source = 'springs-belleville-bench'`, `0` OCCT calls `P-13 = 0`, `0` Bridgeport DRO sheets) emitting 1:1 LightBurn SVG, AC1015 DXF (`<= 1e-4 mm` outer envelope), and LF-only zero-timestamp Markdown/JSON calculation sheets (`buildSpringsBenchReport`). For mill-certificate calibration (`reference-default` -> `owner-calibrated`), see [Chapter 8](./08-calibration-accuracy-audit-and-diagnostics.md).

---

## 9. Rolling-Element Bearing ISO 281:2007 `L10h`/`L_nmh` Fatigue Life & Duplex Shaft Preload, Lamé Press-Fit & Differential Thermal-Growth Bench (`EQ-ASSY-010`, `EQ-ASSY-011`, `Trap B1`–`Trap B6`)

### 9.1 Rolling-Element Bearing ISO 281:2007 Fatigue Life, Walther Lubrication & Speed/Skidding Envelope (`EQ-ASSY-010`)

- **Provenance:** `exact-analytical` (published ISO 281:2007 closed-form systems-approach fatigue life, ASTM D341/Walther oil viscosity-temperature interpolation, and classical static/speed/skidding mechanics with `sourceTag: 'reference-default'` nominal bearing/lubricant/contamination catalogs overridable to `'owner-measured'` via `measuredViscosityMm2PerS`, `customContaminationFactorEc`, or `customBearing`; `ADR 047` §3–§4, `machining` profile `1e-3 / 1e-5 mm`, `Trap B1a`–`Trap B3c`)
- **Source:** `packages/assembly/src/bearings/bearing-life-iso281.ts` (`BearingBenchError`, `BEARING_CATALOG_PRESETS`, `BEARING_LUBRICANT_CATALOG`, `BEARING_CONTAMINATION_PRESETS`, `computeWaltherViscosityMm2PerS`, `computeIso281ReliabilityFactorA1`, `computeIso281ReferenceViscosityNu1`, `computeIso281LifeFactorAIso`, `evaluateBearingLifeIso281`, `buildBearingLifeSchematic2D`, `buildBearingLifeOverlay3D`)
- **ISO 281:2007 Dynamic Load, Basic & Modified Rating Life, Reliability & Walther EHD Film (`BaseB1`, `Trap B1`–`Trap B3`):**
  $$P = \begin{cases} Y_{\text{hi}} F_a & F_r = 0 \text{ (axial-capable)} \\ F_r & F_a / F_r \le e \text{ or non-locating} \\ X_{\text{hi}} F_r + Y_{\text{hi}} F_a & F_a / F_r > e \end{cases}, \qquad L_{10} = \left(\frac{C}{P}\right)^p, \qquad L_{10h} = \frac{10^6}{60\,n}\,L_{10}$$
  $$a_1(R) = 0.05 + 0.95\left(\frac{\ln(100/R)}{\ln(100/90)}\right)^{2/3}, \qquad \nu_1 = \begin{cases} 45000\,n^{-0.83} d_m^{-0.5} & n < 1000\text{ rpm} \\ 4500\,n^{-0.5} d_m^{-0.5} & n \ge 1000\text{ rpm} \end{cases}, \qquad \kappa_{\text{raw}} = \frac{\nu(T_{\text{op}})}{\nu_1}$$
  $$L_{nm} = a_1\,a_{\text{ISO}}(\kappa_{\text{eff}}, e_C C_u / P)\,L_{10}, \qquad L_{nmh} = a_1\,a_{\text{ISO}}\,L_{10h}, \qquad P_0 = \max(F_r, X_0 F_r + Y_0 F_a), \qquad S_0 = \frac{C_0}{P_0}$$
  with $p = 3$ (ball) and $p = 10/3$ (roller), $\kappa_{\text{eff}} = \min(4.0, \max(0.1, \kappa_{\text{raw}}))$, $a_{\text{ISO}}$ capped strictly at `50.0` (including the light-load asymptote guard $u \ge 1 \Rightarrow 50.0$), and minimum anti-skidding radial load $F_{r,\min} = (0.01\text{ ball}\mid 0.02\text{ roller})C$.
  - **`BaseB1` & `BaseB1-roller` / `BaseB1-cal`:** `7008-C-15deg` (`2200/800 N`, `6000 rpm`, `ISO VG 32 @ 65°C`, `normal`, `90%`) passes with $L_{10h} = 2347.5749\text{ h}$, $\kappa_{\text{raw}} = 1.640784$, $a_{\text{ISO}} = 9.609473$, $L_{nmh} = 22558.9580\text{ h}$, $S_0 = 7.090909$, and exact `15.000000 × 68.000000 mm` 1:1 cross-section; supplying `measuredViscosityMm2PerS: 24.0` flips `sourceTag -> 'owner-measured'` (`L_nmh = 43397.5589 h`); `30206` tapered roller (`4500/1200 N`, `1200 rpm`, `95%`) passes with $a_1(95) = 0.637912$ and $L_{nmh} = 49121.0325\text{ h}$.
  - **`Trap B1`–`Trap B3` Guards:** `Trap B1a` catches starved boundary film ($\kappa_{\text{raw}} = 0.040331 < 0.1$, `'starved-boundary-fail'`), `Trap B1b/c` shows severe contamination collapse (`467.35 h`) vs `30.53×` life rescue (`14269.67 h`); `Trap B2a` catches static brinelling ($S_0 = 0.909722 < 1.0$), `Trap B2b` rejects sustained axial load on non-locating `NU206` (`'non-locating-axial-fail'`), and `Trap B2c` applies high-$F_a/F_r$ load factors ($P = 3657\text{ N}$); `Trap B3a/c` catches grease overspeed ($n/n_{\text{lim}} = 1.1111$) vs oil-jet rescue (`0.7692`), and `Trap B3b` catches high-speed skidding ($F_r = 80 < F_{r,\min} = 208\text{ N}$ at $n/n_{\text{lim}} = 0.4615 > 0.30$).

### 9.2 Duplex Shaft Preload, Thick-Wall Lamé Press-Fit Clearance & Differential Thermal Growth (`EQ-ASSY-011`)

- **Provenance:** `exact-analytical` (thick-wall Lamé cylinder elasticity, linear thermal expansion, and Palmgren/Harris Hertzian duplex axial preload kinematics with `sourceTag: 'reference-default'` shaft/housing alloy catalogs overridable to `'owner-measured'` via `customMaterial`; `ADR 047` §3–§4, `Trap B4a`–`Trap B6c`, `K-08`)
- **Source:** `packages/assembly/src/bearings/shaft-preload-thermal.ts` (`BEARING_HOUSING_MATERIAL_CATALOG`, `BEARING_WORKBENCH_PRESETS`, `BALL_PRELOAD_LIFTOFF_MULTIPLIER`, `ROLLER_PRELOAD_LIFTOFF_MULTIPLIER`, `computeLameInnerRingExpansionFactor`, `computeLameOuterRingContractionFactor`, `evaluateShaftPreloadThermal`, `buildShaftPreloadSchematic2D`, `buildShaftPreloadOverlay3D`, `renderBearingsBenchMarkdown`, `serializeBearingsBenchJson`, `buildBearingWorkbench`)
- **Effective Spread, Thick-Wall Lamé Fit Clearance & Dissimilar-Alloy Housing Fit Loss (`BaseB2`, `Trap B4`–`Trap B6`):**
  $$L_{\text{eff}} = \begin{cases} L_{\text{span}} + 2 a_{\text{off}} & \text{DB (O)} \\ L_{\text{span}} - 2 a_{\text{off}} & \text{DF (X)} \\ L_{\text{span}} & \text{DT} \end{cases}, \qquad \Delta_{\text{fit,loss}} = (\alpha_h - \alpha_b) D (T_h - T_{\text{amb}}), \qquad \delta_{h,\text{op}} = \delta_h - \Delta_{\text{fit,loss}}$$
  $$C_{\text{op}} = C_{\text{init}} - k_{\text{inner}}\max(0,\delta_s) - k_{\text{outer}}\max(0,\delta_{h,\text{op}}) - \alpha_b d_m (T_i - T_o)$$
  $$\Delta\delta_{\text{pair}} = \begin{cases} +\Delta L_{\text{th}} + \Delta_{\text{rad}\to\text{ax}} & \text{DF} \\ -\Delta L_{\text{th}} + \Delta_{\text{rad}\to\text{ax}} & \text{DB} \\ 0 & \text{DT} \end{cases}, \qquad F_{pr,\text{th}} = \left(\frac{\max(0,\delta_{pr,0} + \tfrac{1}{2}\Delta\delta_{\text{pair}})}{K_\delta}\right)^{1/m}, \qquad F_{a,\text{liftoff}} = 2^{1/m} F_{pr,\text{th}}$$
  with exact lift-off multipliers `BALL_PRELOAD_LIFTOFF_MULTIPLIER = 2^(3/2) = 2.8284271247461903` and `ROLLER_PRELOAD_LIFTOFF_MULTIPLIER = 2^(10/9) = 2.160119477784612`, explicit $\alpha = 0 \Rightarrow \Delta_{\text{rad}\to\text{ax}} = 0$ guard, and 60-iteration bisection solving $F_{aA}(\delta_{\text{ext}}) - F_{aB}(\delta_{\text{ext}}) = |F_{a,\text{ext}}|$ to `< 1e-15` relative error.
  - **`BaseB2` & `Trap B4`–`Trap B6`:** `BaseB2` (`7008-C-15deg` `DB`, `L=100`, `ovh=40`, steel/steel, `fit=10/0 µm`, `Ti=50/To=44/Ts=48/Th=44°C`, `Fpr=450 N`, `Fr=900/Fa=600 N`) passes with $L_{\text{eff}} = 129.46\text{ mm}$, $C_{\text{op}} = +6.0095\text{ µm}$, $F_{pr,\text{th}} = 576.8689\text{ N}$, $F_{\text{lift}} = 1631.6317\text{ N}$, $F_{aA}/F_{aB} = 903.3499 / 303.3499\text{ N}$, and exact `115.000000 × 68.000000 mm` 1:1 duplex section. `Trap B4a/c` catches CN press-fit + $\Delta T$ crush ($C_{\text{op}} = -22.1697\text{ µm}$) vs C3 clearance rescue (`+1.8303 µm`); `Trap B4b` catches hot 6061-T6 aluminum housing outer-ring fit loss ($\delta_{h,\text{op}} = -30.2540\text{ µm}$); `Trap B5a/b` contrasts `DF` thermal preload seizure ($1800.99\text{ N}$) against `DB` relief (`787.81 N`, `2.29×` lower), and `Trap B5c` catches `DF` effective spread collapse ($L_{\text{eff}} = -9.60\text{ mm} \le 0$, $R_A = R_B = \text{null}$); `Trap B6a/b` catches Bearing B thrust lift-off ($F_a = 2400 > 1631.63\text{ N} \Rightarrow F_{aB} = 0$) vs `30206` tapered-roller rescue (`117.250000 × 62.000000 mm`), and `Trap B6c` rejects reverse thrust on `DT` tandem pairs.
- **Scope Boundary & `K-08 3×` Determinism:** Executed off-thread in `Machinery Workbench -> HLR 2D Drawing` (`source = 'bearing-life-preload-bench'`, `0` OCCT calls `P-13 = 0`, `0` edits to `assembly-panel.ts`), reusing `buildBench2DDocument` to emit 1:1 LightBurn SVG, `AC1015` DXF (`auditDxf` `0` errors, `<= 1e-4 mm`), and LF-only zero-timestamp zero-G-code Markdown/JSON inspection sheets (`findForbiddenCncCodeTokens === []`). For shop viscosity and material-cert overrides (`reference-default` -> `owner-measured`), see [Chapter 8](./08-calibration-accuracy-audit-and-diagnostics.md).
