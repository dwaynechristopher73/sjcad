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

---

## 8. 2-Axis Turning & Swiss-Type Lathe Kinematics (`EQ-CAM-008`, `H-07` / `G-09`)

- **Provenance:** `exact-analytical` (`ADR 030` §4, `H-07` promoted `MUST-MATCH <= 1e-4 mm` horology / `<= 1e-3 mm` machining; all shipped lathe machine & insert presets carry honest `sourceTag: 'reference-default'` per `OR-08`)
- **Source:** `packages/cam/src/turning/{turning-schema,turning-2axis,turning-profile-brep}.ts` (`computeCssSpindleRpm`, `computeTnrOffset`, `computeTnrFilletRadius`, `computeConstantChipAreaThreadPasses`, `computeSwissZones`, `generateTurningOperation`, `generateTurningProgram`, `extractTurningProfileFromBRep`)
- **Canonical Lathe Coordinates:** Spindle axis is `Z` (`Z = 0` at finished part front face, `Z < 0` toward chuck/collet); internal radial coordinate is `R >= 0` (`G18` XZ plane).
- **Constant Surface Speed (`G96`) & Mandatory `G50` Clamp:** For cutting speed $V_c$ (`m/min`), instantaneous diameter $D = 2R > 0$ (`mm`), and spindle ceiling $N_{\max}$ (`rpm`):
  $$N(D) = \min\!\left(N_{\max},\;\frac{1000\,V_c}{\pi D}\right), \qquad F_{\min}(D) = N(D)\cdot f_{\text{rev}}$$
  Every `G96` block MUST be preceded by `G50 S<N_max>` (Haas/Fanuc) or `G96 D<N_max> S<V_c>` (LinuxCNC), preventing runaway spindle overspeed as $D \to 0$ on slender watch arbors. Single-point threading (`G76`/`G32`/`G33`) strictly locks fixed spindle speed (`G97`).
- **ISO 1832 Tool Nose Radius Compensation (`TNR`, Virtual Tip `Q in {1..8}`):** For right-hand OD inserts (`Q = 3`, shift $s = (-1, -1)$) with nose radius $r_n$ on a surface with outward normal angle $\alpha$ (`0` = `+R` cylinder, $\pi/2$ = `+Z` face):
  $$\Delta R = r_n(\cos\alpha - 1), \qquad \Delta Z = r_n(\sin\alpha - 1)$$
  At a $45^\circ$ chamfer ($\alpha = \pi/4$), $\Delta R = \Delta Z = r_n(\frac{\sqrt{2}}{2} - 1) \approx -0.292893\,r_n$. On `G18` shoulder fillets of radius $R_f$, nose-center radius adjusts analytically to $R_f + r_n$ (convex) or $R_f - r_n$ (concave, rejecting $R_f < r_n - 10^{-6}\text{ mm}$ with `CamValidationError('INVALID_TOOL_GEOMETRY')`).
- **ISO 68-1 / NIHS 06-10 Constant-Chip-Area 60° Threading:** With practical external radial depth $h_{\text{ext}} = \frac{17}{24}\frac{\sqrt{3}}{2}P \approx 0.6134347\,P$ (overridable via `threadDepthMm` for NIHS `06-10` miniature watch screws), pass $k \in \{1,\dots,N\}$ cuts to:
  $$d_k = h_{\text{ext}}\sqrt{\frac{k}{N}}, \qquad \Delta A_k = (d_k^2 - d_{k-1}^2)\tan 30^\circ = \frac{h_{\text{ext}}^2 \tan 30^\circ}{N} = \text{const}, \qquad \Delta z_k = d_k\tan(29.5^\circ)$$
  followed by $N_{\text{spring}} \ge 2$ zero-infeed spring passes at $d = h_{\text{ext}}$.
- **Swiss Sliding-Headstock Guide-Bushing Z-Zone Sequencing:** In `swiss-guide-bushing` mode, `[zBackMm, zFrontMm]` is partitioned front-to-back into sequential axial zones satisfying $L_{\text{zone}} \le 3\,D_{\text{stock}}$ (`guideBushingMaxStickoutRatio`), machining rough -> finish -> groove -> thread within each supported zone before advancing the bar and parting off (`bladeDatumEdge: 'left'` shifts Z by `-bladeWidthMm` so finished length matches `zFrontMm - zBackMm` exactly).

---

## 9. 3-Dialect Lathe Post-Processor & Independent 2-Axis FK Back-Plot (`EQ-CAM-009`, `H-07` / `G-09`)

- **Provenance:** `normative` (`ADR 030` §4, Brief `H14-T4A`, `H-07`, `C-07`, `K-08`)
- **Source:** `packages/cam/src/turning/{turning-post,turning-backplot}.ts` (`TURNING_DIALECT_ORDER`, `TURNING_DIALECT_DESCRIPTORS`, `postProcessTurningProgram`, `verifyTurningBackPlot`)
- **Three Deterministic `K-08` Lathe Dialects (`sourceTag: 'reference-default'`):**
  1. **`haas-lathe` (`.nc`):** `%`, `O<num>`, `G18 G21/G20 G40 G80 G99`, `T0101`, `G50 S<max>` + `G96 S<Vc> M03`, diameter `X = 2R`, `I`/`K` incremental XZ arcs, `G97` + `G32`/`G76`, `G53 G00 X0.0000 Z0.0000`, `M30`.
  2. **`fanuc-lathe` (`.nc`):** `%`, `O<num>`, `G18 G21/G20 G40 G80 G99`, `T0101`, `G50 S<max>` + `G96 S<Vc> M03`, `G97` + `G32`/two-line `G76`, `G28 U0.0000 W0.0000`, `M30`.
  3. **`linuxcnc-lathe` (`.ngc`):** Explicit **`G7`** (`X = 2R`) or **`G8`** (`X = R`), `G18 G21/G20 G40 G80 G90 G95`, `G96 D<max> S<Vc> M03`, `G97` + `G33 K<pitch>`/`G76`, `G53 G00 X0.0000 Z0.0000`, `M30`.
