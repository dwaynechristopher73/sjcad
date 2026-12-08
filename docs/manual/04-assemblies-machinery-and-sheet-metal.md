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

> **`v1.9.0` Cross-References:** XCAF STEP AP242 assemblies (`A-07`), sheet-metal flat DXF/SVG patterns (`U-07`), and Bridgeport DRO hole tables (`OR-04`) can be independently byte-verified prior to shop execution using the **Offline Virtual Machine Verifier (`OR-15`, `EQ-INT-008`, `EQ-CAM-007`)**; cast/molded machinery housings integrate with **Bidirectional Material Compensation (`OR-16`, `EQ-INT-006`)**; multi-level assemblies support **Non-Destructive Parametric Exploded Views (`G-11` #2, `EQ-ASSY-005`)** with zero leakage into STEP, mass, BOM, or interference outputs; and the **Machinery Workbench `HLR 2D Drawing` tab** exports full **Dimensioned 2D Technical Drawing Packs (`D-02` Ph. 1 & Ph. 2, `EQ-INT-010`..`EQ-INT-013`)** with simultaneous Phase 1 + Phase 2 accordion controls, orthographic views, planar Section `A-A`, magnified Detail `B`, ISO 129-1 dimensions, ISO 1101 / ASME Y14.5 GD&T Feature Control Frames & Datum Feature Triangles `[A][B][C]`, on-sheet Bridgeport Series I DRO XY Hole Coordinate Tables (`0` CNC G/M-codes), title blocks, `A-07` assembly BOM tables, deterministic 1:1 Multi-Sheet PDF 1.4 / SVG / DXF files, and **ISO 10303-242 STEP AP242 Semantic PMI + `X-02` CAx-IF GVP v4.6 (`X-04`, `EQ-INT-014`)** via `occt-wasm@5.18.6-sjcad.3`.
