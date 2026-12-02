# Chapter 7 — Tier-2 Multi-Axis CAM, Volumetric Stock Simulation & 8-Dialect Posts

This chapter documents the complete machining science in `@sjcad/cam`: feeds and speeds, 2.5D adaptive clearing & helical ramping, 3-axis hybrid B-Rep/mesh drop-cutter & scallop height, 8-topology 5-axis rotary kinematics, Z-Map & Tri-Dexel volumetric gouge/holder collision simulation, 8 CNC post-processor dialects, independent `C-07` forward-kinematic back-plotting, and the mandatory 3-Stage CNC Commissioning Protocol.

---

## 1. Starter Tool Library, Machine Envelope & Feeds/Speeds (`EQ-CAM-001`)

- **Provenance:** `reference-default` (calibrated via Measurement Kit Test 6)
- **Source:** `packages/cam/src/library/tool-library.ts` (`DEFAULT_CNC_ENVELOPE_MM`, `DEFAULT_MATERIAL_PRESETS`, `STARTER_SHOP_TOOL_LIBRARY`, `computeMaterialFeedsAndSpeeds`)
- **Reference Machine Envelope:** `406 × 279 × 254 mm` (`X/Y/Z` intersection of Haas Mini Mill & Tormach 1100MX), `500–10,000 RPM`, `1.5 kW` spindle.
- **Starter Library (16 tools):** `T1`–`T13` milling/drilling/tapping/boring/thread-milling tools (all carrying `DEFAULT_ER20_HOLDER` stepped profile `Ø34 × 22 mm` + `Ø46 × 30 mm`), plus `T20` CO2 laser (`0.14 mm`), `T21` drag-knife (`0.5 mm` offset), and `T22` tangential C-axis knife.
- **Cutting Speed, Chip Load & Feed Equations:**
  $$N = \operatorname{round}\!\left(\operatorname{clamp}\!\left(\frac{1000\,V_c}{\pi D},\; N_{\min},\; N_{\max}\right)\right), \qquad f_z = \max\!\left(f_{z,\min},\; f_{z,0}\cdot\operatorname{clamp}\!\left(\frac{D}{6},\; 0.5,\; 1.25\right)\right)$$
  $$F = \operatorname{round}(N \cdot Z \cdot f_z), \qquad F_{\text{plunge}} = \max(50,\; \operatorname{round}(0.25\,F))$$
  $$a_p = \min(L_f,\; D\cdot k_{ap}), \qquad a_e = \min\!\left(\frac{D}{2}(1 - \cos\theta_{\text{target}}),\; D\cdot\frac{\text{pct}}{100}\right), \qquad Q_{\text{peck}} = D\cdot k_{\text{peck}}$$
  Starter alloy presets (`reference-default`): `al-6061-t6` ($V_c=200\text{ m/min}$, $f_z=0.04$, $48^\circ$, mist), `brass-c36000` ($150\text{ m/min}$, $0.035$, $48^\circ$, air), `stainless-304-316l` ($68\text{ m/min}$, $0.024$, $36^\circ$, flood).

---

## 2. 2.5D Milling, Adaptive Engagement & Helical Ramping (`EQ-CAM-002`)

- **Provenance:** `exact-analytical` (ADR 011 `C-03`, `C-06`)
- **Source:** `packages/cam/src/toolpaths/milling-25d.ts` (`computeAnalyticEngagementDeg`, `generate2DContourToolpath`, `generate2DPocketToolpath`, `generate2DAdaptiveToolpath`, `generateDrillCycleToolpath`, `generateHelicalThreadMillToolpath`)
- **Radial Engagement Angle $\theta_{\text{eng}}$ (`C-06`):**
  $$\theta_{\text{eng}}(a_e, R) = \arccos\!\left(\operatorname{clamp}\!\left(1 - \frac{\min(2R, a_e)}{R},\; -1,\; 1\right)\right)\cdot\frac{180}{\pi}, \qquad a_{e,\text{nom}} = R(1 - \cos\theta_{\text{target}})$$
  Adaptive clearing maintains a live 2D stock bitmap (capped near `300×300`), probes `90` angular samples across $[-\pi/2, +\pi/2]$, discovers up to `16` disjoint multi-region helical entry lobes around islands (INBOX `#23`, `>= 95%` clearance with `0` gouges), applies concave Law-of-Cosines spiral step scaling $dr = 0.65\,a_{e,\text{nom}} / (1 + R/\max(r_{\text{curr}}, 0.25R))$, and enforces $\theta_{\max} \le \theta_{\text{target}} + 2^\circ$ (`C-06`).
