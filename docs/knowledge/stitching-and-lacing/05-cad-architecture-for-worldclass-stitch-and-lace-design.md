# Volume 5 — SJ Cad Parametric Architecture for World-Class Stitch & Lace Design

> **Part of:** [SJ Cad Stitching & Lacing Knowledge Base](./README.md) · **Target Packages:** `@sjcad/leather` (`packages/leather/src/`), `@sjcad/interchange` (`packages/interchange/src/`), `@sjcad/app` (`packages/app/src/`)
> **Mission:** Transform every bench, industrial machine, thread-physics, and natural/synthetic/stainless-steel lacing technique in Volumes 1–4 into **concrete, headless, deterministic CAD/CAM data models, 2D/3D geometric algorithms, DFM engineering validators, real-time 3D PBR visualization, and shop-ready machine exports**—making SJ Cad the undisputed #1 parametric Leather CAD/CAM platform on earth.

---

## Table of Contents

1. [Gap Analysis: Current `@sjcad/leather` vs. World-Class Target](#1-gap-analysis-current-sjcadleather-vs-world-class-target)
2. [Unified Parametric Data Schema (`StitchAndLaceEngine`)](#2-unified-parametric-data-schema-stitchandlaceengine)
3. [2D Path, Multi-Row, Structural Tack & Decorative Pattern Generators](#3-2d-path-multi-row-structural-tack--decorative-pattern-generators)
4. [3D Surface Association & Mating-Seam Integer Parity Solver](#4-3d-surface-association--mating-seam-integer-parity-solver)
5. [3D Procedural Thread & Braided Lace Sweeping Mathematics](#5-3d-procedural-thread--braided-lace-sweeping-mathematics)
6. [Seven Automated DFM Engineering Validators (Master-Craft Guardrails)](#6-seven-automated-dfm-engineering-validators-master-craft-guardrails)
7. [BOM, Thread/Lace Material Estimator & Hide-Disc Offcut Nesting](#7-bom-threadlace-material-estimator--hide-disc-offcut-nesting)
8. [Multi-Machine CAM Export Pipeline (Laser, Clicker Die, Cobra Class 4, Juki AMS, PDF)](#8-multi-machine-cam-export-pipeline-laser-clicker-die-cobra-class-4-juki-ams-pdf)
9. [Three.js Real-Time Viewport Architecture & `P-18` Bundle Strategy](#9-threejs-real-time-viewport-architecture--p-18-bundle-strategy)

---

## 1. Gap Analysis: Current `@sjcad/leather` vs. World-Class Target

SJ Cad already ships a rock-solid pure-TS foundation in `packages/leather/src/stitch-line.ts` (Cobra Class 4 `3–22 SPI`, ADR 006 hand pitches `2.7–5.0 mm`, `4` punch geometries, analytic line/arc parameterization, corner anchoring, and inward edge-margin offsetting). To leapfrog **Rhino + Grasshopper**, **CLO3D**, **Romans CAD**, **Lectra**, and **Fusion 360** combined, SJ Cad should expand along **six architectural pillars**:

| Capability Pillar | Current SJ Cad (`v1.0.0-rc.1`) | World-Class Leather CAD Target (This Blueprint) |
| :--- | :--- | :--- |
| **1. Material Catalog** | Thread names as strings (`'#207'`, `'#277'`) | Typed `ThreadSpec` & `LaceSpec` catalogs covering all natural, synthetic, technical (`PTFE`/`Kevlar`/`UHMWPE`), and **stainless steel / metallic wire** materials with Tex, twist, tensile strength, $R_{\min}$, and corrosion metadata |
| **2. Stitch & Pattern Types** | Single-row straight/arc stitch line | Full library: Saddle (`cast`/`uncast`), Machine `ISO 4915` (`301`/`304`/`401`), Box-X, Bar-Tack, Envelope/Triangle, Double-Row Staggered, Diamond Quilting (with foam take-up!), Western Scrolls, **all 11 Lacing Patterns**, Mystery Braid & Turk's Head |
| **3. Hole & Slit Geometry** | `french-slit`, `french-slant`, `diamond`, `round` | Adds `reverse-french`, `oval`, `thonging-slit-0/45/90`, `grommet-eyelet`, and exact `LR`/`LL`/`S`/`D`/`PCL`/`DI` machine needle footprints + **Curvature-Compensated Lacing Spacing** & **Outer Corner Fans (`×2`/`×3`)** |
| **4. 3D Mating & Unroll Sync** | Independent 2D stitch lines per piece | **Associative 3D-to-2D Surface Stitch Curves** (`squish-back.ts`) + **Mating-Seam Integer Parity Lock** guaranteeing `panelA.holeCount === panelB.holeCount` across gussets, watch straps, and 90° box-stitch corners |
| **5. 3D Visual Fidelity** | 2D preview / simple lines | Real-time **GPU-instanced 3D swept threads & interwoven edge braids** (showing true `45°` saddle slant, Double Loop chevrons, Mexican Round Braid herringbone, and anisotropic metallic stainless steel sheen!) |
| **6. DFM & Multi-Machine CAM** | Basic pitch-deviation warning (`> 8%`) | **7 hard DFM validators** (perforation tear-out, thread-needle clearance, edge blowout, steel-core collision, **stainless steel $R_{\min}$ & tannin corrosion**, seam parity, 2-yard splice) + kerf-compensated laser slits, zero-kerf die punches, Juki AMS/DST + CNC clamp palettes, and `1:1` bench guides |

---

## 2. Unified Parametric Data Schema (`StitchAndLaceEngine`)

All types below are **100% pure headless TypeScript** (zero DOM/Three.js imports, strictly satisfying `packages/kernel/tests/boundaries.test.ts` and ADR `012`).

```ts
// Proposed modular expansion: packages/leather/src/stitching/types.ts

export type ThreadFiberClass =
  | 'linen' | 'cotton' | 'silk' | 'hemp' | 'sinew-natural' | 'sinew-artificial'
  | 'polyester-bonded' | 'polyester-braided-flat' | 'polyester-twisted-waxed'
  | 'nylon-66-bonded' | 'ptfe-eptfe' | 'para-aramid-kevlar' | 'meta-aramid-nomex'
  | 'uhmwpe-dyneema' | 'stainless-conductive' | 'metallic-lurex';

export type ThreadConstruction =
  | 'twisted-3ply' | 'cabled-3x3' | 'braided-flat' | 'braided-round' | 'monocord' | 'tape';

export type TwistDirection = 'Z' | 'S' | 'braided-zero-twist';

export interface ThreadSpec {
  readonly id: string;                        // e.g. 'ritza-25-0.8', 'ae-nylon-277', 'fac-532', 'vinymo-mbt-5'
  readonly label: string;
  readonly fiber: ThreadFiberClass;
  readonly construction: ThreadConstruction;
  readonly twist: TwistDirection;             // Z mandatory for standard single-needle machines!
  readonly tex: number;                       // Canonical ISO 1144 mass/1000m
  readonly diameterRelaxedMm: number;         // Visual cross-section width (mm)
  readonly aspectRatioWH: number;             // 1.0 = round; 1.8 = Ritza flat braid
  readonly breakStrengthN: number;            // Straight dry tensile strength (Newtons)
  readonly loopEfficiency: number;            // 0.75 nylon/poly; 0.45 Kevlar
  readonly elongationBreakPct: number;
  readonly meltOrCharTempC: number;
  readonly heatSealable: boolean;             // false for linen, Kevlar, PTFE (toxic!)
  readonly uvRating: 'poor' | 'moderate' | 'good' | 'excellent' | 'lifetime';
  readonly recommendedHandPitchMm: readonly [min: number, max: number];
  readonly recommendedMachineNeedleNm: readonly [min: number, max: number];
  readonly colorHex: string;
  readonly pbrRoughness: number;              // 0.35 waxed poly/silk; 0.65 matte linen
  readonly pbrMetalness: number;              // 0.0 non-metallic; 0.85 metallic/conductive
}

export type LaceMaterialClass =
  | 'kangaroo-veg' | 'kangaroo-chrome' | 'calf-glazed' | 'goatskin'
  | 'latigo-cow' | 'veg-tan-bridle' | 'rawhide' | 'suede-deer'
  | 'pu-microfiber' | 'paracord-gutted' | 'poly-dacron-flat' | 'biothane-tpu' | 'kevlar-braid'
  | 'ss316l-braided-mesh' | 'ss304-braided-mesh' | 'ss316l-cable-7x19' | 'ss316l-cable-7x7'
  | 'ss316l-cable-nylon-jacket' | 'ss316l-wire-solid' | 'silver-925-wire'
  | 'brass-copper-wire' | 'titanium-wire' | 'ss316l-micro-chain';

export interface LaceSpec {
  readonly id: string;                        // e.g. 'kangaroo-3-32', 'weaver-ss316l-3-16-cantle'
  readonly label: string;
  readonly material: LaceMaterialClass;
  readonly crossSection: 'flat-rect' | 'beveled-trapezoid' | 'domed-flat' | 'round-cord' | 'braided-mesh' | 'wire-rope' | 'chain';
  readonly widthMm: number;                   // Canonical width (e.g. 2.38, 3.18, 4.76 mm)
  readonly thicknessMm: number;               // Compressed thickness (mm)
  readonly breakStrengthN: number;
  readonly workingStretchPct: number;         // Negative (-0.06) for wet-applied rawhide shrink-lock!
  readonly minBendRadiusMm: number;           // CRITICAL for stainless steel & wire!
  readonly requiresEyeletOrRoundHole: boolean;
  readonly vegTanCorrosionRisk: 'none' | 'low-sweat' | 'verdigris' | 'forbidden';
  readonly maxRecommendedStrandMm: number;    // 1800 mm (2-yard rule) for leather; unlimited for short SS spans
  readonly colorHex: string;
  readonly pbrRoughness: number;              // 0.18 brushed 316L SS; 0.45 glazed kangaroo
  readonly pbrMetalness: number;              // 0.95 stainless/silver; 0.0 leather/polymer
}

export type ExpandedPunchGeometry =
  | 'french-slit' | 'french-slant' | 'reverse-french-slant' | 'diamond'
  | 'round' | 'oval'
  | 'thonging-slit-0' | 'thonging-slit-45' | 'thonging-slit-90'
  | 'grommet-eyelet-000' | 'grommet-eyelet-00' | 'grommet-eyelet-0'
  | 'needle-lr' | 'needle-ll' | 'needle-s' | 'needle-d' | 'needle-pcl' | 'needle-di';

export type StitchOrLacePatternKind =
  // Hand & Machine Stitching
  | 'hand-saddle-cast' | 'hand-saddle-uncast' | 'hand-running' | 'hand-backstitch'
  | 'hand-box-90-miter' | 'hand-baseball-butt' | 'hand-cross-butt' | 'hand-blind-butt'
  | 'machine-iso-301-lockstitch' | 'machine-iso-304-zigzag' | 'machine-iso-401-chain'
  // Structural Reinforcements
  | 'reinforce-box-x' | 'reinforce-envelope' | 'reinforce-bar-tack' | 'reinforce-w-tack'
  // Decorative & Quilting
  | 'decor-diamond-quilt' | 'decor-channel-tuck' | 'decor-western-scallop' | 'decor-double-row-staggered'
  // Edge & Surface Lacing
  | 'lace-running' | 'lace-whip' | 'lace-cross-whip'
  | 'lace-single-loop' | 'lace-double-loop' | 'lace-triple-loop'
  | 'lace-mexican-round-1color' | 'lace-mexican-round-2color'
  | 'lace-spanish-edge' | 'lace-buckstitch-straight' | 'lace-buckstitch-slant'
  | 'lace-buckstitch-double' | 'lace-buckstitch-diamond' | 'lace-butt-corset'
  // Structural Braids
  | 'braid-mystery-slits' | 'braid-turks-head';
```

---

## 3. 2D Path, Multi-Row, Structural Tack & Decorative Pattern Generators

### 3.1 Architecture Flow

```mermaid
flowchart TD
    IN["Input Geometry\n(2D Boundary Polyline/Arcs OR 3D B-Rep Edge Curve)"] --> OFF["Offset & Margin Solver\n(Multi-Row Tracks, Curvature-Adaptive Offset,\nQuilting Take-Up Pre-Scale)"]
    OFF --> PAT["Pattern Topology Generator\n(Seam Track / Box-X / Quilt Grid /\nLacing Curvature-Compensated Holes / Mystery Slits)"]
    PAT --> PAR["Mating Seam Parity & Corner Solver\n(Exact Integer Hole Match N_A == N_B;\nCorner Fan x2/x3 Annotations)"]
    PAR --> DFM["7-Gate Engineering DFM Validator\n(Tear-Out, Needle-Thread, Core Collision,\nStainless R_min & Tannin Corrosion)"]
    DFM --> OUT1["2D Manufacturing Export\n(Kerf-Comp Laser SVG/DXF, 0-Kerf Die DXF,\nJuki AMS/DST + Clamp Jig, 1:1 Bench PDF)"]
    DFM --> OUT2["3D Swept Geometry & BOM\n(Instanced Thread/Braid Meshes,\nExact m/yd Material & Splice Report)"]
```

### 3.2 Parametric Generators to Implement in `packages/leather/src/stitching/`

1. **`generateStructuralTack(kind, footprintMm, pitch, marginMm)`:**
   - Emits a single continuous Eulerian or near-Eulerian machine/hand path (minimizing thread trims!) for `Box-X`, `Envelope`, `Triangle`, `Bar-Tack`, and `W-Tack`.
   - Computes exact **predicted seam breaking strength $F_{\text{seam}}$** (comparing leather net-section tear vs. cumulative thread shear) directly in the PropertyManager!
2. **`generateQuiltingGrid(boundaryPoly, cellWidthMm, cellHeightMm, angleDeg, foamThicknessMm)`:**
   - Computes exact quilting shrinkage factor $k_{\text{quilt}}$ (Vol. 2 §3), expands the raw cutting boundary by $(1 + k_{\text{quilt}})$ as an explicit `construction` oversize-cut contour, clips the rotated diamond grid cleanly to the finished contour with registration fiducials at diamond vertices, and exports both **pre-quilt oversize cut** and **post-quilt final clicker/laser trim** layers!
3. **`generateLacingPath(boundarySegments, laceSpec, patternKind, stackThicknessMm)`:**
   - Integrates the **exact curvature-compensated hole spacing law** $p_{\text{hole}}(s) = p_{\text{nom}} (1 - \kappa(s) \cdot m)$ from Vol. 4 §5.1!
   - Automatically detects sharp exterior corners ($\Delta\theta \ge 60^\circ$) and tags each corner hole with `cornerPassCount: 2 | 3` (or generates a 3-hole radial corner fan around filleted corners).
   - For **`lace-ss316l-*` metallic laces**, automatically switches hole geometry from `thonging-slit-0` to `round` or `grommet-eyelet-000`/`00`, widens edge margin to $m \ge \max(4.5\text{ mm}, 1.25\,w_L + 0.5\,t)$, and attaches eyelet flange clearance circles on the `construction` layer!
4. **`generateMysteryBraidBlank(finishedLengthMm, widthMm, strandCount, solidEndMm, temper)`:**
   - Outputs the exact compensated strap outline (`× 1.28` veg-tan / `× 1.18` chrome-tan), `strandCount - 1` parallel internal cut slits, and automatic `Ø 1.5 mm` anti-tear relief punch circles at both ends of every slit!

---

## 4. 3D Surface Association & Mating-Seam Integer Parity Solver

One of the single greatest frustrations in traditional leather CAD (and hand pattern making) is **gusset hole drift**: when a designer drafts a curved front bag panel and a straight gusset strip independently, even a `0.4 mm` arc-length mismatch causes the gusset to have `89` stitch holes while the body has `90` holes—forcing ugly bunched stitches mid-curve!

### 4.1 Mating-Seam Parity Algorithm (`MatingSeamConstraint`)
When two pattern edges $E_A$ and $E_B$ are declared **Mating Seam Partners** (either directly from a 3D B-Rep shared edge prior to `UnrollSrf`/`Squish`, or explicitly paired in 2D):
1. Compute exact arc lengths $L_A$ (on Panel A's offset stitch line) and $L_B$ (on Panel B's offset stitch line).
2. Verify strain/length compatibility: if $|L_A - L_B| / \max(L_A, L_B) > 0.015$ (`1.5%`), raise an **Ease / Gathering Warning** (explicitly allowing intentional ease on turned bags or flagging accidental geometry error on rigid *sellier* bags!).
3. Solve for a **single shared integer interval count**:
   $$N_{\text{shared}} = \max\!\left(1,\; \operatorname{round}\!\left(\frac{L_A + L_B}{2 \cdot p_{\text{target}}}\right)\right)$$
4. Distribute exactly **$N_{\text{shared}} + 1$ holes** along both $E_A$ and $E_B$ at normalized arc-length fractions $u_k = k / N_{\text{shared}}$ ($k = 0 \dots N_{\text{shared}}$), anchoring identical alignment notches (`V`-ticks) at every quarter-span (`u = 0.25, 0.50, 0.75`)!
5. **Reverse-Slant Mirroring:** When Panel B will be punched face-up separately and glued flesh-to-flesh against Panel A, automatically mirror Panel B's hole slant angle ($\theta_B = -\theta_A$, signaling a **Reverse French Iron**) so the two slits align collinearly when assembled!

### 4.2 3D-to-2D Unroll Synchronization (`squish-back.ts` Integration)
Because `@sjcad/leather/unroll` already maintains a bijective triangle-mesh UV correspondence between 3D NURBS/B-Rep leather panels and flattened 2D cut patterns (`squish-back.ts`), every 2D stitch/lace hole $\mathbf{q}_i = (u_i, v_i)$ maps directly onto the 3D surface point $\mathbf{P}_i = \mathbf{S}(u_i, v_i)$ with exact local surface tangent $\mathbf{T}_i$, surface normal $\mathbf{N}_i$, and binormal $\mathbf{B}_i = \mathbf{N}_i \times \mathbf{T}_i$ (Darboux frame)!

---

## 5. 3D Procedural Thread & Braided Lace Sweeping Mathematics

To make SJ Cad's 3D viewport rival luxury fashion & industrial rendering engines (and let makers visually verify stitch slant, contrast color, and stainless-steel lace aesthetics *before* buying a single hide!), SJ Cad synthesizes exact 3D thread and braid geometry in each hole's local Darboux frame $(\mathbf{T}_i, \mathbf{B}_i, \mathbf{N}_i)$:

### 5.1 Hand Saddle Stitch (*Point Sellier*) 3D Curve Equation
Between consecutive holes $\mathbf{P}_i$ and $\mathbf{P}_{i+1}$ on a face with local surface normal $\mathbf{N}$ and hole slant angle $\theta$ (`~42°` French):
- Start point sits in the **low-rear corner** of hole $i$:
  $$\mathbf{A}_i = \mathbf{P}_i - \frac{s_{\text{slit}}}{2}\left(\cos\theta\,\mathbf{T}_i + \sin\theta\,\mathbf{B}_i\right)$$
- End point sits in the **high-front corner** of hole $i+1$:
  $$\mathbf{C}_i = \mathbf{P}_{i+1} + \frac{s_{\text{slit}}}{2}\left(\cos\theta\,\mathbf{T}_{i+1} + \sin\theta\,\mathbf{B}_{i+1}\right)$$
- Midpoint arches cleanly above the leather grain by crown height $h_{\text{crown}} = 0.65\,d_{\text{thread}} - d_{\text{groove}}$:
  $$\mathbf{M}_i = \frac{\mathbf{A}_i + \mathbf{C}_i}{2} + h_{\text{crown}}\,\mathbf{N}_i$$
- Sweep a lenticular/elliptical cross-section (`w = d_relaxed`, `h = d_relaxed / aspectRatioWH`) along quadratic Bézier $(\mathbf{A}_i, \mathbf{M}_i, \mathbf{C}_i)$!
  - **Cast Saddle Stitch:** Apply identical $+\theta$ diagonal offset on the **back face** (`-N` normal).
  - **Uncast Saddle Stitch:** Set $\theta_{\text{back}} \approx 5^\circ$ (nearly straight) on the back face.
  - **Machine `LR` Lockstitch:** Apply $+35^\circ$ slight slant on top face and $0^\circ$ flat recessed line on bottom face; for `S` needle set $\theta_{\text{top}} = \theta_{\text{bot}} = 0^\circ$; for `PCL` elevate $h_{\text{crown}} = 0.95\,d_{\text{thread}}$ ("string of pearls")!

### 5.2 Edge Lacing 3D Interwoven Ribbon Equations (Whip, Double Loop, Mexican Round Braid)
Parameterize the physical raw edge curve $\mathbf{E}(s)$ (offset outward by $+m$ from the hole centerline $\mathbf{P}(s)$) with outward edge normal $\mathbf{U}(s)$ and face normal $\mathbf{N}(s)$ across total stack thickness $t$:

- **Single Edge-Wrap Ribbon ($\gamma_i(u), u \in [0, 1]$):**
  A C² cubic Hermite / Catmull-Rom ribbon spline starting inside hole $\mathbf{P}_i$ on front face ($+\frac{t}{2}\mathbf{N}$), rising over the grain edge at $\mathbf{E}_i + (\frac{t}{2} + h_{\text{over}})\mathbf{N}$, sweeping around the outer edge crest at $\mathbf{E}_{i+\delta} + (\frac{t_L}{2} + h_{\text{crest}})\mathbf{U}$, and diving cleanly into the back face hole $\mathbf{P}_{i+k} - \frac{t}{2}\mathbf{N}$!
- **Over/Under Braid Clearance Offset (`z-layering`):**
  To render crisp, non-self-intersecting **Double Loop** and **Mexican Round Braid** chevrons, modulate the radial height $h(u)$ by `+0.55 · t_L` at every topological **`OVER`** crossing and `-0.45 · t_L` at every **`UNDER`** crossing!
- **Ribbon Twist Alignment (Bishop / Parallel-Transport Frame):** Sweep the lace cross-section (`w_L × t_L` flat-beveled trapezoid for kangaroo/calf, cylindrical cable for `7×19` stainless steel, or woven-mesh normal-mapped flat ribbon for Weaver `3/16"` stainless cantle lace!) with ribbon normal aligned cleanly to the leather surface normal $\mathbf{N}$ on faces and outward edge normal $\mathbf{U}$ on the crest—preventing ugly twisting artifacts!
- **Stainless Steel Curvature Visualization:** Compute local Frenet curvature $\kappa(u) = \frac{\|\mathbf{r}'(u) \times \mathbf{r}''(u)\|}{\|\mathbf{r}'(u)\|^3}$ at every swept spline sample. Wherever $1 / \kappa(u) < R_{\min}$, highlight the segment bright **amber/red** in the 3D viewport so the designer sees exact wire-kink risk zones instantly!

---

## 6. Seven Automated DFM Engineering Validators (Master-Craft Guardrails)

Every stitch or lace feature runs through a deterministic headless **Design-for-Manufacturability (DFM) Diagnostic Engine** (`validateStitchAndLaceFeature()`) returning structured `{ severity: 'error' | 'warning' | 'info', code, message, locationMm, suggestedFix }`:

| Gate ID | Engineering Check | Exact Mathematical Threshold | Real-World Failure Prevented |
| :---: | :--- | :--- | :--- |
| **`DFM-ST-01`** | **Perforation Tear-Out Guard** | `holeLength / pitch > 0.45` (warning `> 0.40`); transverse structural rows `SPI > 6` on heavy straps | "Postage-stamp" leather tearing along stitch line under tension |
| **`DFM-ST-02`** | **Thread-to-Pitch & Needle-Eye Match** | Hand: `d / pitch ∉ [0.10, 0.26]`; Machine: `needleNm / 100 < 2.6 × d` OR **`twist === 'S'` on single-needle machine** | Frayed/shredded thread, skipped stitches, empty gaping holes, rotary-hook unraveling |
| **`DFM-ST-03`** | **Edge-Margin Blowout Guard** | Stitch: `margin < max(2.0 mm, 0.7 × t)`; Lace: `margin < max(1.0 × w_L, 3.0 mm)`; Metal lace: `margin < max(4.5 mm, 1.25 × w_L + 0.5 × t)` | Stitches or lace ripping straight out of the cut leather edge |
| **`DFM-ST-04`** | **Internal Core & Hardware Collision** | Minimum 2D Euclidean distance from every stitch/lace hole contour to `steelCorePolygon` (`< 3.0 mm`), `buckleSlot`, `sizingHoles`, or `hardwareHoles` (`< 2.0 mm`) | Breaking System `794` needles on spring-steel belt cores (`OR-06`) or punching into Chicago screws |
| **`DFM-ST-05`** | **Stainless Steel / Metallic Lace Physics** | `localBendRadius < laceSpec.minBendRadiusMm` (or `stackThickness < 2 × R_min`); **slit/diamond hole selected with bare metal lace**; `vegTanCorrosionRisk ∈ {'verdigris','forbidden'}` on veg-tan hide | Permanently kinked stainless wire, wire sawing through leather holes, black iron-tannate rust stains |
| **`DFM-ST-06`** | **Mating-Seam Parity & Thermal Traps** | Mating edges `N_A !== N_B`; `UHMWPE` (`melt <= 145 °C`) assigned to high-speed machine; `PTFE` assigned `heatSealable` melt termination; `cotton` assigned to chrome-tan structural seam | Gusset hole drift, melted Dyneema mid-seam, toxic PTFE pyrolysis fumes, acid-rotted seams |
| **`DFM-ST-07`** | **Hand Splice & Curvature Fan Advisory** | Hand thread strand `> 1,800 mm` (`2-yard rule`); leather lace strand `> 1,800 mm`; convex lacing corner `p_hole < 1.25 × holeWidth` | Wax-stripped broken threads/laces mid-seam; overlapping corner slits |

---

## 7. BOM, Thread/Lace Material Estimator & Hide-Disc Offcut Nesting

From the evaluated feature tree, SJ Cad generates an exact **Stitching & Lacing Bill of Materials (`StitchLaceBomReport`)**:
1. **Thread Breakdown (Grouped by `ThreadSpec` + Color):**
   - Hand seams: Exact strand lengths (`mm` & `yd`), recommended **splice count & splice coordinates** obeying the `1.8 m` arm-span rule, total spool consumption (`%` of standard spool).
   - Machine seams (Cobra Class 4 / Class 26): Separate **Top Spool Length** and **Bobbin Thread Length** (accounting for stepped bobbin sizes like `#277` top / `#207` bobbin!), estimated **bobbin changes** per production batch (e.g., `31`-size belt batch export!), recommended `System 794` needle size & point (`LR`/`S`/`D`), and SPI dial setting!
2. **Lace Breakdown (Grouped by `LaceSpec` + Color):**
   - Exact total length (`m` & `ft`) including corner multi-pass additions (`+Δn_c`), `2-yard` splice count, eyelet/grommet count (`#000`/`#00`) & ferrule crimp count for stainless steel lace!
3. **Zero-Waste Spiral Lace-Disc Offcut Nesting (`@sjcad/leather/nesting` Integration):**
   - Given required continuous kangaroo or veg-tan lace length $L_{\text{req}}$ and width $w_L$, solve the spiral disc formula (Vol. 3 §5.2) for required offcut disc radius:
     $$R_{\text{disc}} = \sqrt{\frac{L_{\text{req}} \cdot w_L}{\pi} + R_{\text{core}}^2} \qquad (R_{\text{core}} = 20\text{ mm})$$
   - Feed that circle automatically into `@sjcad/leather/nesting` (`nester.ts`) so the user's laser or clicker press cuts the exact matching leather-lace disc right out of scrap hide spaces between belt straps!

---

## 8. Multi-Machine CAM Export Pipeline (Laser, Clicker Die, Cobra Class 4, Juki AMS, PDF)

| Target Machine / Workflow | Export Format | Exact Layer / Encoding Rules |
| :--- | :--- | :--- |
| **CO₂ Laser Cutter** (*LightBurn / Trotec*, `OR-07`) | `1:1` SVG & DXF | Stitch/lacing holes on `stitch` layer with **kerf-compensated slit contraction** (`slit_laser = max(0.1 mm, slit_nom - kerf)` so the `0.14 mm` laser beam doesn't burn oversized loose slits!); round lace holes inset by `-kerf/2`; automatic pass-through tiling (`OR-10`) on long belts |
| **Clicker Die Maker** (*20T / 40T Press*, `OR-02`) | `1:1` DXF (`R12/AC1015`) | **`0.000 mm` kerf**, closed polylines/arcs; distinct `PUNCH_TUBES` layer for round lacing/hardware punches & Mystery Braid relief circles; total cutting-rule length + 20T/40T tonnage check (`OR-11`) |
| **Cobra Class 4 Operator** (`OR-01`) | Companion Setup Sheet (JSON / Printable SVG-PDF) | Per-seam table: SPI (`3–22`), pitch (`mm`), edge margin (`mm`), top/bobbin thread size (`#138`–`#346`), System `794` needle size + point (`LR`/`S`/`D`), back-tack count, and steel-core clearance warning |
| **Programmable Pattern Sewer** (*Juki AMS / Brother BAS*) | `1:1` Stitch DXF + **Tajima `.DST`** + **CNC Clamp Palette DXF** | Export exact needle-drop `(x, y)` chains with `3`-stitch start/end back-tacks, `TRIM`/`JUMP` opcodes, local path tangent angles (for `AMS-251` rotating heads!), PLUS auto-generated **Delrin/Acrylic Clamp Jig DXF** (`±6 mm` channel offset around stitch path!) |
| **Hand Bench Maker** | `1:1` Tiled Printable PDF / SVG | Full-scale punch template with color-coded hole numbers, `×2` / `×3` multi-pass corner callouts, splice-zone markers, alignment notches (`u = 0.25/0.50/0.75`), and lace/thread BOM legend box |

---

## 9. Three.js Real-Time Viewport Architecture & `P-18` Bundle Strategy

SJ Cad enforces an immutable **`500,000 B` Brotli `P-18` JS bundle ceiling** (`490,952 B` used at Wave 10 close, leaving `9,048 B` reserve) and **`> 60 fps`** interactive viewport performance. How do we render 1,000+ 3D slanted stitches and intricate Double Loop / Stainless Steel edge braids at `60+ fps` with **near-zero bundle cost**?

1. **Zero New External Dependencies:** Pure-TS parametric sweep generators live in headless `@sjcad/leather` (already bundled cleanly via worker RPC with zero-copy `Transferable` `Float32Array` vertex/normal/UV buffers—**zero main-thread jank**!).
2. **Instanced Geometry for Repetitive Stitches (`THREE.InstancedMesh`):**
   - A `600`-stitch gun belt uses **ONE single 32-triangle lenticular stitch unit mesh** instanced `600` times via `4×4` transforms aligned to each hole's Darboux frame `(T, B, N)` + per-instance color attribute—consuming **`< 40 KB` VRAM** and rendering in **1 single WebGL draw call** (`> 1,000 fps`!).
3. **Procedural Tube/Ribbon `BufferGeometry` for Edge Lacing Braids:**
   - Generate swept braided edge ribbon vertices inside the Web Worker (e.g., 6-vertex beveled ribbon cross-section × 10 axial samples per hole = ~60 triangles per lacing interval), transfer as a single merged `Float32Array` buffer (`1` draw call!), and shade with standard `MeshStandardMaterial` (reusing existing Three.js PBR shaders—**`+0 B` new shader chunks!**):
     - *Kangaroo / Calf Lace:* `roughness: 0.42, metalness: 0.0`
     - *Waxed Linen / Tiger Thread:* `roughness: 0.55, metalness: 0.0`
     - *316L Stainless Steel Braided Mesh Lace:* `roughness: 0.20, metalness: 0.92`, subtle procedural diamond-weave bump/roughness canvas texture (`64×64` procedural pattern generated in `< 400 B` of JS!).
4. **Bundle Budget Discipline:** Keeping catalogs data-driven (compact constant tables) and reusing existing worker transfer channels & `MeshStandardMaterial` enables full stitch + lace CAD capability within `< 3–4 KB` Brotli—preserving SJ Cad's `P-18 <= 500 KB` crown!

---

*Previous Volume:* [Volume 4 — Leather Lacing Patterns & Mathematics](./04-leather-lacing-patterns-geometry-and-math.md) · *Next Volume:* [Volume 6 — Master Reference Tables, Diagnostic Matrices & A–Z Glossary](./06-master-reference-tables-and-glossary.md) · [Back to Master Index](./README.md)
