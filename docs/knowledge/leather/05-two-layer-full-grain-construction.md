# Volume 5 — 2-Layer Full-Grain + Full-Grain Construction & Design Engineering

> **Part of:** [SJ Cad Leather Knowledge Base](./README.md)
> **Scope:** Heirloom 2-ply full-grain (`FG + FG`) lamination architecture, symmetrical vs. asymmetrical weight pairings, fiber-grain orientation (`0°/0°`, `0°/90°`, belly-opposition), curved lamination & neutral-axis bend kinematics ($\Delta L$ differential length compensation), trim-after-glue (*surcoupe*), skiving transitions (*parage*), adhesive chemistry & hot-stuffed oil/wax mitigation, edge-finishing pipelines, heavy-stack stitching (**Cobra Class 4** & hand *point sellier*), failure-mode diagnostics, and SJ Cad parametric CAD/CAM contracts.
> **SJ Cad Integration:** Feeds `@sjcad/leather` (`laminated-layers.ts`, `hide-library.ts`, `belt-template.ts`, `wallet-template.ts`, `watch-strap-template.ts`, `skiving-and-hardware.ts`, `stitch-line.ts`), `@sjcad/interchange` (`SVG`/`DXF` layers, `OR-01`, `OR-02`, `OR-06`), and shop hardware (`OWNER-INPUTS.md` §2–§3).

---

## Table of Contents