- **Helical Ramp Entry:**
  $$\Delta z_{\max} = \max\!\big(0.05,\; 2\pi r_h \tan(\max(0.5^\circ, \alpha_{\text{ramp}}))\big), \qquad n_{\text{turns}} = \max\!\left(1,\; \left\lceil\frac{z_{\text{from}} - z_{\text{to}}}{\Delta z_{\max}}\right\rceil\right)$$
  Emits $n_{\text{turns}}$ full `arc-ccw` helical revolutions (`3.0°` pocket / `2.5°` adaptive default) plus one flat cleanup pass at `toZMm`.
- **Native Arc Preservation (`C-03`):** `tryAnalyticOffsetContour` offsets lines and arcs analytically so circular features remain 100% native `G2`/`G3` moves with zero faceting.
- **Helical Thread Milling & Rigid Tapping:** Rigid tap feed $F = N \cdot p$; thread mill orbit radius $R_{\text{orbit}} = (D_{\text{maj}} - D_{\text{tool}})/2$ (internal) or $(D_{\text{maj}} + D_{\text{tool}})/2$ (external) with exact $\Delta Z = \pm p$ per $360^\circ$ arc.

---

## 3. 3-Axis Hybrid Drop-Cutter & Constant-Scallop Math (`EQ-CAM-003`)

- **Provenance:** `exact-analytical` (ADR 011 `C-02 <= 1e-3 mm`, `C-09`)
- **Source:** `packages/cam/src/toolpaths/drop-cutter-3axis.ts` (`createHybridSurfaceModelFromBRep`, `generate3DParallelToolpath`, `generate3DScallopToolpath`, `generate3DWaterlineToolpath`, `generate3DPencilToolpath`, `generate3DRestToolpath`)
- **Toroidal Cutter Geometry:** With stock-to-leave $s$ and radius $R = D/2 + s$: flat endmill $(r_1 = R, r_2 = 0)$, ball endmill $(r_1 = 0, r_2 = R)$, bull-nose $(r_2 = r_c + s, r_1 = \max(0, R - r_2))$.
  - Analytic sphere/torus/horizontal-cylinder contact evaluates to **`<= 1e-12 mm`**.
  - Triangle mesh drop-cutter runs an XY flat SoA BVH (`leaf = 8`, `nodeMaxZ` pruning) testing interior facet, edge (analytic ball / 16-step golden-section bull-nose), and vertex heights.
  - Freeform B-Rep faces auto-enable exact OCCT surface projection refinement (`<= 1e-7 mm` fixed-point convergence) whenever `toleranceMm <= 1e-3`.
- **Constant-Scallop Stepover (`generate3DScallopToolpath`):** For target cusp height $h \le 0.5 R_{\text{eff}}$:
  $$s_{\text{flat}} = 2\sqrt{2 R_{\text{eff}} h - h^2}, \qquad s_{\text{adapted}} = \operatorname{clamp}\!\big(s_{\text{flat}} \cdot \max(0.25, \min n_z),\; s_{\min},\; s_{\max}\big)$$
  $$h_{\text{est}} = R_{\text{eff}} - \sqrt{\max\!\left(0,\; R_{\text{eff}}^2 - \frac{1}{4}\left(\frac{s_{\text{adapted}}}{\cos\alpha_{\min}}\right)^2\right)}$$
- **Active Document Solid & Stepover Honesty (Wave 9):** `3d-parallel` and `5-axis-swarf` machine the active visible document solid directly (displaying an explicit amber `Demo Fallback` badge if the document is empty or lacks swarf flanks), and honor user-entered `stepover` verbatim up to the interactive 400-pass warning cap (`safeMinStepoverMm = max(0.05, ceil(((y1-y0)/400)*100)/100)`).

