# Volume 2 — Hand & Industrial Machine Sewing Techniques, ISO 4915, Needles & Stitch Design

> **Part of:** [SJ Cad Stitching & Lacing Knowledge Base](./README.md) · **Companion to:** [Volume 1 — Sewing Threads](./01-sewing-threads-materials-sizes-and-physics.md)
> **Scope:** Complete taxonomy of hand leather sewing (*Point Sellier* saddle stitch & casting physics, box/mitered corner stitch, butt/baseball/cross/hidden joins, structural Box-X / bar-tack / triangle / W-tack reinforcements, decorative Western & quilting techniques), ISO 4915 stitch classes, industrial leather sewing machine architectures (Cobra Class 4, Class 26, post-bed, flatbed, needle-and-awl, Juki AMS / Brother BAS programmable pattern sewers), complete Schmetz / Groz-Beckert leather cutting needle metallurgy (`LR`, `LL`, `S`, `D`, `DH`, `VR`, `PCL`, `PCR`, `DI`, `SD1`, `R`), pricking iron & awl geometry, and tension/defect diagnostics.
> **SJ Cad Integration:** Directly governs `@sjcad/leather` (`stitch-line.ts`, structural tack generators, quilting take-up math, perforation DFM guards) and `@sjcad/interchange` (DXF/SVG/Juki AMS/DST stitch exports).

---

## Table of Contents