1. [Why 2-Layer Full-Grain + Full-Grain Is the Heirloom Benchmark](#1-why-2-layer-full-grain--full-grain-is-the-heirloom-benchmark)
2. [Ply Geometry, Grain Orientation & Cross-Sectional Mechanics](#2-ply-geometry-grain-orientation--cross-sectional-mechanics)
3. [Weight Pairing Matrices & Tolerance Stack Engineering (`OR-13`)](#3-weight-pairing-matrices--tolerance-stack-engineering-or-13)
4. [Curved Lamination ("Gluing on a Curve") & Neutral-Axis Kinematics](#4-curved-lamination-gluing-on-a-curve--neutral-axis-kinematics)
5. [Pattern Cutting Workflows: Net-Cut vs. Overcut & Trim-After-Glue (*Surcoupe*)](#5-pattern-cutting-workflows-net-cut-vs-overcut--trim-after-glue-surcoupe)
6. [Skiving (*Parage*) & Structural Transitions in 2-Layer FG + FG](#6-skiving-parage--structural-transitions-in-2-layer-fg--fg)
7. [Adhesive Chemistry, Surface Prep & High-Wax/Oil Hide Mitigation](#7-adhesive-chemistry-surface-prep--high-waxoil-hide-mitigation)
8. [Edge Finishing & Stitching Engineering Across Heavy FG + FG Stacks](#8-edge-finishing--stitching-engineering-across-heavy-fg--fg-stacks)
9. [Failure-Mode Diagnostics & Shop Remedies](#9-failure-mode-diagnostics--shop-remedies)
10. [SJ Cad Parametric CAD/CAM Blueprint for 2-Layer FG + FG](#10-sj-cad-parametric-cadcam-blueprint-for-2-layer-fg--fg)

---

## 1. Why 2-Layer Full-Grain + Full-Grain Is the Heirloom Benchmark

A single-ply strap of thick `10–12 oz` (`4.0–4.8 mm`) bridle leather has one grain face and one exposed fibrous flesh face. Bonding two **full-grain** plies **flesh-to-flesh** transforms the cross-section into an engineered composite **I-beam** whose outer tension and compression skins are both dense, intact papillary grain layers:

```mermaid
flowchart TD
    subgraph FG_BEAM["2-Layer Full-Grain + Full-Grain Composite Cross-Section (Flesh-to-Flesh)"]
        direction TB
        G1["Face Grain Layer (Intact Papillary Skin — High Abrasion & Tensile Modulus)"]
        C1["Face Corium (Reticular Collagen Matrix — Rough-Sanded Bond Interface)"]
        AD["Continuous Flexible Adhesive Film (Shear-Transfer Plane + Perimeter Lockstitch)"]
        C2["Liner Corium (Reticular Collagen Matrix — Rough-Sanded Bond Interface)"]
        G2["Liner Grain Layer (Intact Papillary Skin — Smooth Skin/Clothing Glide & Compression Skin)"]
    end
    G1 --- C1 --- AD --- C2 --- G2
```

### Engineering Advantages Over Single-Ply Leather of Equal Total Thickness

| Mechanical / Aesthetic Metric | Single-Ply Full-Grain (`12 oz` / `4.8 mm`) | 2-Layer Full-Grain + Full-Grain (`6 oz + 6 oz` = `4.8 mm`) | Engineering Mechanism |
| :--- | :--- | :--- | :--- |
| **Bending Stiffness ($EI$) & Anti-Sag** | Baseline (`1.0×`) | **`1.4×–1.8×` higher** (for identical total thickness) | Two intact dense papillary skins placed at extreme $+z$ and $-z$ surfaces maximize second moment of area contribution of high-modulus grain fibers. |
| **Longitudinal Elongation (Stretch)** | Moderate (`2–4%` over years) | **Reduced by `40–65%`** | Dual grain skins + adhesive shear lock + continuous perimeter lockstitching act as tension cables resisting creep. |
| **Buckle-Hole & Fastener Tear-Out** | Prone to flesh-side mushrooming | **Clean dual-sided hole walls** | Intact grain on both entrance and exit faces resists prong ovalization and Chicago-screw / rivet pull-through. |
| **Flesh-Side Wear & Lint/Dye Transfer** | Raw fibers rub denim/shirting even when slickered | **Zero exposed flesh** | Smooth glazed or matte liner grain glides effortlessly through belt loops and against skin or dress shirts. |
| **Dimensional Uniformity** | Full unsplit hide varies `±1.0 oz` (`±0.4 mm`) | **Split/leveled plies reduce RSS variance** (`±0.28 mm` RSS on two `±0.2 mm` split plies) | Splitting each ply on a band-knife splitter cancels single-hide thickness hills and valleys. |
| **Reversible & Two-Tone Design Freedom** | Single color/tannage only | **Contrasting interior/exterior** (e.g., Shell Cordovan / Horsebutt, Bridle / Natural Veg, Box Calf / Barénia) | Decouples exterior aesthetic (pull-up, gloss, color) from interior ergonomics (sweat resistance, friction, dye-fastness). |

---

## 2. Ply Geometry, Grain Orientation & Cross-Sectional Mechanics

### 2.1 Face-to-Liner Stacking Orientations

| Orientation Mode | Cross-Section | Primary Use Cases | Craft & CAD Consequence |
| :--- | :--- | :--- | :--- |
| **Flesh-to-Flesh (Standard)** | `[Grain ↑] Face-Corium | Glue | Liner-Corium [Grain ↓]` | Belts (`LG-1`), wallets (`LG-2`), bags (`LG-3`), holsters (`LG-4`), watch straps (`LG-5`). | **Default gold standard.** Two fibrous corium faces provide maximal mechanical adhesive tooth; both exposed faces are durable full grain. |
| **Roughout Face + FG Liner** | `[Flesh ↑] Face-Grain | Glue | Liner-Corium [Grain ↓]` | Heavy-duty work/tactical belts, rugged holsters, abrasion-resistant saddlebags. | **Requires mechanical deglazing/roughing** of the face's hidden grain surface (`80–120 grit`) before cementing so adhesive penetrates papillary pores. |
| **Grain-to-Flesh (Unlined Pocket Overlay)** | `[Grain ↑] Pocket-Corium | Glue | Base-Grain [Flesh ↓]` | Wallet card pockets stacked on a full-grain interior base, external holster sweat-guards. | Never glue directly onto finished waxed/glazed grain without skiving/roughing the exact glue margin (keep roughing strictly `1.0–1.5 mm` *inside* the stitch/edge line so scratches never show!). |

### 2.2 Grain Direction Engineering (Anisotropic Layup Rules)

Because bovine hide is strongly anisotropic (`0°` parallel to backbone = minimum stretch, maximum tensile modulus; `90°` perpendicular toward belly = maximum stretch), how the two plies are oriented relative to each other governs dimensional stability:

| Layup Schedule | Face Grain Angle | Liner Grain Angle | Mechanical Behavior | Best Product Applications |
| :--- | :---: | :---: | :--- | :--- |
| **Unidirectional Backbone Lock (`0° / 0°`)** | `0°` (Spine) | `0°` (Spine) | Maximum longitudinal tensile stiffness, lowest belt elongation, uniform unidirectional burnish behavior. | **Belts (`LG-1`), gun belts, rifle slings, watch straps (`LG-5`), shoulder straps.** |
| **Opposing-Belly Flip (`0° / 0° Inverted`)** | `0°` (Belly side Left) | `0°` (Belly side Right) | Cancels subtle left-to-right hide thickness wedge and natural transverse curve ("banana bow") present in strips cut near bend edges! | **Long belts (`> 42"`) cut from sides/bends** — flipping the liner `180°` end-for-end or mirroring belly-edge cancels lateral camber. |
| **Orthogonal Cross-Ply (`0° / 90°`)** | `0°` (Vertical) | `90°` (Horizontal) | Balanced biaxial dimensional stability — prevents panels from stretching in *either* X or Y direction under load. | **Structured tote/briefcase panels (`LG-3`), flat portfolio covers, holster bodies (`LG-4`), molded trays.** |
| **Symmetrical Balanced Fold (`90° / 90°` Across Hinge)** | `90°` to fold | `90°` to fold | Allows smooth, crisp, crack-free `180°` folding along the spine hinge without tight-grain checking. | **Bifold wallet spines (`LG-2`), notebook covers, flap hinges.** *(Note: never run stiff thick belly-to-spine transitions across a wallet spine.)* |

---

## 3. Weight Pairing Matrices & Tolerance Stack Engineering (`OR-13`)

Every 2-layer full-grain assembly must obey **thickness balance**, **supplier tolerance stacking**, and **hardware slot clearances** (buckle frame bar clearance, keeper loop height, watch lug-to-case clearance, Cobra Class 4 `22.2 mm` foot ceiling).

### 3.1 Canonical 2-Layer Full-Grain Pairing Matrix

| Product Category | Face Ply (`FG`) | Liner Ply (`FG`) | Target Finished Stack | Tannage Pairing Rule | Edge Finish |
| :--- | :---: | :---: | :---: | :--- | :--- |
| **Luxury Dress Belt (`28–35 mm`)** | `3.5–4.5 oz` (`1.4–1.8 mm`) Box Calf / Buttero / Bridle | `3.0–4.0 oz` (`1.2–1.6 mm`) Zermatt / Veg Calf / Bridle | **`2.8–3.5 mm`** (`7–9 oz`) | Veg + Veg -> burnish; Veg + Chrome/Zermatt -> edge paint or *rembordé*. | Burnished or Painted (`#0–#1` bevel) |
| **Heritage Everyday Belt (`1.25"–1.5"`)** | `5.0–6.0 oz` (`2.0–2.4 mm`) Horween CXL / W&C Bridle / Baker | `4.0–5.0 oz` (`1.6–2.0 mm`) Horsebutt / Bridle / Veg Steer | **`3.8–4.6 mm`** (`9.5–11.5 oz`) | Veg + Veg or Veg-Retan + Veg -> seamless burnish. | Burnished (`#2` bevel, waxed) |
| **Shell Cordovan Lined Belt** | `4.0–5.0 oz` (`1.6–2.0 mm`) Horween/Shinki Shell *(3-piece lap-spliced)* | `5.0–6.0 oz` (`2.0–2.4 mm`) Continuous Horsebutt / Steerhide | **`3.6–4.4 mm`** (`9–11 oz`) | Continuous full-grain liner carries 100% of splice tensile load across the feathered Shell lap seams! | Burnished & glass-glazed (`#1–#2` bevel) |
| **Heavy Work / CCW Gun Belt (`1.5"–1.75"`, No Steel)** | `7.0–8.0 oz` (`2.8–3.2 mm`) W&C Harness / Bullhide / WYNY Bend | `7.0–8.0 oz` (`2.8–3.2 mm`) W&C Bridle / Veg Bend | **`5.6–6.4 mm`** (`14–16 oz`) | Matched dense veg-tan bends; symmetrical `50/50` split stops cupping. | Burnished (`#3–#4` bevel, grooved stitch) |
| **Bifold Wallet Exterior (`LG-2`)** | `3.0–3.5 oz` (`1.2–1.4 mm`) Buttero / Pueblo / Shell | `1.5–2.0 oz` (`0.6–0.8 mm`) Chèvre Sully / Skived Veg Calf | **`1.8–2.2 mm`** (`4.5–5.5 oz`) | Thin supple inner liner prevents folding bulk and inner-spine wrinkling. | Burnished or Painted (`#0` bevel) |
| **Minimalist Cardholder Pockets (`LG-2`)** | `2.5–3.0 oz` (`1.0–1.2 mm`) Veg-Tan Shoulder | `1.0–1.5 oz` (`0.4–0.6 mm`) Split Chèvre / Calf | **`1.4–1.8 mm`** (`3.5–4.5 oz`) | Skive pocket bottoms (`T-slot` foot) to `0.5 mm` so 4 stacked pockets stay slim (`<= 4.5 mm` edge!). | Burnished / Creased |
| **Flat Watch Strap (`LG-5`, Unpadded)** | `3.0–3.5 oz` (`1.2–1.4 mm`) Shell / CXL / Buttero | `2.0–2.5 oz` (`0.8–1.0 mm`) Zermatt / Veg Calf | **`2.0–2.5 mm`** (`5–6 oz`) | Must check spring-bar-to-case lug clearance (typically `2.0–2.8 mm` on dress watches!). | Edge Paint or Burnish |
| **Molded Gun Holster / Knife Sheath (`LG-4`)** | `6.0–7.0 oz` (`2.4–2.8 mm`) Unfinished Veg-Tan Bend | `4.0–5.0 oz` (`1.6–2.0 mm`) Smooth Veg-Tan Calf/Steer | **`4.0–4.8 mm`** (`10–12 oz`) | **STRICTLY Veg-Tan + Veg-Tan only!** Wet-molds cleanly together and prevents chrome-salt steel rust! | Burnished & beeswax-sealed |
| **Structured Tote / Briefcase Wall (`LG-3`)** | `4.5–5.5 oz` (`1.8–2.2 mm`) Bridle / Barénia / Dublin | `2.5–3.5 oz` (`1.0–1.4 mm`) Chèvre / Veg Calf / Pigskin | **`2.8–3.6 mm`** (`7–9 oz`) | Use `0°/90°` cross-ply for rigid flat walls without separate stiffener board. | Painted or *Sellier* Burnished |

### 3.2 Thickness Tolerance Stacking (`computeStackThicknessBand` in `hide-library.ts`)

Per `OWNER-INPUTS.md` §3.1 (`OR-13`), leather is **never** a zero-tolerance sheet:
- **Split / Leveled Panel (`isSplit = true`):** `±0.5 oz` (`±0.20 mm`)
- **Full-Weight Unsplit Hide (`isSplit = false`):** `±1.0 oz` (`±0.40 mm`)
- **Adhesive Film Thickness ($t_{\text{glue}}$):** Typically `+0.05 to +0.12 mm` compressed dried contact cement (often offset by `-0.08 to -0.15 mm` roller/stitch compression, yielding net `≈ 0.0 mm` nominal delta on veg-tan, or `+0.10 mm` on heavy neoprene cement).

For a 2-layer stack with tolerances $\pm\delta_1$ and $\pm\delta_2$:
- **Worst-Case Stack Band:** $T_{\text{WC}} = (t_1 + t_2) \pm (\delta_1 + \delta_2)$
- **Statistical RSS Stack Band:** $T_{\text{RSS}} = (t_1 + t_2) \pm \sqrt{\delta_1^2 + \delta_2^2}$

| Example 2-Layer Belt Stack | Nominal (`mm`) | Worst-Case Range (`mm`) | RSS Range (`mm`) | Critical Shop Fit Check |
| :--- | :---: | :---: | :---: | :--- |
| **2× Split `5 oz` (`isSplit=true`)** | `3.97 mm` | `3.57 – 4.37 mm` (`±0.40`) | `3.69 – 4.25 mm` (`±0.28`) | Chape fold (`2×` unskived = `7.94 mm`) MUST be skived to `<= 4.8 mm` to clear a `6.0 mm` buckle bar! |
| **2× Unsplit `7 oz` Gun Belt (`isSplit=false`)** | `5.56 mm` | `4.76 – 6.36 mm` (`±0.80`) | `4.99 – 6.12 mm` (`±0.57`) | Keeper loop internal opening must be sized to **$2 \times T_{\text{WC,max}} + 1.5\text{ mm}$** (`>= 14.2 mm`) or the belt tail will bind! |

> [!IMPORTANT]
> **The Thickness-Ratio Rule (Preventing Curl & Buckle):** In an *un-precurved* flat 2-layer full-grain lamination, keep the thickness ratio between face and liner within **$1:1$ to $2.5:1$** (e.g., `6 oz` face over `3–6 oz` liner) when both are similar tannage. Pairing a heavy `8 oz` rigid bridle face with an ultra-thin `1.5 oz` soft liner without curved gluing causes severe edge cupping and inner-fold wrinkling when bent.

---

## 4. Curved Lamination ("Gluing on a Curve") & Neutral-Axis Kinematics

This is the **single most important geometric law** separating amateur flat-glued leatherwork from world-class *haute maroquinerie* and bespoke belt/watch-strap engineering.

### 4.1 The Physics of Inner-Liner Buckling

When two layers of leather of thicknesses $t_{\text{face}}$ and $t_{\text{liner}}$ are cemented completely **flat** and subsequently bent to an inside bend radius $R_i$ through a bend angle $\theta$ (in radians):
- The **outer face** stretches along radius $R_o \approx R_i + t_{\text{liner}} + t_{\text{face}}/2$.
- The **inner liner** must travel a strictly shorter arc along radius $R_{\text{in}} \approx R_i + t_{\text{liner}}/2$.
- The **exact geometric path-length discrepancy** between the midplanes of the two plies is:

$$\Delta L = \theta \cdot \left(\frac{t_{\text{face}} + t_{\text{liner}}}{2}\right)$$

*(More generally, using the composite neutral-axis factor $k \in [0.35, 0.55]$, where $k = 0.50$ for matched full-grain veg-tan plies, the neutral axis sits at radius $R_{\text{NA}} = R_i + k (t_{\text{face}} + t_{\text{liner}})$.)*

Because the adhesive locks the interface against shear slip, the inner liner experiences forced compressive strain:

$$\varepsilon_{\text{comp}} \approx -\frac{t_{\text{face}}}{2 R_{\text{NA}}}$$

Leather fibers resist in-plane compression poorly — once compressive strain exceeds `~1.5–2.5%`, the inner liner **buckles out-of-plane into permanent transverse wrinkles (*pipes* or *ripples*)**!

### 4.2 Quantitative Buckling Risk & Pre-Curving Table Across Products

| Product Bend Zone | Typical Bend Angle $\theta$ | Inside Bend Radius $R_i$ | Typical Stack ($t_f + t_l$) | Exact $\Delta L$ Discrepancy | Compressive Strain $\varepsilon_{\text{comp}}$ | Required Lamination Method |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Belt Waist Curve (`36"` waist)** | `360°` (`2π rad`) | `145 mm` | `2.4 + 2.0 = 4.4 mm` | **`13.82 mm`** full loop! | `-0.8%` | **Curved jig (`R ≈ 150–250 mm`)** or slight pre-arch eliminates inner wrinkles & gives natural ergonomic drape. |
| **Heavy Gun Belt (`16 oz` `36"` waist)** | `360°` (`2π rad`) | `145 mm` | `3.2 + 3.2 = 6.4 mm` | **`20.11 mm`** full loop! | `-1.1%` | **Mandatory pre-curved glue-up** (draped over `Ø300–400 mm` drum/cylinder) + stitch on flat bed with slight upward curve bias. |
| **Belt Buckle Chape Fold (`F`)** | `180°` (`π rad`) | `3.0 mm` (bar) | Skived to `1.5 + 1.0 = 2.5 mm` | **`3.93 mm`** | **`-17.6%`** | **Mandatory skive + wet-bend + fold-and-glue around buckle bar** (never glue flat and fold!). |
| **Watch Strap on Wrist (`Ø60 mm`)** | `180°` (`π rad`) | `28 mm` | `1.4 + 1.0 = 2.4 mm` | **`3.77 mm`** | **`-2.4%`** | **Mandatory curved mandrel glue-up (`R = 30–40 mm`)** — flat-glued watch straps ALWAYS wrinkle on the wrist! |
| **Bifold Wallet Center Spine** | `180°` (`π rad`) | `4.0 mm` | `1.4 + 0.8 = 2.2 mm` | **`3.46 mm`** | **`-13.7%`** | **Differential shell length (`+6 to +10 mm` wider outer shell than inner!)** + **180° folded glue-up** OR **`8–12 mm` unglued floating spine hinge**. |
| **Structured Bag Flap Hinge** | `180°` (`π rad`) | `12 mm` | `2.0 + 1.2 = 3.2 mm` | **`5.03 mm`** | **`-7.4%`** | **Pre-bend over `Ø25 mm` dowel during glue-up** + optional `6–8 mm` dry hinge zone. |

```mermaid
flowchart LR
    subgraph FLAT["Flat-Glued Lamination (WRONG for Tight Radii)"]
        F1["Outer & Liner cut equal length L"] --> F2["Glued flat on bench"] --> F3["Bent to angle θ: Liner has +ΔL excess -> WRINKLES & BUCKLES!"]
    end
    subgraph CURVED["Curved / Differential Lamination (WORLD-CLASS)"]
        C1["CAD computes L_face = L_NA + ΔL_out, L_liner = L_NA - ΔL_in"] --> C2["Pre-bend outer face over mandrel of radius R_form"] --> C3["Tack liner from CENTER outward along curve + trim overcut flush"] --> C4["Result: Zero compression ripples, natural ergonomic curve!"]
    end
```

### 4.3 The 4 Proven Bench Techniques for Zero-Wrinkle Curved Lamination

1. **Mandrel / Form Pre-Curving (Watch Straps, Belts, Bag Flaps):**
   - Place the cemented outer face grain-side *out* over a cylindrical wooden/PVC/3D-printed form matching `1.0×–1.3×` the product's working curvature (`R = 30–40 mm` for watch straps; `R = 150–250 mm` for belts).
   - Lay the cemented liner starting strictly at the **geometric center** of the curve and smooth outward toward both ends with a **bone folder** or rubber roller so all differential excess $\Delta L$ migrates harmlessly off the overcut ends.
2. **Differential Flat-Pattern Length (Bifold Wallets & Folios):**
   - Make the exterior shell **longer across the fold axis** than the interior lining by:
     $$W_{\text{exterior}} = W_{\text{interior}} + \pi \cdot (t_{\text{ext}} + t_{\text{int}} + t_{\text{cards}})$$
     For a classic bifold holding 6 cards + cash (`t_cards ≈ 4–6 mm`), the outer shell is drafted **`8–14 mm` wider** than the inner base panel!
   - Glue one half flat, fold the wallet closed `180°` over a sizing block simulating loaded card thickness, then press the second half down — the extra `8–14 mm` curves smoothly around the spine with zero interior bunching!
3. **Zoned / Floating Hinge ("Dry Spine" Technique):**
   - Apply contact cement on the flat wings/panels, but mask a **`6–10 mm` unglued dry zone** centered directly on the fold axis.
   - Because the two plies are stitched only along the top/bottom borders (or left free at the hinge), they micro-slip past each other by `1–3 mm` during opening/closing instead of rippling.
4. **Controlled Pre-Stretch of Outer Face (Thick Belts):**
   - Lightly case (dampen) the outer veg-tan belt face or draw it under firm tension over a curved gluing board while laying it onto the liner; as it dries/relaxes, the outer face locks in mild pre-tension that counteracts compressive buckle on the inner ply.

---

## 5. Pattern Cutting Workflows: Net-Cut vs. Overcut & Trim-After-Glue (*Surcoupe*)

One of the biggest CAD differences between sheet metal and 2-layer leathercraft is that **cutting both plies to exact net size before gluing almost always produces misaligned stepped edges** (due to hand registration drift, adhesive tack grab, leather stretch during rolling, and curved lamination shift $\Delta L$).

### 5.1 Three Production Cutting Strategies

| Strategy | Face Cut Offset | Liner Cut Offset | Registration Method | Best Shop Equipment & Use Case |
| :--- | :---: | :---: | :--- | :--- |
| **1. Overcut Liner + Flush Trim (*Surcoupe*)** | `0.0 mm` (Net) | **`+2.5 to +4.0 mm`** outward (`roughCutAllowanceMm`) | Align face onto oversized liner, glue/roll, then slice liner flush using face edge as knife guide (or clicker-die cut the *already-laminated* blank!). | **Hand bench, laser-cut face + rough-cut liner, curved watch straps & wallets.** |
| **2. Dual Overcut + Post-Glue Clicker Die Strike** | `+4.0 to +6.0 mm` rough blank | `+4.0 to +6.0 mm` rough blank | Laminate full rough strips/panels first, then strike final net outline + holes in ONE hit on the **20T / 40T Clicker Press** (`OR-02`). | **Highest-accuracy factory production** (zero edge step, perfectly concentric holes through both plies!). *Verify 2× thickness shear tonnage (`~700–900 lb/in`)!* |
| **3. Pin-Registered Exact Net-Cut (Laser / Die)** | `0.0 mm` (Net) | `0.0 mm` (Net) | Add **sacrificial alignment pin tabs** or align via `2–3` pre-punched dowel pins (`Ø2.0–3.0 mm` brass pins in fixture board) placed in hardware holes or outside-trim ears. | **Laser-cut multi-layer parts (`OR-07`)** with pre-pierced stitch holes — requires strict flat alignment and zero curve shift! |

> [!TIP]
> **The Golden Hole-Punching Rule for 2-Layer Construction:** Whenever possible, **punch sizing holes, rivet holes, and oblong buckle slots AFTER gluing (and ideally after stitching)** so both plies share one razor-sharp coaxial bore. If laser-cutting both plies pre-punched, keep `roughCutAllowanceMm = 0`, align with steel registration pins through two outer holes during tack-down, and keep curve radius large (`R >= 250 mm`).

---

## 6. Skiving (*Parage*) & Structural Transitions in 2-Layer FG + FG

A 2-layer full-grain assembly that is left full thickness everywhere feels clunky, cracks at folds, and fails to clear hardware bars. Master skiving transforms uniform flat plies into variable-thickness 3D architecture:

### 6.1 Mandatory Skiving Zones in 2-Layer Full-Grain Products

| Zone Location | Skive Profile (`SkivingProfileKind`) | Which Ply(s) Skived | Width (`mm`) | Target End Thickness | Mechanical Purpose |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Belt Buckle Chape Turnback (`F`)** | `linear-bevel` + optional central `channel` at fold | **Both face & liner** (or liner skived down `60%` + face thinned `30%` across fold) | `F + 15 mm` (`65–80 mm` from tail) | Combined folded stack `<= 5.0–5.5 mm` | Prevents grain cracking on `180°` fold and keeps doubled chape (`4` plies total!) sleek enough to pass under buckle frame & keeper. |
| **Belt Tip Taper (Optional Dress)** | `linear-bevel` on liner only | Liner flesh side along last `40–60 mm` | `40–60 mm` | Taper liner from `1.6 mm` -> `0.9 mm` | Lets dress belt tip glide effortlessly into tight keeper loop without catching. |
| **Shell Cordovan 3-Piece Belt Splice** | `feathered-zero` (`0.2 mm`) opposing lap | **Face only** (overlapping shell segments `18–22 mm` lap) | `18–22 mm` | `0.2 mm` feathered edge on both mating ends | Total thickness across splice stays equal to single shell thickness; continuous full-grain liner underneath bears 100% tensile force. |
| **Wallet Turned Edge (*Rembordé*)** | `folded-edge` (stepped shoulder) | Exterior face perimeter (`5–7 mm` turn + `2 mm` transition) | `8–10 mm` | `0.45–0.60 mm` | Crisp `180°` fold with zero edge ridge (*bourrelet*); liner stops `1.5 mm` shy of fold crease so total folded edge equals `~1.8 mm`! |
| **Wallet T-Slot Pocket Bottoms** | `linear-bevel` / `feathered-zero` | Pocket bottom wings & interior base edges | `12–15 mm` | `0.3–0.5 mm` | Prevents cumulative thickness "staircase" (`4 × 1.2 mm = 4.8 mm` ridge) from telegraphing through the outer wallet shell! |
| **Watch Strap Spring-Bar Lug Fold** | `step-lap` + `feathered-zero` tail | Face folds around `Ø1.5 mm` spring bar (`10–12 mm`); liner butts cleanly *behind* fold | `12–14 mm` | Face `0.6–0.8 mm` around bar; feathered to `0.2 mm` under liner | Keeps lug thickness `<= 2.6 mm` to clear tight watch case-middle gaps (`HG-1 <-> LG-5`). |
| **Bag Gusset-to-Panel Seam** | `linear-bevel` along seam allowance | Both plies along `6–8 mm` seam margin | `6–8 mm` | Reduce combined seam edge by `30–40%` | Allows crisp *piqué retourné* turning without corner puckers and cleaner *sellier* burnishing. |

### 6.2 Corner Relief Geometry for Folded (*Rembordé*) 2-Layer Edges

When folding a `0.5 mm` skived full-grain face around a radiused corner of radius $R_c$ with turn allowance $w_{\text{turn}}$:
- **Outer Convex Corner ($R_c \ge 4\text{ mm}$):** Leather compresses along the inner turn arc by $\Delta s = \frac{\pi}{2} w_{\text{turn}}$. Cut `3–5` radial **triangular V-notches** (or micro-pleats hammered flat with a bone folder) stopping `1.0–1.5 mm` shy of the fold crease line.
- **Sharp `90°` Mitered Corner:** Trim the corner diagonally at `45°`, leaving `1.5 × t_skived` (`~0.8–1.0 mm`) clearance from the exact corner vertex so the miter closes cleanly with zero exposed corner hole!
- **Inner Concave Corner:** Cut radial **relief slits** perpendicular to the curve stopping `1.0 mm` shy of the fold line so the turned margin opens smoothly without tearing.

---

## 7. Adhesive Chemistry, Surface Prep & High-Wax/Oil Hide Mitigation

A 2-layer full-grain bond is only as strong as the weakest surface boundary. Adhesives fail almost never in bulk cohesion — they fail at **contaminated or un-roughed interfaces**.

### 7.1 Adhesive Selection Matrix for 2-Layer FG + FG

| Adhesive Class | Benchmark Products | Cure & Open Time | Bond Mechanics & Flexibility | Best 2-Layer FG + FG Role |
| :--- | :--- | :--- | :--- | :--- |
| **Polychloroprene (Solvent Contact Cement)** | Barge All-Purpose (Toluene-free or Original), Masters, Renia Colle de Cologne | Thin coat both faces; tack dry `5–10 min`; press firmly (instant green strength; full cure `24 h`). | Highest peel & shear strength, tolerates moderate oils/waxes, stays permanently flexible. | **Heavy gun belts, Horween Chromexcel/Latigo/Bridle, high-stress chape folds, holsters.** *(Requires exhaust ventilation.)* |
| **Water-Based Polychloroprene Dispersion** | Renia Aquilim 315, Ecostick 1816B, Intercom Eco-Sar | Brush/roll thin even coat both sides; dry until completely clear (`5–15 min`); bond under pressure. | Zero VOCs, odorless, exceptionally high bond on dry veg-tan, clean roll-off removal of squeeze-out. | **Wallets, watch straps, dry veg-tan belts (Buttero, W&C dry veg, Tasman, WYNY), indoor bench work.** |
| **Polyurethane (PU) Contact Adhesive** | Renia Syntic Total, Barge Infinity | Apply both sides; heat-reactivate (`60–70 °C`) optional for max bond. | High oil/plasticizer resistance, clear non-yellowing glue line. | **Oily pull-up hides, synthetic-backed hybrids, extreme moisture exposure.** |
| **PVA / White Leather Glue** | Fiebing's Leathercraft Cement, Seiwa White | Wet-bond (allows repositioning for `1–2 min`), dries semi-stiff under clamping. | Repositionable, low tack; lower water/flex resistance than contact cements. | **Temporary basting, flat paper-thin skived wallet pockets (never primary belt lamination!).** |

### 7.2 The Hot-Stuffed / Waxy Leather Bonding Protocol (Horween CXL, Bridle, Harness)

> [!WARNING]
> **Oil & Wax Migration Trap:** Hot-stuffed leathers (`Horween Chromexcel`, `Dublin`, `Wickett & Craig English Bridle`, `J. & F.J. Baker Bridle`) contain `15–25%` free tallow, beeswax, and oils. Water-based adhesives (`Aquilim 315`) frequently suffer **delayed peel delamination** within weeks on unprepped hot-stuffed hides as warm oils migrate into the glue line!

**Mandatory 5-Step Protocol for Waxy/Oily FG + FG:**
1. **Mechanical Roughing:** Scuff both flesh faces lightly with a brass wire brush or `80–120 grit` roughing wheel to expose fresh, oil-lean collagen fibrils (do not over-grind and weaken the corium).
2. **Solvent Deglaze (Critical on Heavy Wax):** Wipe the bonding faces lightly with a lint-free cloth dampened with acetone or naphtha (or apply **Renia Rehagol** halogenation/primer on extreme oil hides) and allow `10 min` flash-off.
3. **Two-Coat Priming:** Apply a very thin first "prime" coat of **solvent polychloroprene or PU cement**, let it soak and dry `10 min`, then apply a second thin bonding coat (`5–8 min` tack).
4. **High-Pressure Consolidation:** Roll vigorously with a weighted steel seam roller (`>= 2 kg` roller) or pass through a roller press — contact cement strength is directly proportional to **peak contact pressure**, not clamp duration!
5. **Mandatory Mechanical Lockstitching:** Never rely on adhesive alone on hot-stuffed belts or straps — continuous perimeter lockstitching (`4–7 SPI`) permanently arrests peel propagation.

---

## 8. Edge Finishing & Stitching Engineering Across Heavy FG + FG Stacks

### 8.1 Burnishing vs. Painting Compatibility on 2-Layer FG + FG

- **Veg-Tan + Veg-Tan (or Veg-Retan + Veg-Tan):** **Seamless natural burnishing!** Because both plies share vegetable tannins, flush-trimming + progressive sanding (`240 -> 400 -> 800 grit`) + water/Tokonole/beeswax slicking fuses the glue seam visually into a monolithic glass-smooth edge where the two-ply interface nearly disappears.
- **Glue-Line Ghosting Prevention:** Apply adhesive evenly all the way to the cut line, press firmly, and avoid thick rubbery glue beads (`> 0.15 mm`). Thick rubbery neoprene cement gums up sandpaper and creates a dark elastic seam stripe that refuses to take burnish dye.
- **Edge Beveler Sizing vs. Total Stack Thickness:**
  - `1.5–2.2 mm` (Wallets / Watch Straps): `#0` (`0.4 mm`) or `#1` (`0.6 mm`)
  - `2.8–4.0 mm` (Dress Belts / Bags): `#1` (`0.6 mm`) or `#2` (`0.8 mm`)
  - `4.2–5.5 mm` (Heritage Belts / Holsters): `#2` (`0.8 mm`) or `#3` (`1.2 mm`)
  - `5.6–7.0 mm` (Heavy 14–17 oz Gun Belts): `#3` (`1.2 mm`) or `#4` (`1.6 mm`)

### 8.2 Stitching Mechanics on Thick 2-Layer Stacks (`Cobra Class 4` & Hand)

| Parameter | Thin FG + FG (`1.8–2.5 mm`, Wallets/Straps) | Medium FG + FG (`3.2–4.5 mm`, Dress/Heritage Belts) | Heavy FG + FG (`5.5–6.8 mm`, Gun Belts/Holsters) |
| :--- | :---: | :---: | :---: |
| **Minimum Edge Margin ($M$)** | `2.5–3.2 mm` | `3.25–3.75 mm` (`OWNER` dress: `3.0–3.5 mm`) | `4.0–4.5 mm` (`OWNER` heavy: `4.0–4.5 mm`) |
| **Hand Pricking Iron Pitch** | `2.70–3.38 mm` (`7.5–9.4 SPI`) | `3.38–4.00 mm` (`6.3–7.5 SPI`) | `4.00–5.00 mm` (`5.1–6.3 SPI`) |
| **Cobra Class 4 SPI** | `7–10 SPI` (`#69`–`#138`, Class 26 preferred for `#69`) | `6–7 SPI` (`#207` top / `#138–#207` bobbin) | `4–5 SPI` (`#277–#346` top / `#207–#277` bobbin) |
| **System `794` Needle** | `#22` (`Nm 140`, `LR`) | `#24–#25` (`Nm 180–200`, `LR` or `S`) | `#25–#27` (`Nm 200–250`, `LR` or `S`) |
| **Stitch Groover Depth** | None — **wing divider only** (do not cut thin grain!) | Light crease or shallow `0.3 mm` groove | **`0.5–0.7 mm` recessed groove** on BOTH faces protects heavy thread from holster/loop abrasion |
| **Critical Thick-Stack Defect Risk** | Presser-foot teeth marring soft calfskin -> use smooth/ground harness feet! | Minor needle exit drift -> keep work 100% flat to needle plate. | **Needle deflection & knot imbalance** -> check underside margin equals top margin (`±0.2 mm`) and center lock knot right at the glue plane! |

> [!TIP]
> **Hand-Stitching Thick Stacks (`> 4.5 mm`) Without Back-Side Drift:** Never try to hammer a thin French pricking iron straight through `6 mm` of dense bridle leather — the angled teeth bend and walk off-line on the back face. Instead, **prick `1.5 mm` deep** on the front face, scribe a matching wing-divider line on the back face, and pierce each hole at an exact `90°` normal using a razor-sharp **diamond awl** while watching both the front mark and back guide line!

---

## 9. Failure-Mode Diagnostics & Shop Remedies

| Failure Symptom | Root Physical Cause | Prevention / Design Fix |
| :--- | :--- | :--- |
| **Transverse wrinkles on inner belt/watch strap face** | Glued completely flat, then bent to radius $R_i$ ($\Delta L = \theta (t_f + t_l)/2$ exceeded buckling limit). | Glue over curved mandrel matching working radius, or use differential length + dry spine hinge. |
| **Belt curves sideways ("banana bow") or cups transversely** | Both plies cut from asymmetric flank/belly edges oriented the same way, or unequal drying moisture/tension. | Cut strictly `0°` from bend/back; flip liner `180°` (opposing-belly layup); condition symmetrically. |
| **Edge splits open ("gapping") between plies after wear** | Oil/wax bleed on hot-stuffed hide, insufficient roller pressure, or stitch margin too far inward (`> 5.5 mm`). | Solvent-deglaze waxy hides, use two-coat solvent cement, roll under high pressure, keep stitch margin `3.25–4.5 mm`. |
| **Buckle chape cracks on outer grain at `180°` fold** | Unskived thick bridle/harness folded dry over tight `Ø4–6 mm` buckle bar (outer tensile strain $> 25\%$). | Skive fold zone to `<= 2.5 mm` combined (`1.5 mm` face + `1.0 mm` liner), lightly dampen grain with water/glycerin, bend smoothly over bar. |
| **Back-side machine stitches wander closer to edge than front** | Flexible needle deflection on dense `14–16 oz` veg-tan or uneven presser-foot riding over an unskived bump. | Upsize System `794` needle (`#26–#27`), use `S` or sharp `LR` point, slow stitch speed, level transition skives. |
| **Wallet card-pocket ridge telegraphs through outer shell** | Unskived stacked T-slot feet + full-thickness liner create a `3–4 mm` internal step. | Feather-skive T-slot feet to `0.3–0.5 mm`, stagger pocket terminations, keep exterior leather `>= 1.2 mm` firm temper. |

---

## 10. SJ Cad Parametric CAD/CAM Blueprint for 2-Layer FG + FG

### 10.1 Current Coverage in `@sjcad/leather` (Verified Baseline)

| Capability | Existing Module & Symbol | Current Status |
| :--- | :--- | :--- |
| Face + Liner 2-ply stack generation | `packages/leather/src/patterns/laminated-layers.ts::buildLaminatedPatternStack` | Supports `face`, `liner`, `roughCutAllowanceMm` overcut, `grainDirectionRad`, and `cutHoles`. |
| Worst-case & RSS thickness band | `packages/leather/src/hide-library.ts::computeStackThicknessBand` | Computes exact `ozToMm` (`0.396875 mm/oz`), `±0.2 mm` split vs `±0.4 mm` unsplit WC/RSS bands. |
| Belt 2-layer integration | `packages/leather/src/patterns/belt-template.ts::BeltLaminateOptions` | Emits multi-layer belt patterns + chape skiving zone + Cobra Class 4 SPI stitch lines. |
| Skiving zones & fold creases | `packages/leather/src/patterns/skiving-and-hardware.ts::evaluateSkivingZone` | Supports `feathered-zero`, `linear-bevel`, `step-lap`, `folded-edge` routed to `score`/`pen` & `crease`. |

### 10.2 Target World-Class CAD Extensions for 2-Layer FG + FG

To elevate SJ Cad beyond every commercial CAD platform, `@sjcad/leather` should introduce these deterministic parametric models:

```typescript
/** Curved lamination & fold-compensation specification for 2-ply FG+FG assemblies. */
export interface CurvedLaminationZone {
  readonly id: string;
  /** Bend axis orientation & span along the strap/panel in local pattern mm. */
  readonly startStationMm: number;
  readonly endStationMm: number;
  /** Working inside bend radius R_i in mm (e.g., 30 mm watch strap, 145 mm belt, 4 mm wallet fold). */
  readonly insideBendRadiusMm: number;
  /** Total bend angle in radians (e.g., Math.PI for 180° fold, 2*Math.PI for full belt loop). */
  readonly bendAngleRad: number;
  /** Neutral-axis position ratio k in [0.35, 0.55] (default 0.50 for matched FG+FG). */
  readonly neutralAxisFactorK: number;
  /** Glue application mode across the curve/fold. */
  readonly glueMode: 'pre-curved-mandrel' | 'differential-flat-pattern' | 'dry-floating-hinge';
  /** Width of unglued slip zone centered on fold crease when glueMode === 'dry-floating-hinge' (mm). */
  readonly dryHingeWidthMm?: number;
}

/** Evaluated geometric compensation emitted by the 2-ply curvature solver. */
export interface CurvedLaminationCompensation {
  readonly deltaLengthMm: number;            // θ * (t_face + t_liner) / 2
  readonly faceLengthAdjustmentMm: number;   // +θ * (1 - k) * (t_face + t_liner) / 2
  readonly linerLengthAdjustmentMm: number;  // -θ * k * (t_face + t_liner) / 2
  readonly innerCompressiveStrainFlat: number;
  readonly flatGlueBuckleRisk: 'low' | 'moderate' | 'critical';
  readonly recommendedMandrelRadiusMm: number;
}
```

#### Automated CAD Behaviors Enabled by This Schema
1. **Auto-Differential Flat Patterns:** On bifold wallets (`LG-2`) and curved watch straps (`LG-5`), entering `insideBendRadiusMm` and `bendAngleRad` automatically expands the exterior flat pattern and contracts the interior flat pattern (or inserts a `dry-hinge` mask layer on the `pen`/`construction` export layer!).
2. **Opposing-Belly Grain-Lock Nesting (`L-04`):** When nesting 2-layer belts on a hide map, SJ Cad can pair each face strip with a `180°`-inverted liner strip from matched distance-to-spine coordinates, neutralizing lateral bow automatically.
3. **Chape & Keeper Clearance Validator:** Automatically computes `2 × T_WC_max` for keeper internal height and warns if an unskived chape fold exceeds the selected 3D buckle's (`buckle-3d-builder.ts`) pivot-bar frame clearance!
4. **High-Wax Adhesive & Stitch Guard:** When `face.hideMaterialId` or `liner.hideMaterialId` flags hot-stuffed wax/oil tannage (`Chromexcel`, `English Bridle`, `Dublin`), the Shop Traveller automatically injects the solvent-deglaze + polychloroprene + mandatory perimeter lockstitch note.

---

*Previous Volume:* [Volume 4 — Master A–Z Glossary & Quick-Reference](./04-master-glossary-and-quick-reference.md) · *Next Volume:* [Volume 6 — 2-Layer Hybrid Construction (Full-Grain + Top-Grain)](./06-two-layer-top-and-full-grain-construction.md) · [Back to Master Index](./README.md)
