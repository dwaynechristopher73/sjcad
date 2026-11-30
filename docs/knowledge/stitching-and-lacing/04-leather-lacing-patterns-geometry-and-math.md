# Volume 4 — Leather Lacing Patterns, Slit/Hole Geometry, Corner Algorithms & Braiding Mathematics

> **Part of:** [SJ Cad Stitching & Lacing Knowledge Base](./README.md) · **Companion to:** [Volume 3 — Lacing Materials](./03-leather-lacing-materials-types-and-engineering.md)
> **Scope:** Exhaustive visual-topology and mathematical atlas of every leather lacing pattern (Running, Whip, Double-Whip Cross, Single Loop / Florentine, Double Loop / Double Cordovan, Triple Loop, Mexican Round Braid 1- and 2-color, Spanish Edge / Gaucho, Buckstitch single/double/chevron/diamond, Butt-Join / Baseball / Corset Lacing), exact hole & thonging-slit geometry, consumption ratio formulas, corner multi-pass & radial fan geometry, convex/concave curvature pitch compensation, invisible continuous back-braid splicing, lacing needles/tools, and structural braiding math (Mystery Braid & Turk's Head torus knots).
> **SJ Cad Integration:** Supplies the exact geometric algorithms implemented in [Volume 5 — SJ Cad Architecture](./05-cad-architecture-for-worldclass-stitch-and-lace-design.md) for `@sjcad/leather` procedural 2D hole/slit generation and 3D braided-edge sweeping.

---

## Table of Contents

1. [Complete Edge & Surface Lacing Pattern Atlas](#1-complete-edge--surface-lacing-pattern-atlas)
2. [Step-by-Step Topological Weave Grammar (CAD State Machines)](#2-step-by-step-topological-weave-grammar-cad-state-machines)
3. [Hole & Thonging-Slit Geometry Engineering](#3-hole--thonging-slit-geometry-engineering)
4. [Exact Lace Consumption Multipliers & Thickness-Adjusted Equations](#4-exact-lace-consumption-multipliers--thickness-adjusted-equations)
5. [Corner & Curvature Mathematics (Outer Fans, Inner Curves & Arc Compensation)](#5-corner--curvature-mathematics-outer-fans-inner-curves--arc-compensation)
6. [Splicing, Invisible Back-Braid Joins & The 2-Yard Rule](#6-splicing-invisible-back-braid-joins--the-2-yard-rule)
7. [Structural & Multi-Strand Braiding Math (Mystery Braid & Turk's Head Knots)](#7-structural--multi-strand-braiding-math-mystery-braid--turks-head-knots)
8. [Lacing Needles, Thonging Chisels & Bench Tooling](#8-lacing-needles-thonging-chisels--bench-tooling)

---

## 1. Complete Edge & Surface Lacing Pattern Atlas

Every leather lacing pattern falls into one of **four geometric families**: (A) **Edge-Wrapping Overcast**, (B) **Interlocking Edge Braids**, (C) **Inset Surface / Buckstitch Borders**, and (D) **Edge-to-Edge Butt Joins**.

| # | Pattern Name (Aliases) | Family | Edge Covered? | Passes / Hole | Hole Type | Lace Ratio (`× L`) | Visual Character & Signature Applications |
| :---: | :--- | :--- | :---: | :---: | :--- | :---: | :--- |
| **1** | **Running Lace Stitch** (*In-and-Out*) | Inset Surface | No | `1` | Flat slit (`0°`) or Round | `1.5×–2.0×` | Simple dashed leather line; rustic pouches, basting, appliqué tacking |
| **2** | **Whip Stitch** (*Overcast Edge*) | Edge-Wrap | Partial | `1` | Flat slit (`0°`) or Round | **`2.5×–3.5×`** | Clean diagonal spiral over edge; quick utility bindings, pouches, light stainless-steel cantle trim |
| **3** | **Cross / Double Whip Stitch** (*X-Edge*) | Edge-Wrap | Partial–Full | `2` | Round or Flat slit (`0°`) | **`5.0×–6.0×`** | Two opposing whip passes forming bold `X` chevrons along edge; biker wallets, Viking/medieval armor, stainless wire contrast |
| **4** | **Single Loop Lacing** (*Single Cordovan / Florentine / Buttonhole*) | Edge Braid | **Yes (Thin)** | `1` + edge bight | Flat slit (`0°`) | **`3.5×–4.5×`** | Single interlocking ridge cresting the raw edge; slim wallets, book covers, fine calfskin edges |
| **5** | **Double Loop Lacing** (*Double Cordovan*) | Edge Braid | **Yes (Full)** | `2` (through bight + loop) | Flat slit (`0°`) | **`5.5×–7.0×`** | **THE Gold Standard of Leather Lacing:** Tight braided herringbone crown hiding raw edge completely; wallets, holsters, knife sheaths, saddle cantles |
| **6** | **Triple Loop Lacing** (*Triple Cordovan*) | Edge Braid | **Yes (Heavy)** | `3` | Flat slit (`0°`) or Round | **`7.5×–9.0×`** | Wide, plush triple-braided armored border; thick multi-ply holsters, saddlebags, heirloom western wallets |
| **7** | **Mexican Round Braid** (*Mexican Basketweave / Single-Strand Round*) | Edge Braid | **Yes (360° Collar)** | `2` (forward + back-under) | **Round punch** or Slanted slit (`45°`) | **`7.5×–9.5×`** | **Grand Master Edge:** Continuous cylindrical herringbone sleeve encapsulating edge seamlessly (also executable in **2-color contrasting strands**!) |
| **8** | **Spanish Edge Braid** (*Single / Double Spanish / Gaucho Edge*) | Edge Braid | **Yes (Wide Crown)** | `2–3` | Round punch | **`6.0×–9.0×`** | Wide decorative Western *vaquero* flat-woven crown; show saddles, cantle bindings, rawhide/kangaroo tack |
| **9** | **Buckstitch** (*Single, Double, Chevron, Diamond*) | Inset Surface | No | `1–2` | **Perpendicular (`90°`) or `45°` flat slit** | **`2.5×–4.5×`** | Iconic Western bold inset leather-ribbon border (`3/32"`–`3/16"` lace); cowboy belts, rifle scabbards, saddle skirts, biker bags |
| **10** | **Baseball / Corset Butt Lace** | Butt Join | Flush Butt | `1–2` | Paired Round holes | `3.5×–5.0×` | Zero-overlap flat edge-to-edge join (figure-8 or `X`); steering wheels, axe/sword grips, motorcycle tank bibs |
| **11** | **Appliqué / Crossed-Slit Panel Join** | Inset / Lap | No | `1` | Angled staggered slits | `2.5×–3.5×` | Ornamental inlay framing (exotic stingray/alligator window overlays on Western boots, holsters, belts) |

---

## 2. Step-by-Step Topological Weave Grammar (CAD State Machines)

To replicate any lacing pattern algorithmically in SJ Cad's 3D braiding engine, each pattern is expressed as a **periodic topological state machine** over ordered hole indices $H_0, H_1, \dots, H_{N-1}$, specifying **hole entry side** (`F` = front grain, `B` = back flesh), **edge wrap** (`E`), and **inter-loop crossings** (`OVER` / `UNDER` prior bight $B_{i-k}$).

```mermaid
flowchart LR
    subgraph WHIP["Whip Stitch (Period = 1)"]
        W1["B(i) -> F(i)"] --> W2["Wrap Edge E(i -> i+1)"] --> W3["B(i+1) -> F(i+1)"]
    end

    subgraph DLOOP["Double Loop / Double Cordovan (Period = 1, Lag = 1)"]
        D1["F(i) -> B(i) through hole i"] --> D2["Wrap Edge E(i)"]
        D2 --> D3["Pass UNDER front bight B(i-1)"]
        D3 --> D4["Pass OVER & BACK UNDER edge loop L(i-1)"]
        D4 --> D5["Advance to F(i+1) -> B(i+1)"]
    end

    subgraph MRB["Mexican Round Braid (2-Pass Herringbone, Lag = 2)"]
        M1["Enter F(i) -> B(i)"] --> M2["Wrap Edge E forward to i+1"]
        M2 --> M3["Cross OVER strand(i-1) & UNDER strand(i-2) on back"]
        M3 --> M4["Loop back around Edge E to front"]
        M4 --> M5["Cross UNDER bight(i-1) & enter F(i+1)"]
    end
```

### 2.1 Critical Weave Signatures
- **Double Loop (*Double Cordovan*):** Every pass locks behind the *previous* edge loop AND dives beneath the *previous* diagonal bight—creating **two parallel braided ridges** along the crest of the leather edge and locking tension mechanically so even a cut lace won't instantly unravel!
- **Mexican Round Braid (*Basketweave*):** Produces an authentic **Over-1 / Under-1 (or Over-2 / Under-2) diamond basketweave cylinder** wrapping cleanly around the edge using **only ONE continuous strand**!
  - *Two-Color Mexican Round Braid:* Executed identically using **two alternating strands** (e.g., black kangaroo + natural tan kangaroo, or black kangaroo + `3/16"` stainless steel contrast accents!), stepping every second hole (`i, i+2, i+4...` for Strand A; `i+1, i+3, i+5...` for Strand B) to produce an alternating barber-pole herringbone border!
- **Buckstitch Variations:**
  - *Standard Straight Buckstitch:* Slits punched **`90°` perpendicular** to edge (or parallel slits for narrow look); lace passes `F(i) -> B(i) -> B(i+1) -> F(i+1)` producing bold rectangular bars along the grain face.
  - *Diagonal / Slanted Buckstitch:* Slits punched at **`45°`**; creates dynamic tilted Western saddle chevrons.
  - *Double-Row Alternating Buckstitch:* Two parallel slit rows offset longitudinally by `0.5 × pitch`, laced continuously in a sawtooth zig-zag (`Row1(i) -> Row2(i) -> Row1(i+1) -> Row2(i+1)`).
  - *Diamond / Crossed Buckstitch:* Two opposing diagonal passes intersecting cleanly on the top grain face to create raised leather diamonds (stunning when executed in contrasting natural rawhide or `3/16"` stainless steel lace on dark oiled harness leather!).

---

## 3. Hole & Thonging-Slit Geometry Engineering

**80% of poor lacing results come from mismatched hole geometry**—either slits are wider than the lace (leaving ugly daylight gaps) or holes are spaced too far apart (exposing raw edge leather between braided loops).

### 3.1 Exact Hole Sizing & Pitch Formulas (Given Lace Width $w_L$ & Stack Thickness $t$)

| Lacing Pattern | Optimal Hole Geometry | Hole / Slit Size Formula | Optimal Pitch ($p$) Formula | Edge Margin ($m$) Formula |
| :--- | :--- | :--- | :--- | :--- |
| **Whip / Cross Whip** | Flat slit (`0°`) or Round | Slit $= 1.00 \cdot w_L$; Round Ø $= 0.70 \cdot w_L$ | $p \approx 1.4\text{–}1.8 \cdot w_L$ | $m \approx 1.0\text{–}1.2 \cdot w_L$ |
| **Single Loop** | Flat slit (`0°` parallel) | Slit $= 1.00 \cdot w_L$ | $p \approx 1.25\text{–}1.40 \cdot w_L$ | $m \approx 1.0\text{–}1.2 \cdot w_L$ |
| **Double Loop** | **Flat slit (`0°` parallel)** | **Slit $= 1.00\text{–}1.05 \cdot w_L$** | **$p \approx 1.15\text{–}1.30 \cdot w_L$** | **$m \approx 1.0\text{–}1.3 \cdot w_L + 0.25\,t$** |
| **Triple Loop** | Flat slit (`0°`) or Round | Slit $= 1.05\text{–}1.15 \cdot w_L$ | $p \approx 1.25\text{–}1.40 \cdot w_L$ | $m \approx 1.3\text{–}1.5 \cdot w_L + 0.3\,t$ |
| **Mexican Round Braid** | **Round punch** (preferred) or `45°` slit | **Round Ø $= 0.65\text{–}0.80 \cdot w_L$** | **$p \approx 1.20\text{–}1.35 \cdot w_L$** *(never $> 1.5 w_L$!)* | **$m \approx 1.1\text{–}1.4 \cdot w_L + 0.3\,t$** |
| **Buckstitch (Inset)** | **Flat slit (`90°` perp. or `45°`)** | Slit $= 1.00\text{–}1.05 \cdot w_L$ | $p \approx 1.8\text{–}2.5 \cdot w_L$ *(straight)*; $1.3\text{–}1.6 \cdot w_L$ *(slant)* | $m \ge 1.5 \cdot w_L + 3.0\text{ mm}$ *(inset border)* |
| **Stainless Steel Mesh (`3/16"`)** | **Round punch or `#000`/`#00` Eyelet** | **Round Ø $= 1.15\text{–}1.30 \cdot t_{\text{braid}}$** *(or eyelet OD)* | $p \approx 1.15\text{–}1.35 \cdot w_L$ (`5.5–6.5 mm`) | **$m \ge \max(4.5\text{ mm},\; 1.25 \cdot w_L + 0.5\,t)$** |

### 3.2 Commercial Thonging Chisel Standard Matrix (Bench Reference)

| Lace Width | Exact `mm` | Recommended Thonging Chisel | Slit Width (`mm`) | Chisel Pitch (`mm`) | Round Punch Alternative (`mm` / Size) |
| :---: | :---: | :--- | :---: | :---: | :---: |
| **`3/32"`** | `2.38 mm` | `3/32"` (`2.4 mm`) Fine Lacing Chisel | `2.4 mm` | `3.0–3.2 mm` | `Ø 1.5–1.8 mm` (`#00`–`#0` rotary punch) |
| **`1/8"`** | `3.18 mm` | `1/8"` (`3.2 mm`) Standard Lacing Chisel | `3.2 mm` | `3.8–4.2 mm` | `Ø 2.0–2.4 mm` (`#0`–`#1` rotary punch) |
| **`5/32"`** | `3.97 mm` | `5/32"` (`4.0 mm`) Medium Chisel | `4.0 mm` | `4.8–5.2 mm` | `Ø 2.5–3.0 mm` (`#1`–`#2` punch) |
| **`3/16"`** | `4.76 mm` | `3/16"` (`4.8 mm`) Heavy / Cantle Chisel | `4.8 mm` | `5.8–6.4 mm` | `Ø 3.2–3.6 mm` (`#2`–`#3` punch; `#00` eyelet for SS!) |
| **`1/4"`** | `6.35 mm` | `1/4"` (`6.4 mm`) Saddle / Rawhide Chisel | `6.4 mm` | `7.5–8.5 mm` | `Ø 4.0–4.8 mm` (`#4`–`#5` punch) |

> [!IMPORTANT]
> **The Edge-Skiving Secret for Braided Edges:** Whenever lacing two `4–5 oz` layers (`~3.6 mm` combined) with `3/32"` kangaroo lace, skive the outer `6–8 mm` perimeter down by `25–35%` BEFORE punching slits. Reducing the edge stack thickness lets the braided crown wrap tighter, lowers lace consumption by `15–25%`, and gives luxury wallets a razor-slim silhouette!

---

## 4. Exact Lace Consumption Multipliers & Thickness-Adjusted Equations

Standard bench multipliers (`3×`, `6×`, `8×`) assume an average `~3.0 mm` leather stack and `1/8"` lace. On a thick `8.0 mm` welted knife sheath or `12 mm` saddle cantle, naive multipliers run catastrophically short ("lace chicken"). SJ Cad derives exact consumption parametrically from **edge perimeter ($L_{\text{edge}}$)**, **stack thickness ($t$)**, **edge margin ($m$)**, **hole pitch ($p$)**, **lace thickness ($t_L$)**, and **corner count ($N_{\text{corners}}$)**!

### 4.1 Exact Per-Hole Geometric Path Length Formula

For any edge-wrapping pattern with $k_{\text{wrap}}$ edge wraps per hole interval and internal bight interlock factor $\alpha_{\text{lock}}$:

$$\ell_{\text{wrap}} = 2\,m + t + \pi \cdot t_L \qquad (\text{single U-wrap from front hole -> over edge -> back hole})$$
$$\ell_{\text{hole}} = k_{\text{wrap}} \cdot \sqrt{\ell_{\text{wrap}}^2 + \left(\beta_{\text{diag}} \cdot p\right)^2} + \alpha_{\text{lock}} \cdot \left(p + \pi \cdot t_L\right)$$
$$L_{\text{lace,total}} = \left[ \left( N_{\text{holes}} + \sum_{c=1}^{N_{\text{corners}}} \Delta n_c \right) \cdot \ell_{\text{hole}} + L_{\text{splice,allow}} + L_{\text{tails}} \right] \times 1.08$$

Where:
- **Whip Stitch:** $k_{\text{wrap}} = 1,\; \beta_{\text{diag}} = 0.5,\; \alpha_{\text{lock}} = 0$ $\to$ yields `~2.5×–3.5×` on `3 mm` leather, `~4.5×` on `8 mm` sheath!
- **Single Loop:** $k_{\text{wrap}} = 1,\; \beta_{\text{diag}} = 0.75,\; \alpha_{\text{lock}} = 1.0$ $\to$ yields `~3.8×–4.5×` on `3 mm` leather.
- **Double Loop (*Double Cordovan*):** $k_{\text{wrap}} = 1.5,\; \beta_{\text{diag}} = 1.0,\; \alpha_{\text{lock}} = 2.0$ $\to$ yields **`~5.8×–6.8×`** on `3 mm` leather, **`~8.0×–9.0×`** on `7 mm` holster!
- **Triple Loop (*Triple Cordovan*):** $k_{\text{wrap}} = 2.0,\; \beta_{\text{diag}} = 1.15,\; \alpha_{\text{lock}} = 3.0$ $\to$ yields **`~7.5×–9.0×`**.
- **Mexican Round Braid:** $k_{\text{wrap}} = 2.0,\; \beta_{\text{diag}} = 1.25,\; \alpha_{\text{lock}} = 2.8$ $\to$ yields **`~8.0×–9.5×`** (`~10.5×–11.5×` on `7 mm` thick welted sheaths!).
- $\Delta n_c$ = extra passes at each sharp exterior corner (`+1` pass for Double Loop; `+2` passes for Mexican Round Braid!).

---

## 5. Corner & Curvature Mathematics (Outer Fans, Inner Curves & Arc Compensation)

**This is the single biggest geometric breakthrough SJ Cad brings to leathercraft.** In hand layout, crafters eyeball corners and curves—leading to gaping raw leather peeking through outside `90°` corners or bunched, overlapping lace knots on tight inside curves!

```mermaid
flowchart TD
    CURV["Inspect Local Edge Curvature kappa = 1 / R"] --> CASE1{"Sharp Exterior Corner?\n(Turning angle >= 60 deg)"}
    CASE1 -- "YES" --> EXT["Option A: Single Corner Hole + Multi-Pass Rule\nDouble Loop = 2 passes; Mexican Round = 3 passes\nOption B: 3-Hole Radial Fan around rounded fillet R >= 1.5*m"]
    CASE1 -- "NO" --> CASE2{"Convex Outer Arc?\n(R > 0, outer edge LONGER than hole line)"}
    CASE2 -- "YES" --> CONV["Compress Hole Pitch Along Hole-Line:\np_hole = p_nom * (R_edge - m) / R_edge\nOuter edge braid stays 100% flush with ZERO gap!"]
    CASE2 -- "NO" --> CASE3{"Concave Inner Arc / Inside Corner?\n(R < 0, inner edge SHORTER than hole line)"}
    CASE3 -- "YES" --> CONC["Expand Hole Pitch Along Hole-Line:\np_hole = p_nom * (|R_edge| + m) / |R_edge|\nOR skip 1 inner vertex pass to stop pile-up!"]
    CASE3 -- "NO (Straight Span)" --> STR["Nominal Uniform / Center-Out Pitch p_nom"]
```

### 5.1 Exact Curvature-Compensated Pitch Equation (SJ Cad Lacing Solver)

On a curved perimeter edge of local radius of curvature $R_{\text{edge}}$ (positive for **convex** outer arcs like a belt tip or wallet corner, negative for **concave** inner arcs like a holster trigger-guard cutout), the lacing hole centerline sits offset inward by edge margin $m$ at radius $R_{\text{hole}} = R_{\text{edge}} - m$.

Because the braided lace ribbon covers the **physical outer edge** at constant visual width $p_{\text{edge}} = p_{\text{nom}}$, the required arc-length spacing along the **hole centerline** is strictly:

$$p_{\text{hole}}(s) = p_{\text{nom}} \cdot \frac{R_{\text{edge}}(s) - m}{R_{\text{edge}}(s)} = p_{\text{nom}} \cdot \left(1 - \kappa_{\text{edge}}(s) \cdot m\right)$$

- **Convex Outer Arc Example (Rounded Wallet Corner, `R_edge = 12 mm`, `m = 4.0 mm`, `p_nom = 4.0 mm`):**
  $$p_{\text{hole}} = 4.0 \times \frac{12 - 4}{12} = \mathbf{2.67\text{ mm}}$$
  *(Without this compensation, placing holes `4.0 mm` apart on the inner arc stretches outer-edge loop spacing to `6.0 mm`—creating ugly `2 mm` gaps exposing raw leather all around the wallet corner!)*
- **Concave Inner Arc Example (Holster Belt-Loop Cutout, `R_edge = -15 mm`, `m = 4.0 mm`, `p_nom = 4.0 mm`):**
  $$p_{\text{hole}} = 4.0 \times \frac{15 + 4}{15} = \mathbf{5.07\text{ mm}}$$
  *(Automatically opens hole spacing so loops don't crash and buckle into a lump inside the concave curve!)*
- **Minimum Hole-Bridge Clamp:** SJ Cad clamps $p_{\text{hole}} \ge 1.25 \cdot w_{\text{hole}}$ so tight convex arcs never punch overlapping slits; when the clamp triggers, SJ Cad automatically switches that vertex to a **Multi-Pass Corner Hole (`×2` or `×3` indicator on bench template!)** or recommends filleting the outer corner to $R_{\text{edge}} \ge 2.5 \cdot m$.

---

## 6. Splicing, Invisible Back-Braid Joins & The 2-Yard Rule

Master braiders (*Al Stohlman*, *Bruce Grant*, *Ron Edwards*) universally enforce the **2-Yard (`~1.8 m`) Working-Strand Rule**: pulling a `6-meter` leather lace through `150` tight slits abrades the grain glaze, thins the strand, and snaps kangaroo or calf lace long before you finish! Instead, lace in manageable **`1.5–1.8 m` (`5–6 ft`)** segments using invisible splices:

1. **Feather-Skived Contact-Cement Splice (Fastest & Invisible in Double Loop / Mexican Round Braid):**
   - Skive the last **`15–20 mm`** of the old strand on the **grain side** to a zero feather edge, and the first **`15–20 mm`** of the new strand on the **flesh side** to a zero feather edge.
   - Apply thin water-based or neoprene contact cement to both skived ramps, mate cleanly so total overlap thickness equals `1.0 × t_lace`, press with smooth pliers, and lace straight through—the splice disappears completely inside the braid!
2. **Bleed Knot (Mechanical Slit-Lock Splice — Zero Glue, Best for Latigo & Rawhide):**
   - Cut a tiny longitudinal slit (`~1.5 × w_L` long) near the end of Strand A, pass Strand B through the slit, cut a matching slit in Strand B, and pass Strand B's tail back through its own slit—cinches into an unbreakable flat mechanical lock.
3. **Hidden Inter-Ply Tuck Splice (Best for 2-Ply Wallets & Bags):**
   - Stop old strand with `25 mm` tail tucked *between* the front and back leather layers (glued flat); tuck `25 mm` of the new strand between the same layers one hole behind and resume the exact weave rhythm—**zero weakened skived joint**!
4. **Invisible Continuous Back-Braid Closure (Closed Perimeters):**
   - On closed wallet perimeters or circular mats, leave the very first `2` start loops slightly loose (`+5 mm` slack). When returning full circle, un-thread the final pass cleanly *through* the exact topological path of loop #1 and loop #2 using a **lacing fid**, tighten sequentially, and hide the tail between plies—making it literally impossible to tell where the braid started or ended!

---

## 7. Structural & Multi-Strand Braiding Math (Mystery Braid & Turk's Head Knots)

Beyond edge lacing, world-class leather CAD handles **3D structural leather braids** (belts, bracelets, watch-roll handles, bullwhip transitions, Western tack knots):

### 7.1 The Mystery Braid (Uncut Single-Piece Slit Strap)
A flat leather strap with **$N - 1$ parallel internal slits** stopping short of solid end tabs (`25–35 mm` solid at buckle/snap ends), braided into an **$N$-strand flat braid** without ever cutting the ends open!
- **Valid Strand Counts:** Odd strand counts (**`3` strands = `2` slits**, **`5` strands = `4` slits**) are classic; `3`-strand mystery braids are standard for bracelets and narrow belts.
- **Exact Blank Length Formula (Compensating for Diagonal Braid Shortening):**
  $$L_{\text{blank}} = \left( L_{\text{finished}} + L_{\text{snap\_overlap}} \right) \times K_{\text{shorten}}$$
  - **$K_{\text{shorten}} \approx 1.25\text{–}1.30$** for rigid veg-tan (`5–7 oz` bridle/tooling hide, which loses `~20–24%` length when braided).
  - **$K_{\text{shorten}} \approx 1.15\text{–}1.20$** for supple pull-up/chrome-tan leather (which stretches slightly during braiding).
  - **Slit Count & Strand Width:** $w_{\text{strand}} = W_{\text{strap}} / N$ (e.g., `38.1 mm` / `1.5"` strap divided into `3` strands = `12.7 mm` / `0.5"` each, leaving `30 mm` uncut solid ends; laser/clicker die cuts the two interior slits with tiny `Ø 1.5 mm` **stress-relief circular end-punches** at both ends of every slit so slits never tear further into the solid end tabs!).

### 7.2 Turk's Head Knot Mathematics (Torus-Knot CAD Generator)
Cylindrical braided collar knots wrapping belt keepers, knife handles, saddle horns, and whip handles are governed by **exact knot theory**:
- **Parameters:** **$L$ = Leads (Parts)** (times strand traverses axially from top to bottom edge) and **$B$ = Bights** (scalloped turning loops around top/bottom rim).
- **The Coprimality Law (*Law of the Common Divisor*):**
  $$\gcd(L, B) = 1 \iff \text{Single Continuous Strand Knot}$$
  - If $\gcd(L, B) = k > 1$, the weave splits into **$k$ independent interlocking strands** (ideal for deliberate multi-color $2$- or $3$-strand collars!).
  - *Classic Single-Strand Ratios:* `3L × 4B` (simple ring), `3L × 5B` (classic woggle/handle), `4L × 5B`, `5L × 4B`, `5L × 6B`, `7L × 6B`, **`7L × 8B`** (luxury whip/handle herringbone), `9L × 8B`.
- **Exact Mandrel Coverage & Strand Length Formula:** For a cylinder of diameter $D_{\text{core}}$ wrapped tightly with lace of width $w_L$ (interweave passes = $P$, typically $P = 1, 2,\text{ or }3$ for doubled/tripled knots):
  $$L_{\text{turk}} \approx P \cdot B \cdot \sqrt{\left(\frac{\pi D_{\text{core}} \cdot L}{B}\right)^2 + H_{\text{knot}}^2} + 2 \cdot L_{\text{tail}}$$
  where axial knot height $H_{\text{knot}} \approx (L - 1) \cdot w_L \cdot P \cdot \sqrt{2}$ (for `45°` weave pitch).

### 7.3 Multi-Strand Round Braids (`4`, `6`, `8`, `12`, `16` Plait)
- **Finished Round Braid Diameter ($D_{\text{braid}}$) Over Core Diameter ($D_{\text{core}}$):**
  $$D_{\text{braid}} = D_{\text{core}} + 2.4 \cdot t_{\text{lace}}$$
- **Strand Width Law (Zero-Gap Tight Wrap at `45°` Helix):** For an **$N$-plait** (`N` even) round braid tightly covering core diameter $D_{\text{core}}$:
  $$w_L = \frac{\pi \cdot (D_{\text{core}} + t_{\text{lace}})}{N \cdot \cos(45^\circ)} \approx \frac{4.44 \cdot (D_{\text{core}} + t_{\text{lace}})}{N}$$
- **Strand Length Multiplier:** Each individual strand in a `45°` round braid requires **$\sqrt{2} \approx 1.414\times$** the finished length (practical shop rule with twist/turn take-up & tails: **`1.55×–1.65×`** per strand!).

---

## 8. Lacing Needles, Thonging Chisels & Bench Tooling

| Tool | Engineering Mechanism | Best Lace Pairing | Critical Bench Tip |
| :--- | :--- | :--- | :--- |
| **Perma-Lok Needle** (*Threaded Brass Barrel*) | Hollow brass cylinder with internal female screw threads; tapered lace tip twists directly inside barrel—**zero doubled-over lump at eye!** | `3/32"`, `1/8"`, `3/16"` kangaroo, calf, latigo, paracord | **#1 best needle for fine lacing!** Cut a `15 mm` long sharp diagonal point on lace end before screwing counter-clockwise into barrel. |
| **Two-Prong / Hook-and-Eye Needle** | Folded flat steel clip with twin internal teeth that bite into flat lace when crimped with pliers | Flat leather, PU, synthetic lace (`1/8"`–`3/16"`) | Thin profile passes flat slits cleanly, but prongs can tear delicate `0.4 mm` kangaroo if over-crimped. |
| **Split-Eye / Harness Lacing Needle** | Classic blunt wide-eyed steel needle | Waxed sinew, gutted paracord, round cord | Doubles lace thickness at eye—use only with wide holes or thin cord. |
| **Lacing Fid / Marlinspike** | Polished tapered steel/bone spike (straight or curved) | All braided weaves (`Double Loop`, `Mexican Round`, `Turk's Head`) | Essential for opening tight bights before threading needle and completing invisible back-braid closures without nicking lace! |
| **Smooth Nylon-Jaw Pliers** | Non-marring flat jaws | **Mandatory for Stainless Steel Lace** & tight kangaroo pulls | Never use serrated lineman's pliers—they scar polished leather and fracture `316L` wire filaments! |
| **Australis / Bench Lace Cutter + Lace Beveler** | Adjustable razor blade against brass guide / angled bevel guide | Shop-cut veg-tan, kangaroo, bridle, latigo hides | Cuts continuous spiral spools from circular hide discs and shaves `45°` flesh-side bevels for crisp flat-lying braids. |

---

*Previous Volume:* [Volume 3 — Leather, Synthetic & Stainless Steel Lace Materials](./03-leather-lacing-materials-types-and-engineering.md) · *Next Volume:* [Volume 5 — SJ Cad Parametric Architecture for World-Class Stitch & Lace Design](./05-cad-architecture-for-worldclass-stitch-and-lace-design.md) · [Back to Master Index](./README.md)