---

## 4. 5-Axis Rotary Kinematics, Swarf/Surface & `G93` Feed (`EQ-CAM-004`)

- **Provenance:** `exact-analytical` (ADR 011 `C-04 <= 1.0°`)
- **Source:** `packages/cam/src/kinematics/multiaxis-kinematics.ts`, `packages/cam/src/multiaxis/multiaxis-toolpaths.ts` (`solveForwardKinematics`, `solveInverseKinematics`, `decomposeTiltedWorkplane`, `subdivideAndSolveFiveAxisMoves`, `generate5AxisSwarfToolpath`, `generate5AxisSurfaceToolpath`)
- **8 Rotary Topologies (`R_T` table, `R_H` head):** `3-axis`, `4-axis-{a,b,c}`, `5-axis-ac-trunnion` ($R_x(A)R_z(C), I$), `5-axis-bc-trunnion` ($R_y(B)R_z(C), I$), `5-axis-bc-head-table` ($R_z(C), R_y(B)$), `5-axis-ab-head-head` ($I, R_x(A)R_y(B)$).
- **Forward Kinematics:**
  $$\mathbf{h}_z = R_H\mathbf{e}_z, \qquad \mathbf{a}_{\text{wcs}} = \frac{R_T^T \mathbf{h}_z}{\|R_T^T \mathbf{h}_z\|}$$
  Without TCPC (pivot offset $\mathbf{o}$, pivot-to-gauge length $L_p$): $\mathbf{p}_{\text{wcs}} = \mathbf{o} + R_T^T(\mathbf{p}_{\text{mach}} - \mathbf{o} + L_p\mathbf{h}_z - [0,0,L_p]^T)$.
- **Inverse Kinematics & Dual-Branch Singularity Unwind:** For `5-axis-ac-trunnion` given unit tool axis $[i, j, k]$:
  $$t_0 = \arccos(k), \qquad C_0 = \begin{cases} C_{\text{prev}} & \sqrt{i^2+j^2} < 10^{-9} \\ \operatorname{atan2}(i, j) & \text{otherwise} \end{cases}, \qquad (A, C) \in \{(t_0, C_0),\; (-t_0, C_0 + 180^\circ)\}$$
  Both dual branches are unwrapped by integer $360^\circ$ turns inside axis travel limits (`DEFAULT_5AXIS_AC_TRUNNION_KINEMATICS`: $A \in [-110^\circ, 110^\circ]$) and selected by minimum L1 angular step $|p - p_{\text{prev}}| + |s - s_{\text{prev}}|$ (throwing `KINEMATICS_LIMIT_EXCEEDED` if neither fits).
- **`3+2` Tilted Workplanes:** Decomposes orthonormal frames into both intrinsic Z-Y-Z (`G68.2` `I, J, K`) and spatial X-Y-Z (`PLANE SPATIAL` / `CYCLE800`), keeping child moves strictly in local workplane coordinates.
- **5-Axis Subdivision & `G93` Inverse-Time Feed (`1/min`):** Recursively subdivides linear XYZ + SLERP axis moves until $\max(\text{geodesicStep}, |\Delta A|, |\Delta B|, |\Delta C|) \le 1.0^\circ$ (`C-04`), computing:
  $$F_{\text{inv}} = \operatorname{clamp}\!\left(\frac{1}{\max\!\left(\dfrac{\Delta s}{\max(10^{-3}, F)},\; \dfrac{\Delta\theta_{\max}}{3600},\; \dfrac{10^{-4}}{\max(1, F)}\right)},\; 0.01,\; 9999.999\right)$$
- **5-Axis Swarf & Surface Contact:** Swarf aligns tool axis $\mathbf{a}$ along ruled face rulings ($\text{straightness} \le 0.02\text{ mm}$) with tip $\mathbf{p}_{\text{tip}} = \mathbf{p}_0 + f(\mathbf{p}_1 - \mathbf{p}_0) + (r_{\text{off}} + d_{\text{lead}})\mathbf{n} - h_{\text{overhang}}\mathbf{a}$. Simultaneous surface computes Darboux lead/tilt + optional `HolderCollisionDetector.computeTiltAwayAxis()` (up to `45°`) and exact ball/bull-nose contact tip $\mathbf{p}_{\text{tip}} = \mathbf{p}_o + r_c(\mathbf{n}-\mathbf{a}) + r_f\mathbf{u}_\perp$.