- **Independent 2-Axis XZ Forward-Kinematic Back-Plot & 6/6 Lathe Safety Interlocks (`verifyTurningBackPlot`):** Zero code shared with `turning-post.ts`. Re-parses `G7`/`G8`, `G20`/`G21`, `G18`, `G40`, `G99`/`G95`, `G00`–`G03` (`I`/`K`), `G50`/`G96`/`G97`, `G32`/`G33`/`G76`, and home retracts, enforcing:
  1. **`hasG18PlaneAndSafeStartup`** (`G18`, `G40`, `G99`/`G95` active),
  2. **`hasExplicitUnitAndDiaRadMode`** (`G21`/`G20` matches expected units; `G7`/`G8` explicit on LinuxCNC; radius-mode `X = R` injection fails loudly),
  3. **`hasG50SpindleClampBeforeCss`** (every `G96` preceded by `G50 S<=maxRpm` or `G96 D<=maxRpm`),
  4. **`hasFixedRpmDuringThreading`** (`G97` active on every `G32`/`G33`/`G76` block),
  5. **`hasZeroChuckJawCollisions`** (every move satisfies $Z \ge Z_{\text{chuckClearance}} - 10^{-4}\text{ mm}$),
  6. **`hasCleanProgramEndAndRetract`** (safe machine-home retract + `M05` + `M30`/`M02`),
  plus tip error `<= 1e-4 mm` (horology) / `<= 1e-3 mm` (machining), `0` radial stock gouges, exact `G76` pitch/root depth, and parting `bladeWidthMm` length preservation.
- **Lathe Shop Commissioning Notice (`OR-08`):** No physical lathe is currently calibrated in `OWNER-INPUTS.md`. All lathe programs emit `reference-default` warnings and require dry-run Graphics + Single-Block air-cut chuck-clearance verification before cutting bar stock.

---

## 10. Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle Kinematics (`EQ-CAM-010`, `H-07` Ph. 2)

- **Provenance:** `exact-analytical` (`ADR 033` §3, `H-07` Phase 2 `<= 1e-4 mm` horology / `<= 1e-3 mm` machining, `<= 1e-3 deg` C-axis; all `MILLTURN_MACHINE_PRESETS` and `LIVE_TOOL_PRESETS` carry honest `sourceTag: 'reference-default'` per `OR-08`)
- **Source:** `packages/cam/src/turning/{millturn-schema,millturn-cy}.ts` (`MILLTURN_MACHINE_PRESETS`, `LIVE_TOOL_PRESETS`, `computePolarInterpolationPoint`, `computePolarMinSafeRadiusMm`, `computePolygonAcrossFlatsVertices`, `computeSwissSubSpindleTransferKinematics`, `generateCPolarPolygonOp`, `generateAxialBoltCircleOp`, `generateRadialCrossDrillOp`, `generateYAxisSlotOp`, `generateSwissSubSpindleTransferOp`, `generateMillTurnProgram`)
- **C-Axis Polar Coordinate Interpolation (`G112` / `G12.1`) & Continuous Unwinding:**
  - For a regular $N$-sided polygon ($N \in \{2, 4, 6, 8\}$) of target across-flats $AF \in (0, D_{\text{stock}})$ cut with an axial live endmill of radius $R_t = D_t / 2$:
    $$a_{\text{off}} = \frac{AF}{2} + R_t, \qquad R_v = \frac{a_{\text{off}}}{\cos(\pi / N)} \quad (N \ge 4)$$
    For $N = 2$ (parallel wrench flats), flats run along $y = \pm a_{\text{off}}$ clipped to stock chord $x = \pm\sqrt{(R_{\text{stock}} + R_t + 1.0)^2 - a_{\text{off}}^2}$.
  - Any Cartesian tool-center point $\mathbf{p}(s) = (X_c(s), Y_c(s))$ maps to cylindrical coordinates with continuous angular unwinding eliminating $\pm 180^\circ$ jumps:
    $$R_{\text{phys}}(s) = \sqrt{X_c(s)^2 + Y_c(s)^2}, \qquad X_{\text{dia}}(s) = 2\,R_{\text{phys}}(s), \qquad C_j = C_{j-1} + \operatorname{wrap}_{(-\pi,\pi]}\!\left(\operatorname{atan2}(Y_{c,j}, X_{c,j}) - \operatorname{atan2}(Y_{c,j-1}, X_{c,j-1})\right)$$
  - **Pole-Speed & Chord Guards:** Minimum safe pole radius $R_{\min} = \max(0.05\text{ mm},\; F_{\text{mm/min}} / \omega_{C,\max,\text{rad/min}})$ prevents rotary-axis velocity saturation near $R = 0$; interpolated `X-C` segments subdivide to $\delta_{\text{chord}} = R_{\text{phys}}(1 - \cos(\Delta C / 2)) \le \varepsilon_{\text{profile}}$ (`1e-4 mm` horology, `1e-3 mm` machining), holding analytical across-flats error `<= 1e-12 mm`.
- **Live-Tool Indexing & Y-Axis Travel Envelope (`G17`/`G19`):**
  - Axial bolt-circle (`generateAxialBoltCircleOp`) and radial cross-drilling (`generateRadialCrossDrillOp`) enforce main spindle stop (`M05`) -> C-axis mode -> index -> C-brake clamp -> feed-per-minute (`G98`/`G94`) peck drilling ($Q_{\text{peck}} \le 2.5\,D_t$) -> unclamp.
  - Y-axis off-center slots (`generateYAxisSlotOp`) strictly enforce `machine.hasYAxis === true` and $|Y_c| + W_{\text{slot}}/2 \le Y_{\text{half,max}}$, throwing `CamValidationError('KINEMATICS_LIMIT_EXCEEDED')` on any travel breach (zero silent clamping).