1. [Hand Leather Sewing — Complete Technique & Topology Atlas](#1-hand-leather-sewing--complete-technique--topology-atlas)
2. [Structural Load-Bearing Reinforcement Patterns](#2-structural-load-bearing-reinforcement-patterns)
3. [Decorative, Western, Quilting & Couture Stitch Design](#3-decorative-western-quilting--couture-stitch-design)
4. [Pricking Irons, Stitching Chisels & Awl Geometry Physics](#4-pricking-irons-stitching-chisels--awl-geometry-physics)
5. [ISO 4915 Stitch Classification & Industrial Leather Machines](#5-iso-4915-stitch-classification--industrial-leather-machines)
6. [Complete Leather Needle Point Geometry (Schmetz & Groz-Beckert)](#6-complete-leather-needle-point-geometry-schmetz--groz-beckert)
7. [Needle Systems, Clearance Physics & Machine Tension Diagnostics](#7-needle-systems-clearance-physics--machine-tension-diagnostics)
8. [Programmable Pattern Sewing & CAD-to-Machine Data Pipeline](#8-programmable-pattern-sewing--cad-to-machine-data-pipeline)

---

## 1. Hand Leather Sewing — Complete Technique & Topology Atlas

### 1.1 The Saddle Stitch (*Point Sellier* / *Hira-nui*) — 3D Mechanics & Casting

The two-needle saddle stitch is universally regarded as the strongest seam possible in leatherwork. Unlike a machine lockstitch—where an unbroken top thread stays entirely on top and an unbroken bobbin thread stays entirely underneath, meaning a single cut thread allows the opposing thread to unzip—every single needle in a saddle stitch alternates faces on every stitch, forming a continuous figure-eight interlock through the entire hide thickness.

```mermaid
flowchart TD
    P1["1. Pierced Slanted Slit (theta = 40-45 deg)\nTop corner = HIGH end; Bottom corner = LOW end"] --> P2["2. Needle A (Left/Back) enters hole from back -> front\nSeats into LOW corner of slit"]
    P2 --> P3["3. Pull Needle A thread toward front-down\nClears HIGH corner of slit for Needle B"]
    P3 --> P4["4. Needle B (Right/Front) enters HIGH corner from front -> back\nNEVER pierce Needle A's thread!"]
    P4 --> CAST{"Apply Cast (Loop)?"}
    CAST -- "YES (Standard French Point Sellier)" --> C1["Loop Needle A thread OVER Needle B needle before pulling through\nCreates symmetrical 45-deg slant on BOTH front AND back faces!"]
    CAST -- "NO (Uncast Saddle Stitch)" --> C2["Pass straight through without looping\nFront side shows crisp slant; back side lies nearly straight/flat"]
    C1 --> T1["5. Pull both needles simultaneously at ~45-deg opposing tension\nRepeat identically on every hole (zero variation = Hermès symmetry)"]
    C2 --> T1
```

#### Critical *Point Sellier* Craft Rules (Encode in CAD & Bench Guides)
- **Needle Order Consistency:** Reversing which needle enters first *even once* flips the stitch slant direction and ruins visual rhythm.
- **Casting Orientation:** Casting lifts the back-side thread up into the angled opposite corner of the diamond/French slit so both grain and lining faces show identical crisp slanted chevrons. When sewing a watch strap (`LG-5`) or two-sided lined belt (`LG-1`), casting is mandatory; when sewing a heavy interior seam where the back faces inward, uncast stitching saves time and slightly reduces hole crowding.
- **Edge-to-Edge Terminations:**
  - *Standard Back-Stitch:* Reverse `2.5–3.0` stitches at the end of an open seam (always finish both thread ends on the **flesh/back side**).
  - *Synthetic Melt-Lock:* Trim tails to `1.5–2.0 mm` on the back face, melt cleanly into a flat mushroom bead with an electric thread zapper (or blue butane flame), and press flat into the hole while warm.
  - *Linen / Natural Fiber Lock:* Back-stitch `3` holes, pass both ends between the two leather plies (or tie a recessed square knot on the flesh side), add a micro-drop of water-based PVA/white glue, and tap flat with a smooth cobbler's hammer.
- **Mid-Seam Invisible Splice (The 1.8 m Arm-Span Rule):** Pulling >`1.8–2.0 m` of thread through every hole frays wax, twists plies, and slows production. On long belts or tote gussets, plan splice zones in low-stress straight spans: terminate old thread with `2.5` back-stitches on the flesh side, start new thread `2.5` holes *behind* the termination (overlapping invisibly inside existing holes!), and continue forward.

### 1.2 Complete Hand Stitch Family Matrix

| Stitch Type | Seam Geometry | Needles | Structural Strength | Visual Signature | Primary Applications & CAD Notes |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **Saddle Stitch (*Point Sellier*)** | Overlapping flat plies (2–5 layers) | 2 | **Maximum** (unravels = 0) | Angled diagonal beads front & back | Belts, wallets, watch straps, bags, holsters, saddlery |
| **Running Stitch** | Overlapping flat plies | 1 | Low (single pass) | Dashed line (gaps between stitches) | Temporary basting, decorative *Sashiko* / pick accent |
| **Single-Needle Backstitch** | Overlapping flat plies | 1 | High (doubles back on rear) | Continuous front line; thicker double rear line | Field repairs, tight blind pockets where 2 needles can't maneuver |
| **Box Stitch (90° Mitered / Butt Corner)** | Two thick panels (`3–5 mm`) joined at `90°` | 2 | High (structural corner) | Neat seam along exterior corner ridge | Leather trays, cigar cases, camera cases, rigid luggage boxes |
| **Baseball Stitch** | Edge-to-edge zero-overlap butt seam | 2 | High (flat tension lock) | Interlocking V-cross herringbone right over seam | Steering wheel covers, baseballs, round axe/tool handle wraps |
| **Cross / Corset / X-Stitch** | Edge-to-edge zero-overlap butt seam | 1 or 2 | Mod–High | Bold symmetrical `X` pattern across butt seam | Decorative handle wraps, biker/steampunk armor, corset panels |
| **Edge Whip / Overcast Stitch** | Two edges wrapped spirally | 1 | Moderate | Angled diagonal bars wrapping over raw edge | Rustic pouches, moccasin vamps, temporary gusset tacking |
| **Blind / Hidden Butt Stitch** | Thick veg-tan (`4–5 mm`) joined flat edge-to-edge | 2 | Moderate | **Zero visible thread** on grain side (tunnels mid-thickness) | Seamless sculptural wet-molded covers, luxury desktop mats |
| **Chain-Linked / Japanese Knot Stitch** | Overlapping plies | 1 or 2 | High | Raised braided bead on top face | Decorative borders, traditional Japanese armor/tote accents |

#### Box Stitch (`90°` Corner) CAD Unfolding Geometry
For a **mitered `45°` box stitch** joining two panels of thickness $t$:
- Each panel edge is skived/beveled at **`45°`** on the flesh side so the miter faces kiss cleanly at `90°`.
- Awl/stitch holes are punched on the exterior face at inset $m_{\text{box}} \approx 0.75\text{–}1.0 \times t$ from the outer corner, piercing diagonally at **`45°`** to exit dead-center on the mitered bevel face!
- **CAD Parity Invariant:** Both mating panels MUST share the exact same integer hole count $N$ and identical hole pitch $p$ along the miter edge!

---

## 2. Structural Load-Bearing Reinforcement Patterns

When attaching belt chapes, bag shoulder straps, D-rings, harness buckles, or holster loops, a single straight seam acts as a hinge that concentrates peel stress onto the first 1–2 stitches. Engineering-grade reinforcement patterns spread axial, peel, and shear loads across a 2D area—while strictly avoiding **perforation tear-out**!

```mermaid
flowchart LR
    B1["Box-X Stitch\nClosed rectangle + 2 diagonals\nMulti-axial shear + peel lock\nGold standard for D-rings & handles"]
    B2["Bar Tack\nDense transverse lock/zigzag\nPocket corners & belt keepers\nCAUTION: max density in leather!"]
    B3["Triangle / Envelope Tack\nRectangle + downward V chevron\nEliminates straight horizontal tear-line\nLuxury bag handles & watch lugs"]
    B4["W-Stitch / Diamond / Double-Row\nAngled zig-zag / staggered 2-row\nDistributes pull along grain fibers\nHeavy saddlery & tactical webbing"]
```

### 2.1 Structural Seam Strength & The Perforation Law

From industrial harness & parachute engineering (`PIA` / `MIL` soft-goods principles adapted for anisotropic leather):

$$F_{\text{seam}} = \min\!\left( F_{\text{leather,net}},\; N_{\text{stitches}} \cdot F_{\text{thread,break}} \cdot \eta_{\text{loop}} \cdot \eta_{\text{dist}} \right)$$

Where:
- $F_{\text{leather,net}} = \sigma_{\text{tear}} \cdot t \cdot \left( W_{\text{strap}} - n_{\text{row}} \cdot w_{\text{hole}} \right)$ — the **remaining uncut leather cross-section** across the worst transverse row of holes!
- $\eta_{\text{loop}} \approx 0.70\text{–}0.80$ (thread loop-strength derating for nylon/poly; `0.45` for Kevlar).
- $\eta_{\text{dist}} \approx 0.75\text{–}0.85$ (non-uniform load sharing across multiple stitch rows).

> [!WARNING]
> **The Transverse Perforation Trap ("Postage-Stamp Tear-Out"):**
> Sewing a dense horizontal **bar tack** straight across a narrow leather strap (`90°` to tension) punches a dotted tear line across the hide fibers, cutting strap breaking strength by **40–65%**!
> **Engineering Fix (Encode in SJ Cad DFM):**
> 1. Never exceed **`4–6 SPI`** (`4.2–6.35 mm` pitch) on a load-bearing horizontal row in heavy leather.
> 2. Prefer **chevron / V-point / diamond / angled Box-X** terminations where no two adjacent holes share the same transverse fiber cross-section!
> 3. Leave at least **`4.0–5.0 mm`** edge margin on `38 mm` (`1.5"`) straps and never place a corner puncture closer than `2.5 × hole_width` to a cut edge.

### 2.2 Standard Structural Pattern Dimensions (CAD Generator Defaults)

| Pattern Type | Canonical Geometry | Typical Footprint (`W × H`) | Best Thread / Pitch | Primary Application |
| :--- | :--- | :---: | :---: | :--- |
| **Box-X** | Perimeter rectangle + 2 corner-to-corner diagonals (`1` continuous path: corner → perimeter → diagonal 1 → side → diagonal 2) | `(W_strap - 2m) × (1.0–1.5 × W_strap)` | `#207–#277` @ `5–6 SPI` | Bag straps, harness D-rings, heavy holsters, duty-belt keepers |
| **Envelope / Pointed Box** | Perimeter rectangle + top-corners-to-bottom-center V (or diamond) | `(W_strap - 2m) × 1.2 × W_strap` | `#138–#207` @ `6–7 SPI` | Dress belt chapes, luxury briefcase handles (avoids bottom tear line!) |
| **Bar Tack (Leather-Safe)** | `2–3` stacked parallel straight passes OR wide-pitched (`1.5–2.0 mm` advance) narrow zigzag (`3–4 mm` throw) | `8–15 mm × 2–4 mm` | `#138–#207` | Wallet card-slot corners, pocket mouth stress risers, belt keeper joins |
| **Belt Keeper Stitch** | Single vertical seam + twin edge locks OR `4–6` stitch transverse tack across beveled lap | `12–16 mm` width | Hand `#532` / Machine `#207` | Fixed & floating belt keepers (`LG-1`) |
| **Watch-Strap Lug Tack** | Horizontal bar-tack (`2` side wrap stitches looping *over* edge around spring bar + straight row) | `16–22 mm` lug width | `0.35–0.45 mm` @ `2.7–3.0 mm` | Watch strap spring-bar pocket (`LG-5`) — edge wrap stops ply peel! |
| **Double-Row Staggered** | Two parallel stitch lines offset laterally by `3.0–5.0 mm` and longitudinally by `0.5 × pitch` | Continuous along seam | `#207–#346` @ `4–5 SPI` | Heavy saddle skirts, weight-lifting belts, industrial harnesses |

---

## 3. Decorative, Western, Quilting & Couture Stitch Design

Making SJ Cad a true **world-class leather design system** requires treating stitching not merely as a mechanical fastener, but as an expressive 2D/3D surface ornament with exact geometric rules:

1. **Diamond & Geometric Quilting (Luxury Handbags & Automotive Interiors):**
   - Classic *matelassé* / Chanel-style diamond grid (e.g., `25 × 25 mm` or `30 × 30 mm` squares rotated `45°`, `60°`, or elongated `1:1.3` lozenges) sewn through face leather + `2–6 mm` open-cell polyurethane foam / cotton batting + scrim backing.
   - **CRITICAL CAD PATTERN COMPENSATION — Quilting Take-Up (Shrinkage Factor):**
     Stitching compressed foam pulls the top leather down into the stitch valleys, physically **shrinking the finished panel dimensions by `3%–8%`** along both axes!
     $$L_{\text{cut}} = L_{\text{finished}} \times \left(1 + k_{\text{quilt}}\right), \qquad k_{\text{quilt}} \approx \frac{0.65 \cdot t_{\text{foam}}^2}{d_{\text{grid}} \cdot (t_{\text{leather}} + t_{\text{foam}})}$$
     - Practical CAD presets: `2 mm` thin batting on `30 mm` grid $\to$ **`+3.0%`**; `4 mm` automotive foam on `25 mm` grid $\to$ **`+5.5%`**; `6 mm` plush diamond tuft on `25 mm` grid $\to$ **`+7.5–8.5%`**.
     - *Best Practice:* Always **quilt oversized blank panels FIRST, then clicker-die or laser-cut the final perimeter pattern AFTER quilting**, aligning registration fiducials to the diamond vertices so diamonds hit corners symmetrically!
2. **Tuck-and-Roll / Pleated Channel Stitching (Automotive & Moto Seats):**
   - Parallel stitched channels (`25–50 mm` spacing) stuffed with dense foam strips; face leather requires extra pleat fullness (`+12–20%` perpendicular to channels).
3. **Western Fancy Stitching (Cowboy Boots, Belts, Holsters & Saddlery):**
   - Multi-row concentric stitch curves (`3–8` parallel rows spaced `2.0–3.0 mm` apart using multi-color `#69`–`#138` nylon/poly on post-bed or programmable pattern machines):
     - **Boot Toe-Bug & Wrinkles:** Symmetrical curvilinear scroll/medallion stitched across boot vamp toe.
     - **Scalloped / Flame / Acorn / Chain Borders:** Repeating periodic Bezier waves along belt margins and saddle fenders.
     - **Contrasting Twin-Row Track:** Heavy outer structural row (`#277` @ `5 SPI` in matching tone) paired with an inner accent row (`#138` @ `7 SPI` in contrast color, offset inward by `3.5–4.5 mm`).
4. **Raised / *Bombé* Stitch Framing:**
   - On padded dress belts and watch straps (`LG-5`), the stitch line must clear the skived shoulder of the internal filler core (*âme*) by **`1.0–1.5 mm`** so the needle pierces flat face+liner cleanly without clipping the core edge (which deflects needles and causes wavy stitch lines!).
5. **Corner Aesthetics (*Point Sellier* Corner Mastery):**
   - **Sharp `90°` Corner:** Anchor a stitch hole **exactly at the corner vertex** (`anchor-corners` in `stitch-line.ts`), bisecting the `90°` corner angle (`45°` inward normal) so both incoming and outgoing stitches turn crisp and symmetrical with zero floating thread outside the corner!
   - **Rounded Corner / Belt Tip:** Redistribute pitch smoothly around the arc (`center-out-symmetric`) keeping deviation `<= 5–8%` so the tip vertex always lands cleanly on a stitch hole (or centered symmetrically between two holes on a blunt trapezoid tip).

---

## 4. Pricking Irons, Stitching Chisels & Awl Geometry Physics

### 4.1 Tooth Geometry Profiles Compared

| Tool Type | Cross-Section | Cut Angle ($\theta$) | Typical Tooth Width ($s_{\text{slit}}$) | Penetration Mode | Seam Look & Use |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **French Pricking Iron (*Griffe*)** | Ultra-slim tapered chisel blade | `40°–45°` right | `1.1–1.8 mm` *(pitch-scaled)* | Traditional: mark surface (`1–2 mm`) + diamond awl; Modern (*Sinabroks*, *KS Blade*, *Crimson Hides*): punch full-through `<= 4 mm` | Tightest, cleanest *point sellier* luxury slant; minimal hole distortion |
| **Reverse / Inverse French Iron** | Slim blade slanted opposite | `135°` (`-45°` left) | `1.1–1.8 mm` | Used on **back side** of thick stacks or opposite side of gussets so holes align when punched separately | Two-panel pre-punched gussets & symmetrical twin-row borders |
| **Japanese Diamond Chisel (*Hishime-uchi*)** | Rhombic / lozenge diamond prong | `45°` | `1.5–2.5 mm` × `0.6–1.0 mm` | Punches full-through `4–7 mm` stacks cleanly | Bold handcrafted slant; wider holes accept thicker braided Tiger thread easily |
| **Round Dent / Hole Punch Iron** | Cylindrical hollow punch tubes (`Ø 0.8–1.5 mm`) | `0°` (isotropic) | `Ø 0.8–1.5 mm` | Removes leather core (zero slit tearing); effortless pull-out | Rugged straight-line stitching (zero slant), thick wallets, heavy sheaths, stainless-lace prep |
| **Olive / Oval Punch Iron** | Elongated stadium/oval tube | `0°` or `45°` | `1.5 × 0.8 mm` | Removes core like round punch with subtle directional seating | Hybrid clean slant without slit-end stress risers |
| **Flat Slit / Thonging Chisel** | Thin rectangular blade | `0°` (inline) or `90°` (buckstitch) | `2.0–4.8 mm` (`3/32"`–`3/16"`) | Slits leather cleanly for flat leather/stainless lace | Edge lacing, Whip, Double Loop, Buckstitch (see Vol. 4) |

### 4.2 The Perforation Ratio Law (Hole Size vs. Pitch)

A critical geometric invariant for both hand punching and laser-cut stitch holes:

$$\rho_{\text{perf}} = \frac{s_{\text{slit}} \cos\theta}{p} \quad (\text{inline slit projection}) \qquad \text{and} \qquad \frac{s_{\text{slit}}}{p} \le 0.45$$

- **Optimal Window:** Slit length $s_{\text{slit}} \approx 0.30\text{–}0.42 \times p$ (leaving **`58–70%` intact leather bridge** between consecutive holes!).
- **Failure Threshold:** If $s_{\text{slit}} / p > 0.50$ (e.g., punching a `2.0 mm` diamond chisel at `3.0 mm` pitch), adjacent slits propagate micro-cracks under thread pull-up and tear into a continuous slot!
- **Thread-to-Pitch Visual Proportion:**
  - *Fine French Luxury (`Haute Maroquinerie`):* $d_{\text{thread}} \approx 0.13\text{–}0.16 \times p$ (e.g., `0.43–0.51 mm` thread at `3.38 mm` pitch).
  - *Balanced Everyday Craft:* $d_{\text{thread}} \approx 0.16\text{–}0.20 \times p$ (e.g., `0.60–0.80 mm` thread at `3.85–4.00 mm` pitch).
  - *Bold Heritage / Heavy Saddlery:* $d_{\text{thread}} \approx 0.18\text{–}0.23 \times p$ (e.g., `1.0 mm` Tiger thread at `5.0 mm` pitch).

---

## 5. ISO 4915 Stitch Classification & Industrial Leather Machines

### 5.1 ISO 4915 Stitch Classes Relevant to Leathercraft

| ISO 4915 Class | Official Name | Threads | Mechanism & Leathercraft Role |
| :---: | :--- | :---: | :--- |
| **`101`** | Single-Thread Chainstitch | `1` | Single needle loops into itself underneath. **Unravels instantly if pulled**—used only for temporary basting or traditional decorative chain-embroidery. |
| **`209`** | Hand-Simulated Saddle / Pick Stitch | `1` | Floating double-pointed needle machine (*AMF Reece*, *Columbia*) passes one cut thread length completely up and down to replicate genuine hand *point sellier* / pick stitching on luxury coats, bags, and saddles! |
| **`301`** | **Standard Lockstitch** | `2` (Top + Bobbin) | **95%+ of all machine-sewn leather goods** (Cobra Class 4, Class 26, Juki, Adler, Pfaff). Identical appearance top/bottom when tension is balanced; will not run/unravel easily; requires back-tacking at ends. |
| **`304`** | 1-Step Zigzag Lockstitch | `2` | Lateral needle swing; used for flat butt-joining interlinings, attaching elastic gussets, and decorative borders. |
| **`308` / `315`** | 2-Step / 3-Step Zigzag Lockstitch | `2` | Multiple stitches per lateral swing—heavy marine sails, wide tear-resistant butt-seams on thick soft hides. |
| **`401`** | Two-Thread Chainstitch | `2` (Needle + Looper) | Higher longitudinal elasticity than `301`; used in heavy work-boot quarters, denim-leather hybrids, and non-bobbin continuous runs (no bobbin changes!). |
| **`504` / `512`** | Overedge / Safety Stitch | `3–5` | Thin garment leather linings and shearling edge overcasting (not for thick veg-tan). |

### 5.2 Industrial Leather Sewing Machine Taxonomy

| Machine Class | Feed Mechanism | Typical Models | Max Stack | Thread Range | Needle System | Shop Specialty |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **Heavy Cylinder-Arm Harness** | Compound / Unison Walking Foot (`441` class) | **Cobra Class 4**, *Juki TSC-441*, *Cowboy CB4500*, *Techsew 5100*, *Adler 205-370* | **`22.2 mm` (`7/8"`)** | `#138`–`#415` (`Tex 135–400`) | **System `794`** (`7x4`, `DYx3`) | Heavy/gun belts (`LG-1`), holsters (`LG-4`), knife sheaths, saddles, thick bags |
| **Medium Cylinder-Arm** | Compound / Unison Walking Foot | *Cobra Class 26*, *Juki LS-1341*, *Dürkopp Adler 669*, *Pfaff 335* | `9–11 mm` (`3/8"`) | `#46`–`#138` *(lt `#207`)* | `135x16` (`DPx16`) / `134-35` | Wallets (`LG-2`), handbags (`LG-3`), watch straps (`LG-5`), French edge binding/piping |
| **Post-Bed Roller-Foot** | Driven Wheel Feed + Top Roller Foot + Needle Feed | *Pfaff 591*, *Juki PLC-2760*, *Adler 888*, *Cobra Class 18* | `6–10 mm` | `#46`–`#138` | `134 LR` / `135x16` | 3D footwear uppers, boots, tight watch-strap curves, structured 3D bag gussets |
| **Flatbed Unison-Feed** | Compound Walking Foot on Flat Table | *Juki LU-1508*, *Consew 206RB-5*, *Adler 867* | `10–12 mm` | `#69`–`#207` | `135x16` (`DPx16`) | Automotive leather seats, quilted panels, large flat totes, chaps |
| **Needle-and-Awl Lockstitch** | Piercing Awl + Barbed Hook Needle + Wax Pot | *Campbell-Randall / Landis #1*, *Pearson #6*, *Union Lockstitch* | `19–25 mm` (`1"`) | Waxed linen/poly `4–9` cord | Specialty awl + hook | True heritage saddlery, heavy English harness, zero needle deflection |
| **Programmable CNC Pattern Sewer** | Servo X-Y Pantograph Clamp + Rotating/Fixed Head | *Juki AMS-210EN / AMS-251*, *Brother BAS-311H / 342H* | `8–15 mm` | `#69`–`#277` | `135x16` / `134-35` / `794` | Automated Box-X, bar-tacks, belt-tip stitching, Western fancy scrolls from CAD DXF! |

---

## 6. Complete Leather Needle Point Geometry (Schmetz & Groz-Beckert)

Standard round cloth needles (`R`) displace woven yarns without cutting; in non-woven dense collagen leather, a round needle causes massive friction, deflected stitches, skipped loops, and ugly puckered punctures. **Leather cutting points** have precision-ground knife facets whose **cut angle** directly sculpts the visible stitch geometry!

```mermaid
flowchart LR
    subgraph ANGLES["Needle Cutting Slit Orientation (Sewing Direction = Left -> Right)"]
        LR["LR (Reverse Twist)\nCuts 45 deg RIGHT (/)\nThread sits SLANTED LEFT & slightly raised\n#1 choice for belts, wallets, bags"]
        LL["LL (Twist Point)\nCuts 45 deg LEFT (\)\nThread sits STRAIGHT & recessed\n#1 for twin-needle & soft hides"]
        S["S (Narrow Wedge / Cross)\nCuts 0 deg INLINE (-)\nRazor-straight tight seam\nMax tear-resistance on hard veg-tan"]
        PCL["P / PCL / PCR (Perpendicular)\nCuts 90 deg TRANSVERSE (|)\nElevated 'String of Pearls' bead\nCAUTION: high perforation risk!"]
        D["D / DH / DI (Triangular / Diamond)\n3- or 4-sided faceted cut\nWide straight seam for thick/dry hides"]
    end
```

### 6.1 Complete Leather Needle Point Matrix

| Point Code | Full Technical Name | Cut Geometry & Angle (vs. Feed Dir.) | Resulting Stitch Appearance | Tear-Out Risk | Ideal Applications |
| :---: | :--- | :--- | :--- | :---: | :--- |
| **`LR`** | Reverse Twist Point (*Schmetz `RTW` / `LR`*) | Lens-shaped blade rotated **`45°` right** | **Classic slanted saddle-stitch look** (inclined left), slightly elevated & decorative | Low–Mod | **Primary Cobra Class 4 belt/holster/wallet needle**, bags, shoes, automotive |
| **`LL`** | Twist Point (*Schmetz `TW` / `LL`*) | Lens-shaped blade rotated **`45°` left** (`135°`) | Straight, flat, well-filled, slightly recessed seam | Low | Soft-to-medium leather, tight curves, **twin-needle parallel seams**, uppers |
| **`S`** | Narrow Cross / Spear Point *(verify brand!)* | Narrow straight blade **`0°` inline** with seam | Razor-straight, tight, deeply seated seam | **Lowest** | Hard dense `10–14 oz` bridle/harness leather, high-SPI seams, structural straps |
| **`PCL`** / **`PCR`** | Narrow Wedge w/ Left or Right Groove (`P` = no groove) | Narrow wedge blade **`90°` perpendicular** to seam | **Boldly elevated "string of pearls"** decorative bead | **High** *(keep SPI low!)* | Ornamental topstitching on soft-to-medium leather, luxury shoe accents, upholstery |
| **`D`** | Triangular Point | Wide 3-sided equilateral pyramid cut | Straight seam with prominent open holes | Moderate | Very thick, dry, hard leather, heavy boots, rigid suitcases, thick cardboard/leatherboard |
| **`DH`** | Half-Triangular Point | Smaller 3-sided cut at tip only | Straight seam, smaller hole footprint than `D` | Low–Mod | Medium-to-hard luggage, heavy footwear, structured bags |
| **`DI`** | Diamond Point | Centered 4-sided diamond cross-section | Very clean, straight, deeply recessed precision seam | Low–Mod | Dry/stiff veg-tan, heavy luggage, thick leather where maximum piercing stability is needed |
| **`VR`** | Reverse Twist Spear Point | 4-sided spear rotated `45°` reverse twist | Slightly slanted, aggressive penetration | Moderate | Ultra-tough heavy footwear, thick multi-ply luggage & heavy harness |
| **`SD1`** | Round Point w/ Micro Cutting Tip | Round cone with tiny triangular tip (`10%` of blade) | Clean straight hole with minimal cut propagation | Very Low | Soft garment nappa, lambskin, synthetic/PU microfiber leathers |
| **`R`** | Standard Round Point (`7x3` on Class 4) | Smooth tapered cone (zero cutting edges) | Pushes fibers aside | Lowest *(but deflects!)* | **Nylon webbing, canvas, Biothane, fabric linings** — *avoid on thick veg-tan!* |

> [!TIP]
> **Schmetz vs. Groz-Beckert Naming Cross-Check:** Always inspect the **slit orientation diagram printed on the needle packet**. On **System `794` (`7x4`)** needles for the **Cobra Class 4**, `794 S` is the classic inline spear/narrow-cross point (`0°`), `794 LR` / `794 NW` is the `45°` reverse-twist slanted-stitch point, and `794 D` is the triangular point.

---

## 7. Needle Systems, Clearance Physics & Machine Tension Diagnostics

### 7.1 Needle-to-Thread Clearance Physics (Preventing Frays & Skipped Stitches)

A sewing machine needle does **two jobs**: its cutting blade opens a clearance tunnel in the leather, and its **long groove** protects the upper thread from friction while descending, while the **scarf** (recessed cutout on the back above the eye) lets the rotary hook tip pass within `0.05–0.10 mm` of the needle to catch the thread loop.

- **Empirical Sizing Law:**
  $$\text{Needle Blade Ø (mm)} = \frac{\text{Metric } Nm}{100} \approx (2.8\text{ to }3.6) \times d_{\text{thread (mm)}}$$
  $$\text{Needle Eye Width} \approx 1.35\text{ to }1.65 \times d_{\text{thread (mm)}}$$
  - *Check (`#277` thread, `d = 0.59 mm`):* `0.59 × 3.4 = 2.01 mm` $\to$ **`Nm 200` (`US #25`)** or **`Nm 230` (`US #26`)**!
  - **Too-Small Needle:** Thread binds in the eye, friction strips bonding resin, plies shred, and the leather pinches the thread so tightly that the top loop collapses before the hook can catch it (**skipped stitches!**).
  - **Too-Large Needle:** Leaves gaping empty holes around thin thread, allows the lock knot to pull cleanly to the top/bottom surface, and weakens the seam visually and structurally.

### 7.2 Machine Sewing Tension & Defect Diagnostic Matrix

| Observed Defect | Root Physical Cause | Immediate Corrective Action |
| :--- | :--- | :--- |
| **Bottom bobbin thread visible as flat line with top loops pulled under (knots on bottom)** | Upper tension too **loose**, OR upper thread jumped out of tension discs, OR bobbin tension too tight | Re-thread top path with presser foot UP (so discs open!), increase upper tension dial, verify bobbin spring smooth drag |
| **Top thread lies flat with bobbin dots pulled onto top grain (knots on top)** | Upper tension too **tight**, OR bobbin tension too loose, OR needle too small pinching thread | Back off upper tension, check bobbin case tension screw (`1/8` turn CW), step up `+1` needle size |
| **Skipped stitches (missing lock loops on thick sections)** | Leather gripping thread prevents loop bulge; dull/bent needle; needle inserted backwards (scarf away from hook); thread too thick for needle | Install fresh leather cutting point (`LR`/`S`), verify scarf faces hook, step up needle `+1` size, slow RPM on thick transitions |
| **Wavy / wandering stitch line on thick belts** | Needle deflecting off dense hide grain, internal steel core, or *bombé* core shoulder; presser foot pressure too low | Switch to stiffer larger needle (`#25`/`#26`), check core inset (`>= 4 mm` from stitch line), increase presser foot pressure, engage edge guide |
| **Presser foot track marks on soft veg-tan** | Serrated steel feed dog / foot teeth biting into cased or soft hide | Swap to **smooth bottom feed dog + smooth harness/blanket presser foot** (or smooth throat plate), dial back presser foot spring tension |
| **Thread shredding / fuzzing above needle eye** | Unbonded thread, burred needle eye/hook tip, wrong twist (`S-twist`!), or needle too small | Switch to **Z-twist bonded nylon/poly**, inspect hook point with fingernail & polish with `1200`-grit crocus cord, step up needle size |
| **Thread melting / snapping at high speed** | Needle friction heat (`> 250 °C` in dense chrome/veg-tan or adhesive glue line) | Slow SPM, use silicone thread lube pot, let contact cement dry 100% before sewing, never sew UHMWPE at machine speed |

---

## 8. Programmable Pattern Sewing & CAD-to-Machine Data Pipeline

Modern high-volume leather shops pair manual cylinder-arm machines (*Cobra Class 4*) with **CNC programmable pattern sewers** (*Juki AMS-210EN / AMS-251* rotating-head, *Brother BAS-311H / BAS-342H*) to execute repeatable Box-X tacks, watch-strap stitch runs, belt-tip patterns, and complex Western scrolls at sub-`0.1 mm` accuracy.

```mermaid
flowchart LR
    CAD["SJ Cad Parametric Design\n2D/3D Stitch Paths + Clamping Jigs"] --> EX1["1:1 Vector DXF (R12/AC1015)\nLayer: STITCH (polylines/arcs)\nLayer: CLAMP_JIG (CNC/laser palette)"]
    CAD --> EX2["Direct Stitch Coordinate Export\nTajima .DST / Vector Stitch CSV\n(dx, dy, JUMP, TRIM, BACKTACK)"]
    EX1 --> CAM["Machine Programming Software\nJuki PM-1 / PMM / Smart App\nBrother BAS-PD / PM-3"]
    EX2 --> CAM
    CAM --> BIN["Native Controller Binary\nJuki .VDT / .AMS\nBrother .BRO / .DAT"]
    BIN --> SEW["Programmable Pattern Sewer\nPneumatic Clamp Palette + Rotating Head"]
```

### Key CAD/CAM Rules for Programmable Leather Sewing
1. **Simultaneous Clamp Palette Generation:** Every programmable leather sewing job requires a rigid CNC-routed Delrin/acrylic or laser-cut **clamping jig (palette)** with a `10–14 mm` wide stitch-channel cutout following the stitch path (allowing `5–7 mm` needle-bar / wiper clearance on each side of the stitch line!). SJ Cad can auto-generate both the **stitch path** AND the matching **offset clamp-cutout DXF** from a single feature!
2. **Back-Tack & Tie-Off Moves:** Explicit `3`-stitch overlap at seam start and end (encoded as reversed coordinate vertices in the stitch chain) followed by a `TRIM` opcode.
3. **Jump / Trim Clearance:** Between disconnected stitch islands (e.g., left and right watch-strap edges), encode explicit `TRIM` + `JUMP` moves so the wiper cuts cleanly without dragging surface jump threads across aniline leather.
4. **Rotating-Head Orientation (*Juki AMS-251*):** Because leather cutting needles (`LR`, `S`) have a fixed blade angle, ordinary XY sewing produces different stitch slants when traveling `+X` vs. `+Y`! Rotating-head machines rotate the needle bar and hook synchronously with the path tangent vector $\mathbf{T}(s)$—meaning exporting tangent angles alongside `(x, y)` coordinates guarantees `100%` uniform `LR` slant around `360°` curves!

---

*Previous Volume:* [Volume 1 — Sewing Threads](./01-sewing-threads-materials-sizes-and-physics.md) · *Next Volume:* [Volume 3 — Leather Lacing Materials (Natural, Synthetic & Stainless Steel)](./03-leather-lacing-materials-types-and-engineering.md) · [Back to Master Index](./README.md)