---

## 5. Volumetric Stock Simulation & Holder Collision (`EQ-CAM-005`)

- **Provenance:** `exact-analytical` (ADR 011 `C-05`, `C-08`)
- **Source:** `packages/cam/src/sim/{zmap-simulator,tridexel-collision}.ts` (`ZMapSimulator`, `cutterTipOffsetZ`, `TriDexelSimulator`, `HolderCollisionDetector`)
- **2.5D/3-Axis Z-Map (`zmap-simulator.ts`):** `Float32Array` heightfield (`4 B/cell`, default `16M` cells = `64 MiB`, hard ceiling `25M` cells = `100 MiB`). Analytic cutter offsets (`ball`: $R - \sqrt{R^2 - d^2}$; `drill`/`chamfer`: $d / \tan(\theta_{\text{tip}}/2)$); gouge violation flagged wherever $\text{targetZ} - \text{simZ} > \text{tol}$ (`C-05`: `0` gouges).
- **5-Axis Tri-Dexel (`tridexel-collision.ts`):** Three orthogonal ray banks (`nx*ny + nx*nz + ny*nz`, `17 B/ray` inline 2-span + overflow `Map`, default `64 MiB` / hard ceiling `128 MiB` = `6.1M` rays). Subtracts exact tilted cylinder & ball-sphere intervals across all 3 ray banks along SLERP-interpolated moves.
- **Stepped Capsule Collision (`HolderCollisionDetector`, `C-08`):** Models flute (non-cutting vs fixtures/table/rapid-in-stock), shank, and stepped holder segments; flags collision whenever exact segment-to-triangle BVH, segment-to-AABB fixture, or table distance $d < r_{\text{seg}} + \text{clearance} - 10^{-6}\text{ mm}$.

---

## 6. 8-Dialect Post-Processors, Independent `C-07` Back-Plot & Machine Safety (`EQ-CAM-006`)

- **Provenance:** `normative` (controller G-code / Klartext / HPGL dialects + ADR 018 safety gates)
- **Source:** `packages/cam/src/posts/{dialects,gcode-core,backplot-verifier}.ts` (`POST_DIALECT_ORDER`, `postProcessCamProgram`, `backPlotAndVerifyPostOutput`, `format4dp`)
- **All 8 Dialects (`OR-08` priority order):**
  1. `haas-ngc` (`.nc`: `G90 G94 G17 G40 G49 G80`, `G21`/`G20`, `G53 G0 Z0.`, `G254`/`G68.2`/`G234`, `G187`)
  2. `linuxcnc-pathpilot` (`.ngc`: `G43.4`, `G64 P/Q`)
  3. `grbl` (`.nc`: 2.5D/3-axis only, rejects TWP/TCPC, expands canned drills)
  4. `mach3-4` (`.tap`: `G91.1`, pre-transformed TWP/TCPC)
  5. `fanuc` (`.nc`: `G91 G28 Z0.`, `G68.2`, `G43.4`, `G05.1 Q1`)
  6. `siemens-sinumerik` (`.mpf`: `G71`/`G70`, `SUPA G0 Z0 D0`, `CYCLE800`, `TRAORI`, `CYCLE832`)
  7. `heidenhain-tnc` (`.h`: `BEGIN PGM`, `L Z+0 R0 FMAX M91`, `PLANE SPATIAL`, `M128`/`FUNCTION TCPM`)
  8. `hpgl-plt` (`.plt`: 2.5D only, `40 plu/mm` via `@sjcad/interchange`)
- **Hard-Coded Machine Safety Invariants:**
  - Exact unit scaling `uScale = (in ? 1/25.4 : 1)` formatted via `format4dp` (eliminating `-0.0000`).
  - **Zero `R`-word arcs** (`IJK` only; rejects `|r_start - r_end| > 1e-4 mm`).
  - **Z-first safe shutdown** before every tool change, workplane activation, and program end (cancels `G93`/`G80`/TCPC/TWP, then retracts Z to machine home).