- **Swiss Sub-Spindle Synchronized Transfer (`G199` / `M213`, `G55` Back-Working):**
  $$Z_{\text{partCut}} = \begin{cases} z_{\text{back}} - w_{\text{blade}} & (\text{left datum}) \\ z_{\text{back}} & (\text{right datum}) \end{cases}, \qquad Z_{\text{grip}} = z_{\text{front}} - L_{\text{grip}}, \qquad Z_{\text{grip}} - Z_{\text{partCut}} \ge c_{\text{safe}}, \qquad Z_{\text{sub}} = L_{\text{part}} - Z_{\text{main}}$$
  Enforces $Z_{\text{partCut}} \ge Z_{\text{chuckClearance}}$, $N_{\text{sync}} \le \min(N_{\max,\text{main}}, N_{\max,\text{sub}})$, synchronized pick-off + parting while both collets grip, safe retract to `Z2_home`, and `G55` local back-face WCS flip (`back-chamfer`, `back-center-drill`, `back-screw-slot`).

---

## 11. 3-Dialect Mill-Turn Post-Processor & Independent 4-Axis+Sub FK Back-Plot (`EQ-CAM-011`, `H-07` Ph. 2 / `K-08`)

- **Provenance:** `normative` (`ADR 033` §3 & Reconciliation #5, Brief `H17-T3` Option B, `H-07`, `C-07`, `K-08`, `OR-08`)
- **Source:** `packages/cam/src/turning/{millturn-post,millturn-backplot}.ts` (`MILLTURN_DIALECT_ORDER`, `MILLTURN_DIALECT_DESCRIPTORS`, `postProcessMillTurnProgram`, `verifyMillTurnBackPlot`)
- **Three Deterministic `K-08` Mill-Turn Dialects (`sourceTag: 'reference-default'`, LF-only zero timestamps):**
  1. **`haas-lathe` (`.nc`):** `M154`/`M155` C-axis, `M14`/`M15` C-brake, `M133`/`M134`/`M135` live spindle, `G112`/`G113` polar (`X = 2*X_c`, `C = Y_c`), `G98` (`mm/min`), `G199`/`G198` spindle sync, `G55` sub WCS.
  2. **`fanuc-lathe` (`.nc`):** `M28`/`M29` C-axis, `M68`/`M69` C-brake, `M13`/`M14`/`M15` live spindle, `G12.1`/`G13.1` polar (`X = 2*X_c`, `C = Y_c`), `G98` (`mm/min`), `M213`/`M214` spindle sync, `G55` sub WCS.
  3. **`linuxcnc-lathe` (`.ngc`):** Explicit `G7`/`G8`, `G94` (`mm/min`) / `G95` (`mm/rev`), interpolated `X-C` moves (`X_dia = 2*R`, `C = deg`), `M3 $1`/`M5 $1` live spindle, `M19 R0` orient, `M64`/`M65` brake/sync/collet I/O, `G55` sub WCS.
- **Independent 4-Axis+Sub FK Back-Plot & 8/8 Mill-Turn Safety Interlocks (`verifyMillTurnBackPlot`):** Zero imports from `millturn-post.ts` or `millturn-cy.ts`. Independently parses `X/Y/Z/C/B` and controller M/G codes, reconstructing workpiece-frame FK trajectories (`maxTipErrorMm <= 1e-4 mm` horology / `<= 1e-3 mm` machining, `maxCAxisErrorDeg <= 1e-3 deg`, `maxAcrossFlatsErrorMm <= 1e-4 / 1e-3 mm`, `gougeCount === 0`) and verifying all **`8 / 8` safety interlocks**:
  1. **`hasSafeMillTurnStartup`** (`G18`, `G40`, `G21`/`G20` unit match, explicit `G7`/`G8` on LinuxCNC),
  2. **`hasMainSpindleStoppedBeforeLiveEngage`** (`M05` main stop before C-axis/live-tool engage),
  3. **`hasFeedPerMinuteForLiveTooling`** (`G98`/`G94` active on every live-tool cutting move),
  4. **`hasBalancedPolarModeCancel`** (every `G112`/`G12.1` cancelled by `G113`/`G13.1` before tool change/rapid),
  5. **`hasCAxisClampDuringDrillingAndYSlot`** (C-brake clamped during axial/radial drilling & Y-axis slots),
  6. **`hasYAxisWithinMachineEnvelope`** (`|Y| <= yTravelHalfMm + 1e-6` on every move),
  7. **`hasSynchronizedSubSpindleTransfer`** (`G199`/`M213` sync active & collet engaged before parting cutoff),
  8. **`hasZeroCollisionsAndCleanEnd`** (`Z >= chuckClearanceZMm`, live spindle stopped, safe home retract + `M30`/`M02`).
- **Mill-Turn Shop Commissioning Notice (`OR-08`):** All 3 mill-turn machine presets and live-tool presets remain `sourceTag: 'reference-default'` until owner hardware calibration; dry-run Graphics + Single-Block C-brake, Y-travel, and sub-spindle sync verification is mandatory before cutting stock.

---

## 12. Multi-Setup Workholding, Proper `SE(3)` Flip-Op Datum Transfer & Fixture Keep-Out Envelopes (`EQ-CAM-012`, Option C)

- **Provenance:** `exact-analytical` (`ADR 036` §3–§4, `C-08` / `K-08`, `Trap W2` & `Trap W3`)
- **Source:** `packages/cam/src/workholding/multi-setup-workholding.ts` (`WORKHOLDING_MACHINE_ENVELOPES`, `KURT_D688_VISE_DEFAULTS_MM`, `buildProperRotationX`, `buildProperRotationY`, `validateSe3Transform`, `applySe3Point`, `invertSe3Transform`, `computeFlipOpSe3Transform`, `buildFixtureKeepOutBoxes`, `checkToolEnvelopeAgainstKeepOuts`, `buildMultiSetupWorkholdingPlan`)
- **Right-Handed `SE(3)` `Op10 -> Op20` Flip-Op Datum Transfer (`Trap W2`, `det(R) === +1`):**
  Every multi-setup flip (`single-setup-g54`, `flip-x-180-g55`, `flip-y-180-g55`, `rotary-a90-g55-g57`) enforces strict proper rigid-body rotation and exact inverse round-trip:
  $$\mathbf{p}_{\text{Op20}} = R_{\text{flip}}\,\mathbf{p}_{\text{Op10}} + \mathbf{t}_{\text{flip}}, \qquad R_{\text{flip}}^T R_{\text{flip}} = I_3, \qquad \det(R_{\text{flip}}) = +1$$
  $$R_x(\pi) = \operatorname{diag}(1, -1, -1), \qquad R_y(\pi) = \operatorname{diag}(-1, 1, -1), \qquad \left\|R_{\text{flip}}^T(\mathbf{p}_{\text{Op20}} - \mathbf{t}_{\text{flip}}) - \mathbf{p}_{\text{Op10}}\right\|_2 \le 10^{-12}\text{ mm}$$
  Any improper mirror reflection ($\det(R) = -1$) or non-orthonormal frame (`|det(R) - 1| > 1e-12` or `||R^T R - I_3|| > 1e-12`) throws `CamValidationError('INVALID_WCS_FRAME')`. Distinct setups enforce non-conflicting `G54..G59` WCS assignment unless explicit sequential single-WCS re-pickup interlock is declared.
- **Soft-Jaw Step / Parallel Z-Stackup & Grip Safety (`<= 1e-6 mm`):**
  $$Z_{\text{partBottom}} = Z_{\text{viseBed}} + h_{\text{seat}}, \qquad h_{\text{grip}} = Z_{\text{jawTop}} - Z_{\text{partBottom}}, \qquad Z_{\text{clear}} \ge \max(Z_{\text{partTop}}, Z_{\text{fixtureMax}}) + m_{\text{retract}}$$
  Sufficient clamping grip requires $h_{\text{grip}} > 0$ and $h_{\text{grip}} \ge \min(3.0\text{ mm},\; 0.25\,H_{\text{stock}})$; jaw strike hazard flags whenever $Z_{\text{cutMin}} < Z_{\text{jawTop}} + 1.0\text{ mm}$ or $Z_{\text{cutMin}} < Z_{\text{partBottom}} + 0.5\text{ mm}$.
- **5 Shop Workholding Fixtures, Keep-Out Collision Guard & 3 Shop Envelopes (`Trap W3`):**
  Deterministic 3D `CamFixtureKeepOutBox[]` volumes are generated for `kurt-d688-vise`, `soft-jaws`, `step-clamps`, `modular-fixture-plate`, and `rotary-tombstone-4ax` with configurable safety margin (`2.0 mm` default), checked against tool, holder, and rapid clearance plane (`WORKHOLDING_COLLISION` / `Z_CLEAR_BELOW_CLAMP`) and integrated into `HolderCollisionDetector` (`C-08`). Full setup assembly spans are validated against **Bridgeport Series I (`762 × 305 × 406 mm`, `owner-calibrated`)**, **Haas Mini Mill (`406 × 356 × 381 mm`, `reference-default`)**, and **Tormach 1100MX (`457 × 279 × 413 mm`, `reference-default`)** (`ENVELOPE_EXCEEDED`).

---

## 13. CNC Touch-Probing (`G65 P9832..P9833` / `G38.2` + `G10 L20`) & Bridgeport Series I `OR-04` Edge-Finder Pickup Cycles (`EQ-CAM-013`, Option C)

- **Provenance:** `normative` (`ADR 036` §3–§4, `C-07` / `K-08`, `OR-04`, `OR-08`, `Trap W1`, `Trap W4`, `Trap W5`)
- **Source:** `packages/cam/src/workholding/probing-and-pickup.ts` (`wcsOffsetToRegisterIndex`, `computeStylusCompensatedCoordMm`, `solveThreePointCircleCenter`, `emitHaasRenishawProbeRoutine`, `emitLinuxCncG38ProbeRoutine`, `emitBridgeportEdgeFinderDroSheet`, `verifyProbeRoutineBackPlot`, `generateWorkholdingProbeRoutine`)
- **WCS Bijection & Signed Stylus / Edge-Finder Half-Tip Compensation Law (`Trap W1`):**
  `G54..G59` maps bijectively to `1..6` (Haas Renishaw `S1..S6`, PathPilot/LinuxCNC `G10 L20 P1..P6`). For an approach along unit sign $s \in \{+1, -1\}$ onto nominal datum surface $x_{\text{nom}}$ with tip radius $R_{\text{tip}} = D_{\text{tip}}/2 > 0$:
  $$x_{\text{center}} = x_{\text{nom}} - s \cdot R_{\text{tip}}, \qquad W_{\text{int}} = |p_+ - p_-| + 2 R_{\text{tip}}, \qquad W_{\text{ext}} = |p_+ - p_-| - 2 R_{\text{tip}}$$
  Haas NGC Renishaw Inspection Plus (`G65 P9811`/`P9812`/`P9814`/`P9823`) applies the controller's calibrated effective stylus radius internally and therefore receives strictly nominal coordinates/dimensions (no double-compensation!). Oversize probes ($D_{\text{tip}} \ge W_{\text{internal}}$) and non-positive stylus diameters throw `CamValidationError('INVALID_TOOL_GEOMETRY')`.
- **Analytic 3-Point Bore / Boss Circumcenter (`<= 1e-9 mm`):**
  Given three non-collinear contact centers $P_1(x_1,y_1), P_2(x_2,y_2), P_3(x_3,y_3)$ with $D = 2(x_1(y_2-y_3) + x_2(y_3-y_1) + x_3(y_1-y_2))$ ($|D| > 10^{-9}\text{ mm}^2$; collinear inputs throw `CamValidationError`):
  $$x_c = \frac{(x_1^2+y_1^2)(y_2-y_3) + (x_2^2+y_2^2)(y_3-y_1) + (x_3^2+y_3^2)(y_1-y_2)}{D}, \qquad y_c = \frac{(x_1^2+y_1^2)(x_3-x_2) + (x_2^2+y_2^2)(x_1-x_3) + (x_3^2+y_3^2)(x_2-x_1)}{D}$$
  $$D_{\text{bore}} = 2(R_c + R_{\text{tip}}), \qquad D_{\text{boss}} = 2(R_c - R_{\text{tip}})$$
- **3 Shop Dialects & Independent 7/7 Safety Back-Plot Verifier (`Trap W4`, `Trap W5`, `K-08 3×`):**
  1. **Haas NGC Renishaw WIPS (`haas-renishaw`, `.nc`):** `G90 G94 G17 G40 G49 G80 G21/G20`, `M05` spindle-off interlock (`0` `M03`/`M04`!), `G65 P9832` Probe ON, bounded-feed `G65 P9810` protected moves, `G65 P9811`/`P9812`/`P9814`/`P9823` `S1..S6`, `G65 P9833` Probe OFF, `G53 G00 Z0.`, `M30`.
  2. **PathPilot / LinuxCNC (`linuxcnc-g38`, `.ngc`):** Safe modal startup, `M5` interlock, `T/M6 G43 H`, two-stage fast/fine bounded-feed `G38.2` (NEVER silent `G38.3`!), `#5061/#5062` contact latches, exact `±R_tip` compensation, `G10 L20 P1..P6`, `G53 G00 Z0.0000`, `M30`.
  3. **Bridgeport Series I Manual Edge-Finder DRO Card (`bridgeport-edge-finder-dro`, `.md`, `OR-04`):** Exact half-ball shift (`±0.1000 in` / `±2.5400 mm` for `0.200 in`; `±5.0000 mm` / `±0.19685 in` for `Ø10.000 mm`), `800–1,200 RPM` wiggler band (`<= 1,500 RPM` hard cap), Acme backlash approach rule, `Op10 -> Op20` dual `mm`/`in` flip-datum table, and strictly `findForbiddenCncCodeTokens(code).length === 0`.

---

## 14. High-Speed Trochoidal / Adaptive Slot Milling, Radial Chip-Thinning Factor (`RCTF`) & Internal Corner Engagement Guard (`EQ-CAM-014`, Option C)

- **Provenance:** `exact-analytical` (`ADR 042` §3–§4, `C-06` / `K-08`, `OR-04`, `OR-08`, `Trap C1`, `Trap C2`, `Trap C6(a)`)
- **Source:** `packages/cam/src/highspeed/trochoidal-slot-rctf.ts` (`HighSpeedCamError`, `DEFAULT_MAX_RCTF_FACTOR`, `DEFAULT_CHIP_CLEAR_LIFT_MM`, `HIGHSPEED_MACHINE_DYNAMICS_PRESETS`, `HIGHSPEED_MATERIAL_KIENZLE_PRESETS`, `computeRadialChipThinningFactor`, `computeInternalCornerEngagement`, `evaluateTrochoidalSlotKinematics`, `generateTrochoidalSlotPlan`, `renderTrochoidalSlotSvg`, `renderTrochoidalCalculationMarkdown`, `serializeTrochoidalReportJson`)
- **Straight-Wall Radial Engagement & Exact Radial Chip-Thinning Factor (`Trap C1`):**
  For cutter diameter $D$, flute count $z$, spindle speed $N$, and radial stepover $0 < a_e \le D$:
  $$\theta_e = \arccos\!\left(1 - \frac{2 a_e}{D}\right), \qquad \text{RCTF}_{\text{exact}} = \begin{cases} \dfrac{1}{2\sqrt{(a_e/D)(1 - a_e/D)}} = \dfrac{1}{\sin\theta_e} & 0 < a_e < D/2 \\ 1.0 & D/2 \le a_e \le D \end{cases}$$
  $$\text{RCTF}_{\text{applied}} = \text{applyRctf} \;?\; \min(\text{RCTF}_{\text{exact}}, \text{RCTF}_{\max}) : 1.0, \qquad f_{z,\text{prog}} = h_{\max,\text{target}}\cdot\text{RCTF}_{\text{applied}}, \qquad v_f = \min(N z f_{z,\text{prog}}, v_{f,\max,\text{mach}})$$
  $$h_{\max,\text{actual}} = \begin{cases} f_{z,\text{actual}}\sin\theta_e & a_e < D/2 \\ f_{z,\text{actual}} & a_e \ge D/2 \end{cases}, \qquad h_m = f_{z,\text{actual}}\frac{2 a_e}{D \theta_e}$$
  Disabling RCTF on light stepovers exposes austenitic stainless steel (`h_min = 0.015 mm`) to rubbing and rapid work-hardening (`chipThinningStatus: 'rubbing-work-hardening-fail'`, `passed: false`); excessive micro-stepover multipliers are servo-clamped at `DEFAULT_MAX_RCTF_FACTOR = 3.5` (`'rctf-or-feed-clamped-warn'`).
- **Exact Law-of-Cosines Internal Concave Corner Engagement & Arc-Feed Throttling (`Trap C2`):**
  For internal fillet radius $R_c > R_t = D/2$ with path radius $R_p = R_c - R_t$:
  $$\cos\theta_{\text{corner}} = \operatorname{clamp}_{[-1, 1]}\!\left(\frac{(R_c - a_e)^2 - R_p^2 - R_t^2}{2 R_t R_p}\right), \qquad k_{\text{arc}} = \max\!\left(0, \frac{R_c - R_t}{R_c}\right), \qquad v_{f,\text{corner}} = v_f\cdot k_{\text{arc}}\cdot\min\!\left(1, \frac{\theta_e}{\theta_{\text{corner}}}\right)$$
  Enforces `corner-choke-fail` when $R_c \le 1.05 R_t$, `corner-peel-required-warn` when $\theta_{\text{corner}} > \theta_{\max}$, and recommends $D_{\max} = 1.6 R_c$.
- **Trochoidal Slot Loops, Outer-Edge Feed Compensation, 1:1 SVG & Zero-G-Code Bridgeport DRO (`Trap C6(a)`, `OR-04`):**
  $$R_{\text{loop}} = \frac{W_{\text{slot}} - D}{2}, \qquad v_{f,\text{loop}} = v_f\frac{R_{\text{loop}}}{R_{\text{loop}} + R_t}, \qquad N_{\text{loops}} = \max\!\left(1, \left\lceil\frac{\max(0, L_{\text{slot}} - W_{\text{slot}})}{a_e}\right\rceil\right), \qquad Q_{\text{inst}} = \frac{a_p a_e v_f}{1000}$$
  Emits deterministic 1:1 `mm` SVG previews, 3D `Float32Array` overlay line segments (`0` extra WebGL draw calls), Haas NGC `.nc` (`G187 P1`, `G53 G00 Z0.`, `M30`), Tormach PathPilot `.ngc` (`G64 P0.05`/`P0.002`, `G53 G0 Z0.`, `M30`), and **strictly zero-G-code Bridgeport Series I manual DRO sheets (`.md`, `findForbiddenCncCodeTokens(ncSnippet).length === 0`)** with dual `mm`/`in` tables (`1 in === 25.4 mm`) and `K-08 3×` LF-only reports.

---

## 15. Stepped-Shank Cantilever Endmill Deflection, Kienzle Forces & Altintas-Budak (1995) ZOA Chatter Stability Lobe Diagram (`EQ-CAM-015`, Option C)

- **Provenance:** `exact-analytical` (`ADR 042` §3–§4, `C-06` / `K-08`, `OR-08`, `Trap C3`–`Trap C6(b)`)
- **Source:** `packages/cam/src/highspeed/deflection-and-chatter-sld.ts` (`HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER`, `ENDMILL_SUBSTRATE_PROPERTIES`, `getFluteCoreStiffnessFactor`, `evaluateCantileverEndmillDeflection`, `evaluateAltintasBudakSld`, `evaluateDeflectionAndChatterSld`, `buildHighSpeedCamWorkbench`, `renderHighSpeedWorkbenchMarkdown`, `serializeHighSpeedWorkbenchJson`)
- **Kienzle Cutting Pressure, Spindle Power/Torque & Stepped-Shank Euler-Bernoulli Deflection (`Trap C3`, `Trap C5(a)`):**
  With Kienzle constants (`al-6061-t6`: `450 MPa / 0.25 / K_r=0.30`; `brass-c36000`: `750 / 0.23 / 0.30`; `stainless-304-316l`: `1900 / 0.24 / 0.35`), effective fluted core $d_{\text{eff}} = \kappa_{\text{core}}(z)\,D$ ($\kappa_{\text{core}} = 0.78 / 0.80 / 0.82 / 0.85$ for $z \le 2 / 3 / 4 / \ge 5$), shank length $L_s = L - L_f$, $I_s = \pi d_s^4 / 64$, $I_f = \pi d_{\text{eff}}^4 / 64$, load centroid $a = L - a_p / 2$, and $J(a, L_v, x_1, x_2) = \int_{x_1}^{x_2}(a - x)(L_v - x)\,dx$:
  $$k_c = k_{c1.1} h_m^{-m_c}, \qquad P_{\text{cut}} = \frac{k_c Q_{\text{inst}}}{60{,}000}, \qquad T_{\text{spindle}} = \frac{F_{t,\text{mean}}(D/2)}{1000}, \qquad F_{\text{lat}} = F_{t,\text{peak}}\sqrt{1 + K_r^2}$$
  $$\delta_{\text{tip}} = \frac{F_{\text{lat}}}{E}\left(\frac{J(a, L, 0, L_s)}{I_s} + \frac{J(a, L, L_s, a)}{I_f}\right), \qquad \delta_{\text{taper}} = \delta_{\text{tip}} - \delta(L - a_p), \qquad SF_{\text{bend}} = \frac{\sigma_{\text{allow}}}{\max(\sigma_{\text{shank}}, \sigma_{\text{flute}})}$$
  Switching substrate from solid carbide ($E = 600\text{ GPa}$, $\sigma_{\text{allow}} = 1{,}500\text{ MPa}$) to HSS ($E = 210\text{ GPa}$, $\sigma_{\text{allow}} = 850\text{ MPa}$) scales lateral tip deflection by exact ratio $600 / 210 = 2.857143\times$.
- **Altintas-Budak (1995) Analytical Zero-Order Approximation (`ZOA`) Chatter SLD & Tap-Test FRF Gate (`Trap C4`, `Trap C5(b)`, `Trap C6(b)`):**
  Evaluates the exact directional dynamic milling matrix $\mathbf{A}_0(\phi_{\text{st}}, \phi_{\text{ex}}, K_r)$ (climb $[\pi - \theta_e, \pi]$ & conventional $[0, \theta_e]$) and symmetric orthogonal FRF $G(i\omega_c) = \frac{(1 - r^2) - i(2\zeta r)}{k_m[(1 - r^2)^2 + (2\zeta r)^2]}$ across $300$ deterministic frequency ratios $r_j = 1.001 + 0.0015 j$, solving $\det(\mathbf{I} + \Lambda G(i\omega_c)\mathbf{A}_0) = 0$ (residual $|\det| \le 10^{-12}$):
  $$b_{\lim}(\omega_c) = -\frac{2\pi \Lambda_R}{z K_t}\left(1 + \left(\frac{\Lambda_I}{\Lambda_R}\right)^2\right)\times 10^3\;[\text{mm}], \qquad N_k(\omega_c) = \frac{60 f_c}{z\left(k + \frac{\pi - 2\arctan(\Lambda_I/\Lambda_R)}{2\pi}\right)}$$
  Reports unconditional chatter-free depth $b_{\lim,\min}$, operating-RPM critical depth $b_{\lim}(N_{\text{op}})$, lower-envelope sweet-spot RPM, forced tooth-passing harmonic resonance guard ($\pm 5\%$ of $f_n / m$, $m \in \{1..4\}$), and couples `trochoidalResult.actualChipLoadMm` inside `buildHighSpeedCamWorkbench()`. Uncalibrated machine FRFs remain explicitly tagged `sourceTag: 'reference-default'` with `HIGHSPEED_FRF_NON_CERTIFICATION_DISCLAIMER` until overridden by owner impact tap testing (`customFrf` -> `sourceTag: 'owner-calibrated'`, `frfCalibrated: true`, see [Chapter 8](./08-calibration-accuracy-audit-and-diagnostics.md)).

---

## 16. Helical Thread-Milling Kinematics, Internal/External Centerline Feed Compensation, Constant-Chip-Area Multi-Pass Allocation, Neck Deflection & 3-Wire Inspection (`EQ-CAM-016`, Option C)

- **Provenance:** `exact-analytical` (`ADR 046` §3–§4, `C-03` / `K-08`, `OR-04`, `OR-08`, `Trap C7`–`Trap C9`)
- **Source:** `packages/cam/src/holemaking/thread-milling-kinematics.ts` (`HolemakingCamError`, `THREAD_MILL_STANDARD_CATALOG`, `computeBasicThreadProfile`, `computeConstantAreaThreadMillPasses`, `computeThreeWireMeasurement`, `evaluateThreadMillKinematics`, `buildThreadMillSchematic2D`, `buildThreadMillOverlaySegments`, `emitThreadMillNcOrDroSnippet`, `renderThreadMillMarkdown`, `serializeThreadMillJson`)
- **ISO 68-1 / ASME B1.1 Basic $60^\circ$ Profile, Minor-Bore Entry Clearance & Helical Lead Angle (`Trap C7`):**
  With $\theta_t = \alpha_t / 2$ ($\alpha_t = 60^\circ$ default; `UNF-3/8-24` stores exact IEEE-754 `pitchMm = 25.4 / 24`):
  $$H = \frac{P}{2\tan\theta_t}, \qquad d_2 = D_m - \frac{3}{4}H, \qquad d_1 = D_m - \frac{5}{4}H, \qquad d_3 = D_m - \frac{17}{12}H$$
  $$D_{\text{path}} = \begin{cases} D_m - D_c & (\text{internal}) \\ d_3 + D_c & (\text{external}) \end{cases}, \qquad c_{\text{entry}} = D_{\text{bore}} - D_c \quad (\text{internal}), \qquad \beta_{\text{helix}} = \arctan\!\left(\frac{n_{\text{starts}} P}{\pi D_{\text{path}}}\right)\frac{180^\circ}{\pi}$$
  Enforces strict internal stickout reach guard (`overallStickoutMm >= threadLengthMm`), plunge collision refusal when $c_{\text{entry}} \le 0.20\text{ mm}$ (`Trap C7a`, `'cutter-entry-collision-fail'`), and helical ramp guards ($\beta_{\text{helix}} > 12^\circ$ `'steep-helix-ramp-warn'` [`Trap C7b`] / $> 20^\circ$ `'steep-helix-ramp-fail'` [`Trap C7c`]).
- **Internal / External Centerline Feed Compensation (`Trap C8`):**
  $$k_{\text{feed}} = \frac{D_{\text{path}}}{D_{\text{tip}}} \quad (D_{\text{tip}} = D_m\text{ internal},\; d_3\text{ external}), \qquad F_{c,\text{prog}} = \min\!\left((\text{applyComp} \;?\; F_p k_{\text{feed}} : F_p),\; v_{f,\max,\text{mach}}\right), \qquad f_{z,\text{edge,actual}} = \frac{F_{c,\text{prog}}}{k_{\text{feed}} N z}$$
  Catches uncompensated internal `3.33×` chip-load overload (`Trap C8a`, `'edge-chip-overload-fail'`) and uncompensated external 316L work-hardening rubbing (`Trap C8b`, `'edge-rubbing-warn'`).
- **Constant-Chip-Area Multi-Pass Allocation, Neck Deflection, 3-Wire Metrology & Climb Helical NC / Zero-G-Code Bridgeport DRO (`Trap C9`, `OR-04`):**
  $$d_k = h_{\text{rad}}\sqrt{\frac{k}{N_p}}, \qquad \Delta A_k = \frac{h_{\text{rad}}^2\tan\theta_t}{N_p} = \text{const}, \qquad \delta_{\text{tip}} = \frac{F_{\text{lat}} L^3}{3 E I_{\text{neck}}}, \qquad \Delta d_{2,\text{defl}} = 2\,\delta_{\text{tip}}\cdot 0.25^{N_{\text{spring}}}$$
  $$W_{\text{best}} = \frac{P}{2\cos\theta_t}, \qquad W \in [0.505 P,\; 1.010 P], \qquad M_{\text{ow}} = d_2 + W\!\left(1 + \frac{1}{\sin\theta_t}\right) - H$$
  Catches single-pass 316L neck deflection (`Trap C9a`, `'thread-deflection-fail'`) rescued by 3-pass + 1-spring allocation (`Trap C9b`, `9.02×` reduction) and out-of-range wires (`Trap C9c`). Emits 1:1 `mm` `machining` SVG/`AC1015` DXF (`BaseC1` exact `18.500000 × 10.324760 mm`, `R_leftOuter` external non-overlap on `BaseC1-ext`), climb-milling Haas `.nc` / PathPilot `.ngc` (`G03 Z+P` internal RH / external LH, `G02 Z-P` internal LH / external RH, `I = -R_path, J = 0.000`), and strictly zero-G-code Bridgeport Series I manual DRO sheets (`findForbiddenCncCodeTokens === 0`).

---

## 17. Deep-Hole Twist-Drill Mechanics, Parabolic $L/D$ Peck Scheduling & Rigid-Tapping `%Thread` / Blind-Hole Overtravel Mechanics (`EQ-CAM-017`, Option C)

- **Provenance:** `exact-analytical` (`ADR 046` §3–§4, `C-03` / `K-08`, `OR-04`, `OR-08`, `Trap C10`–`Trap C12`)
- **Source:** `packages/cam/src/holemaking/deep-hole-and-rigid-tap.ts` (`HOLEMAKING_TOOL_MATERIAL_CATALOG`, `HOLEMAKING_MATERIAL_FACTORS_CATALOG`, `MACHINE_SPINDLE_DECEL_REV_PER_S2`, `computeTapDrillDiameterMm`, `buildParabolicPeckSchedule`, `evaluateDeepHolePeckDrilling`, `evaluateRigidTapping`, `buildHolemakingSchematic2D`, `buildHolemakingWorkbench`, `renderDeepHoleAndTapMarkdown`, `serializeDeepHoleAndTapJson`, `renderHolemakingWorkbenchMarkdown`, `serializeHolemakingWorkbenchJson`)
- **Twist-Drill Kienzle Torque/Thrust, Euler Buckling, Torsional Shear & Parabolic $L/D$ Peck Schedule (`Trap C10`):**
  $$h_{\text{point}} = \frac{D}{2\tan(\theta_{\text{tip}}/2)}, \qquad h_D = \frac{f_r}{2}\sin\!\left(\frac{\theta_{\text{tip}}/2}{1}\right), \qquad k_c = k_{c1.1} h_D^{-m_c}, \qquad M_d = \frac{k_c f_r D^2}{8000}, \qquad F_{\text{thrust}} = k_{\text{chisel}}\cdot 0.5\,k_c\,f_r\,D\sin\!\left(\frac{\theta_{\text{tip}}}{2}\right)$$
  $$F_{\text{crit}} = \frac{\pi^2 E I_{\text{drill}}}{(K_e L_{\text{drill}})^2} \quad (K_e = 0.70\text{ piloted},\; 2.0\text{ unpiloted}), \qquad \text{SF}_{\text{buckle}} = \frac{F_{\text{crit}}}{F_{\text{thrust}}}, \qquad \text{SF}_{\text{torsion}} = \frac{\tau_{\text{allow}}}{\tau_{\text{drill}}}$$
  Schedules `standard-g81` ($\le 3D$), `chip-break-g73` ($(3, 5]D$, `Q_1=1.5D, 0.80, 0.50D`), `deep-peck-g83` ($(5, 10]D$), `gundrill-pilot-required-warn` ($(10, 12]D$ or $> 12D$ w/ TSC), and `extreme-ld-risk-fail` ($> 12D$ w/o TSC, `Trap C10c`), all `> 5D` tiers using exact `(1.0D, 0.75, 0.35D)` parabolic decay. Catches unpiloted slender HSS buckling (`Trap C10a`, `SF_b = 0.0912 < 1.5`) and Tormach spindle torque overload (`Trap C10b`, `9.735 > 8.0 N·m`).
- **Rigid-Tapping `%Thread` Cutting vs. Forming Tap-Drill Sizing, Tap Shear & Blind-Hole Spindle-Deceleration Overtravel (`Trap C11`–`Trap C12`):**
  $$D_{\text{drill,rec}} = D_m - \frac{T_{\%}}{100}\,H_{\text{double}} \quad \left(H_{\text{double}} = \frac{3\sqrt{3}}{4}P\text{ cutting},\; 0.68\,P\text{ forming}\right), \qquad M_{\text{tap}} = k_{\text{tap}}\,k_{c1.1}\,\frac{D_m P^2}{4000}\left(\frac{\max(1, T_{\%,\text{actual}})}{75}\right)^{1.65}$$
  $$\Delta z_{\text{overtravel}} = \frac{N^2}{7200\,\alpha_{\text{decel}}}\,P, \qquad c_{\text{bottom}} = L_{\text{hole}} - (L_{\text{thread}} + L_{\text{chamfer}} + \Delta z_{\text{overtravel}}), \qquad L_{\text{blind,min}} = L_{\text{thread}} + L_{\text{chamfer}} + \Delta z_{\text{overtravel}} + c_{\text{chip}}$$
  Catches cutting-drill seizure with a forming tap (`Trap C11a`, `147.06% > 80%`), Tormach tapping torque overload (`Trap C11b`, `14.24 > 8.0 N·m`), Haas HSS-M2 `M6×1.0` core torsion failure (`Trap C11c`, `SF_s = 1.213 < 1.5`), and Tormach `1200 RPM` blind-hole overtravel crash (`Trap C12a`, `dzOver = 7.143 mm`, `cBot = -5.143 mm`) rescued at `350 RPM` (`Trap C12b`) or calibrated via owner spindle-brake test (`BaseC3-cal`, `spindleDecelRevPerS2 = 60` -> `sourceTag: 'owner-calibrated'`). Emits 1:1 `mm` section schematic (`BaseC3` exact `25.000000 × 27.000000 mm`, shallow-blind shoulder clamp), `AC1015` DXF (`auditDxf` `0` errors), Haas/PathPilot NC, and strictly zero-G-code Bridgeport DRO cards (`Trap C12c`, `findForbiddenCncCodeTokens === 0`, `K-08 3×` byte-identical).