- **Independent `C-07` Forward-Kinematic Back-Plot (`backplot-verifier.ts`):** Parses emitted text independently (zero shared kinematics code), checks **6/6 mandatory safety blocks**, and enforces:
  - Metric TCPC / 3-axis tip error **`<= 0.0001 mm`**, non-TCPC **`<= 0.001 mm`**, inch **`<= 0.00254 mm`**, tool axis error **`<= 0.001°`**, arc radius error **`<= 0.0001 mm`** (HPGL `<= 0.025 mm` at `40 plu/mm`).
- **Mandatory 3-Stage CNC Commissioning Checklist (Before Cutting Metal):** Never cut metal on an uncalibrated `reference-default` profile — complete **Stage A** (Spindle OFF Graphics + `C-07` `6/6` PASS), **Stage B** (`+50 mm` elevated air-cut at `25%` rapid in Single Block), and **Stage C** (Test 6 Al `6061-T6` verification coupon `<= 0.05 mm`).

---

## 7. Offline Multi-Axis CNC Virtual Machine Verifier (`EQ-CAM-007`, `OR-15`, `VM-CNC-01..06`)

- **Provenance:** `exact-analytical` (`ADR 025` §3, `OR-15`, `C-05`, `C-07`, `C-08`)
- **Source:** `packages/cam/src/verify/cnc-offline-verifier.ts` (`parseEmittedCncStream`, `verifyCncOfflineArtifact`)
- **7 CNC Dialects Independently Re-Parsed:** Independently parses emitted G-code / Klartext across all `7` CNC dialects (`haas-ngc`, `linuxcnc-pathpilot`, `grbl`, `mach3-4`, `fanuc`, `siemens-sinumerik`, `heidenhain-tnc`) — including native circular arc interpolation (`G02`/`G03` `IJK` and Heidenhain `CC`/`C`/`CP`) — without sharing toolpath-generation kinematics.
- **Six Governing Verification Checks (`VM-CNC-01..06`):**
  1. **`VM-CNC-01` (Back-Plot & Kinematics):** Invokes `backPlotAndVerifyPostOutput()` enforcing tip position error **`<= 1e-4 mm`** (`horology` / TCPC) or **`<= 1e-3 mm`** (`machining` / non-TCPC) and tool-axis orientation error **`<= 0.01°`** (`AXIS_TOL_DEG = 0.01`).
  2. **`VM-CNC-02` (Volumetric Stock Gouge):** Runs `ZMapSimulator` (2.5D/3-axis) or `TriDexelSimulator` (4/5-axis) requiring **`gougeVolumeMm3 === 0`** (`GOUGE_TOL_MM = 1e-3 mm`).
  3. **`VM-CNC-03` (Tilted Holder & Rapid Collision):** Evaluates 4/5-axis FK+TWP tilted cutter/shank/holder capsules via `HolderCollisionDetector` against part mesh, fixture keep-out boxes, and table Z (`0` holder collisions, `0` rapid-in-stock crashes).
  4. **`VM-CNC-04` (Envelope, Spindle & Feed Bounds):** Audits machine X/Y/Z travel, rotary A/B/C limits, max RPM, and max feed rate against the active virtual machine preset (`virtual-machines-v1.json`) or calibrated shop profile.
  5. **`VM-CNC-05` (Companion CAx-IF STEP Consistency):** Optionally verifies companion AP214/AP242 STEP volume/area (`CAXIF_REL_TOL = 1e-4`) and centroid (`CAXIF_CENTROID_TOL_MM = 1e-3 mm`).
  6. **`VM-CNC-06` (Mandatory Stage B `+50.00 mm` Air-Cut Interlock):** Whenever `sourceTag !== 'owner-calibrated'` OR `airCutVerified !== true`, `verifyCncOfflineArtifact` emits a mandatory **Stage B `+50.00 mm` Z-shift air-cut** safety warning banner (`airCutRequired: true`), preventing uncommissioned metal cuts.
