# Volume 6 — 2-Layer Hybrid Construction: Full-Grain + Top-Grain (Corrected, Embossed & Chrome-Tan)

> **Part of:** [SJ Cad Leather Knowledge Base](./README.md)
> **Scope:** Asymmetric 2-layer construction pairing **Full-Grain (`FG`)** with **Top-Grain (`TG`)** (snuffed/corrected, embossed, pigmented, milled chrome-tan, or split-leveled veg-retan); bimetallic-strip warp physics & dissimilar-modulus neutral-axis mathematics; the **4 professional edge-finishing pipelines** resolving veg/chrome burnish conflicts; adhesive & oil/pigment migration barriers; puncture/hole-strength mechanics; ply-creep prevention on **Cobra Class 4** & hand stitching; and SJ Cad hybrid-laminate validation architecture.
> **SJ Cad Integration:** Feeds `@sjcad/leather` (`hide-library.ts` `LeatherGrainClass = 'full-grain' | 'top-grain'`, `laminated-layers.ts`, `skiving-and-hardware.ts`, `belt-template.ts`, `wallet-template.ts`) and `@sjcad/interchange` operation layers.

---

## Table of Contents

1. [Strategic Roles of 2-Layer Full-Grain + Top-Grain Hybrids](#1-strategic-roles-of-2-layer-full-grain--top-grain-hybrids)
2. [The Two Canonical Hybrid Architectures (FG-Outer vs. TG-Outer)](#2-the-two-canonical-hybrid-architectures-fg-outer-vs-tg-outer)
3. [Asymmetric Mechanics: Dissimilar-Modulus Neutral Axis & Bimetallic Curl Physics](#3-asymmetric-mechanics-dissimilar-modulus-neutral-axis--bimetallic-curl-physics)
4. [The Edge-Finishing Conflict & 4 Master Resolution Methods](#4-the-edge-finishing-conflict--4-master-resolution-methods)
5. [Adhesive Bonding, Pigment Adhesion & Oil/Dye Migration Control](#5-adhesive-bonding-pigment-adhesion--oildye-migration-control)
6. [Skiving, Hardware Hole Strength & Tear-Out Engineering](#6-skiving-hardware-hole-strength--tear-out-engineering)
7. [Stitching Mixed-Temper Plies: Eliminating Ply Creep & Knot Pull-Through](#7-stitching-mixed-temper-plies-eliminating-ply-creep--knot-pull-through)
8. [Comprehensive Material Pairing Matrix (`FG + TG`)](#8-comprehensive-material-pairing-matrix-fg--tg)
9. [Failure-Mode Diagnostics & Remedies](#9-failure-mode-diagnostics--remedies)
10. [SJ Cad Parametric Hybrid-Laminate CAD/DFM Specification](#10-sj-cad-parametric-hybrid-laminate-caddfm-specification)

---

## 1. Strategic Roles of 2-Layer Full-Grain + Top-Grain Hybrids

While Volume 5 covers symmetric heirloom **Full-Grain + Full-Grain**, many of the world's most refined luxury goods and high-volume commercial products intentionally pair a **Full-Grain** ply with a **Top-Grain** (lightly buffed/snuffed, uniform pigment-finished, heat-embossed, or supple chrome/combo-tanned) ply.

When engineered deliberately — rather than as a cost-cutting shortcut — a `FG + TG` hybrid achieves properties neither layer delivers alone:
1. **Structural Skeleton + Flawless Cosmetic Surface:** Embossed dress grains (*Saffiano*, *Epsom*, *Taiga*, *alligator-embossed top-grain*), velvety **nubuck** (top-grain buffed to micro-nap), or ultra-uniform pigmented dress calf can be backed by a load-bearing full-grain veg-tan bend so the product looks immaculate while retaining heirloom zero-stretch belt/bag integrity.
2. **Rugged Heritage Face + Precision Technical Comfort Liner:** A thick, character-rich full-grain exterior (`Horween Chromexcel`, `Wickett & Craig Bridle`, `Baker Oak Bark`) paired with a precision-split (`±0.2 mm`) top-grain liner (`WYNY Veg-Retan Top-Grain`, `Zermatt` treated calf, corrected smooth dress lining calf, or pigmented goat) delivers **zero dye crocking onto white dress shirts**, **sweat/salt barrier**, **consistent factory thickness**, and **effortless slide** through belt loops or watch-strap keepers.
3. **Predictable Production Yield (`L-04`):** Top-grain hides have minor natural range scars buffed out before finishing, raising usable cutting yield from `~65–72%` (uncorrected full-grain) to `~80–88%` on interior panels and linings where subtle visual uniformity matters most.

---

## 2. The Two Canonical Hybrid Architectures (FG-Outer vs. TG-Outer)

```mermaid
flowchart LR
    subgraph ARCH_A["Architecture A: FG Face + TG Liner (Load-Bearing Exterior)"]
        direction TB
        A1["Exterior: Full-Grain Veg-Tan / Veg-Retan (5-8 oz, Primary Tensile + Patina)"]
        A2["Bond Plane: Flexible Contact Cement + Perimeter Stitch"]
        A3["Interior: Top-Grain Split / Pigmented / Chrome-Calf (2-4 oz, Smooth Glide & Colorfast)"]
        A1 --- A2 --- A3
    end

    subgraph ARCH_B["Architecture B: TG Face + FG Backing (Cosmetic Exterior + Structural Spine)"]
        direction TB
        B1["Exterior: Embossed / Saffiano / Nubuck / Corrected TG (2-4 oz, Uniform Aesthetic)"]
        B2["Bond Plane: Full-Area Contact Cement + Perimeter Stitch"]
        B3["Interior: Full-Grain Veg-Tan Bend / Horsebutt (5-8 oz, Carries 80-90% Tensile Load)"]
        B1 --- B2 --- B3
    end
```

### Architectural Comparison

| Design Criterion | Architecture A: **Full-Grain Face + Top-Grain Liner** | Architecture B: **Top-Grain Face + Full-Grain Structural Back** |
| :--- | :--- | :--- |
| **Primary Tensile Load Carrier** | Exterior Full-Grain (`70–85%` of load) | Interior Full-Grain Backing (`75–90%` of load) |
| **Patina & Aging Character** | Deep organic exterior patina; pristine clean interior | Uniform scratch/stain-resistant exterior (e.g., *Epsom*/Saffiano/corrected dress); warm honey veg-tan interior patina |
| **Critical Mechanical Hazard** | Inner soft TG liner buckling on tight bends; mixed-tannage edge-burnishing failure; wax bleed staining light liner | Exterior pigmented/embossed TG cracking across tight `180°` chape folds or spiderwebbing around punched belt holes |
| **Typical Flagship Products** | Everyday/dress bridle belts lined with WYNY top-grain or sweat-proof calf; CXL watch straps; rugged totes with uniform smooth interiors | Luxury embossed dress belts (Saffiano/Epsom/croc-print over veg bridle); nubuck watch straps; structured luxury briefcases & wallets |

---

## 3. Asymmetric Mechanics: Dissimilar-Modulus Neutral Axis & Bimetallic Curl Physics

In a symmetric `FG + FG` stack of matched tannage, both plies share nearly the same elastic modulus ($E_1 \approx E_2$), so the bending neutral axis sits cleanly at the geometric midpoint ($k \approx 0.50$).

In a **hybrid `FG + TG` stack**, the moduli can differ by **`2× to 6×`**! For example:
- Firm pit-tanned **Full-Grain Veg-Tan Bridle**: $E_{\text{veg,FG}} \approx 40\text{–}90\text{ MPa}$
- Supple milled **Top-Grain Chrome-Tan Calf / Split Retan**: $E_{\text{chrome,TG}} \approx 8\text{–}20\text{ MPa}$

### 3.1 Exact Dissimilar-Modulus Neutral-Axis Formula (Composite Beam Theory)

Measure coordinate $y = 0$ at the **bottom (inner-bend) surface** of Ply 1 (thickness $t_1$, modulus $E_1$) stacked beneath Ply 2 (thickness $t_2$, modulus $E_2$), with total thickness $T = t_1 + t_2$. The true elastic neutral axis sits at height $y_{\text{NA}}$:

$$y_{\text{NA}} = \frac{E_1 t_1 \left(\frac{t_1}{2}\right) + E_2 t_2 \left(t_1 + \frac{t_2}{2}\right)}{E_1 t_1 + E_2 t_2}$$

And the dimensionless **composite neutral-axis factor** $k_{\text{eff}}$ (used directly in SJ Cad bend/gusset/curve equations) is:

$$k_{\text{eff}} = \frac{y_{\text{NA}}}{t_1 + t_2}$$

#### Worked Shop Example (Why Neutral-Axis Shift Matters in CAD!)
Consider a **`3.6 mm` dress belt** (`Architecture A`) with:
- Outer Face (Ply 2): `2.4 mm` (`6 oz`) firm Full-Grain Veg-Tan Bridle ($E_2 = 60\text{ MPa}$)
- Inner Liner (Ply 1): `1.2 mm` (`3 oz`) supple Top-Grain Chrome Calf ($E_1 = 15\text{ MPa}$)

Computing $y_{\text{NA}}$:
$$y_{\text{NA}} = \frac{15(1.2)(0.6) + 60(2.4)(1.2 + 1.2)}{15(1.2) + 60(2.4)} = \frac{10.8 + 345.6}{18 + 144} = \frac{356.4}{162} = 2.20\text{ mm}$$
$$k_{\text{eff}} = \frac{2.20}{3.60} = \mathbf{0.611} \quad (\text{vs. } 0.500\text{ geometric center!})$$

**Physical & CAD Consequence:**
1. The neutral axis shifts **`+0.40 mm` outward** into the stiffer Full-Grain face!
2. When wrapped around the waist (`R_i = 145 mm`) or folded around a buckle (`R_i = 4 mm`), the inner soft Top-Grain liner sits **`2.20 mm` away** from the neutral axis (instead of `1.80 mm`), experiencing **`22%` HIGHER compressive buckling strain** than a symmetric formula predicts!
3. Conversely, in **Architecture B** (thin supple Top-Grain Face over thick stiff Full-Grain Back), the neutral axis shifts *inward* toward the Full-Grain back ($k_{\text{eff}} \approx 0.36\text{–}0.42$), subjecting the outer pigmented Top-Grain finish to **elevated tensile stretch** — explaining why thin coated Top-Grain faces crack on tight folds unless pre-skived or generously radiused!

### 3.2 The "Bimetallic Strip" Warping Effect (Humidity, Heat & Tension)

Just as brass bonded to steel curls when heated, bonding a **hydrophilic, firm Veg-Tan Full-Grain** to a **hydrophobic, stretchy Chrome-Tan Top-Grain** creates a **hygroscopic bimetallic strip**:
- **During Drying After Gluing:** Water-based adhesives dampen the veg-tan corium (causing temporary `0.3–0.8%` swelling) while barely swelling a chrome-tan top-grain. As the veg-tan dries and shrinks back, the panel **cups toward the veg-tan side**!
- **During Tensioned Glue-Up:** If you accidentally stretch a supple top-grain liner by even `1.5%` while rolling it onto a rigid full-grain belt blank, elastic rebound immediately pulls the belt into an aggressive permanent curl toward the liner side!

**Four Golden Rules to Eliminate Hybrid Bimetallic Warping:**
1. **Zero-Tension Liner Laydown:** Always lay the *stiffer* Full-Grain ply flat (or over the target curved mandrel) and drape the *softer* Top-Grain ply onto it **completely relaxed (zero pulling)** from the center outward.
2. **Match Tannage Where Possible:** Pairing Full-Grain Veg-Tan with **Veg-Retan Top-Grain** (such as the owner's stocked **WYNY Veg-Retan Top-Grain**, `OWNER-INPUTS.md` §3.1) narrows both modulus and moisture-expansion ratios dramatically compared to pure chrome-tan!
3. **Prefer Solvent Cement on Mixed Veg/Chrome:** Low-water polychloroprene or PU cement prevents water-induced veg-tan swelling during cure.
4. **Weight-Press Flat (or On-Form) Through Full Cure:** Consolidate under uniform roller pressure and keep weighted/clamped until solvent/moisture equilibrates (`4–12 h` on large bag panels).

---

## 4. The Edge-Finishing Conflict & 4 Master Resolution Methods

> [!CAUTION]
> **The #1 Craft & Production Failure in `FG + TG` Hybrids:** Attempting to water/Tokonole **burnish** an exposed raw edge where one ply is **Vegetable-Tanned Full-Grain** and the other is **Chrome-Tanned or Heavily Pigmented Top-Grain** ALWAYS produces an amateur, ragged, two-texture seam. The veg-tan half glazes hard and compresses inward while the chrome/corrected half stays spongy, fibrous, and fuzzy!

### 4.1 Tannage-Combination Edge Compatibility Matrix

| Face Tannage & Grade | Liner Tannage & Grade | Traditional Burnish (`Water / Tokonole`) | Multi-Coat Heat-Ironed Edge Paint | Turned Edge (*Rembordé*) | Recessed Step-Liner / French Binding |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Veg-Tan FG** | **Veg-Tan / Veg-Retan TG** (e.g., WYNY) | **PASS** *(slight sheen variance; wax/dye evens out)* | **EXCELLENT** | **EXCELLENT** | **EXCELLENT** |
| **Veg-Retan FG** (e.g., Horween CXL) | **Veg-Retan TG** | **PASS** *(use Tokonole + beeswax; high friction)* | **EXCELLENT** *(deglaze wax edge first!)* | **EXCELLENT** | **EXCELLENT** |
| **Veg-Tan FG** | **Chrome-Tan TG** (Box/Zermatt/Pigmented) | **FAIL (DO NOT BURNISH)** | **GOLD STANDARD** | **GOLD STANDARD** | **EXCELLENT** |
| **Chrome-Tan Embossed TG** (Epsom/Saffiano) | **Veg-Tan FG Backing** | **FAIL (DO NOT BURNISH)** | **GOLD STANDARD** | **GOLD STANDARD** | **EXCELLENT** |
| **Nubuck TG** | **Veg-Tan or Chrome FG** | **FAIL** *(slicker ruins nap)* | **EXCELLENT** *(mask nap carefully)* | **GOLD STANDARD** | **EXCELLENT** |

### 4.2 The 4 Master Edge Architectures for Hybrid `FG + TG` Goods

```mermaid
flowchart TD
    HYB["2-Layer Hybrid Edge (FG + TG Mixed Tannage)"] --> M1["1. Multi-Coat Edge Paint (Coupe Franche)<br/>Flush-trim -> Sand 320 -> Dense Base Primer -> Heat-Iron (130-160°C) -> Sand 600 -> 2-3 Flexible Color Coats -> Wax Buff"]
    HYB --> M2["2. Turned / Folded Edge (Rembordé)<br/>Skive FG or TG outer edge to 0.45-0.55 mm -> Fold 180° over recessed inner ply -> Zero raw mixed edge exposed!"]
    HYB --> M3["3. Recessed Step-Liner (Lipped Edge)<br/>Inset TG liner 1.5-2.0 mm inside beveled/feathered FG perimeter -> Outer FG bevel hides liner seam completely!"]
    HYB --> M4["4. French Edge Binding (Bordé)<br/>Wrap 0.5-0.6 mm skived leather/textile binding strip over raw sandwich edge -> Stitch through all 3 layers!"]
```

1. **Method 1 — Luxury Heat-Creased Italian Edge Paint (*Teinture de Tranche*):**
   - **Flush Trim & Sand:** Trim overcut flush (`90°` square) and sand smooth (`240 -> 320 grit`) with zero edge fuzz; apply only a light `#0` or `#1` bevel (heavy beveling makes thick paint prone to chipping).
   - **High-Build Base Primer (*Apprêt / Dense Basecoat*):** Apply a flexible acrylic filler primer (e.g., Giardini Dense Basecoat, Fenice Neutral Base, Vernis 600) to bridge the microscopic pore/density difference between the firm veg-tan ply and softer chrome-tan ply.
   - **Thermal Leveling (*Fileteuse*):** Once dry, run a smooth heated brass iron (`130–160 °C`, e.g., Regad `F2`/`FN2`) lightly along the edge — heat melts and fuses the acrylic resin deep into both veg and chrome fibers simultaneously, eliminating delamination!
   - **Color Coats & Seal:** Sand smoothly (`400 -> 600 -> 800 grit`), apply `2–3` thin flexible color coats (heat-ironing between coats on dress belts/watch straps), finish with matte/satin topcoat + paraffin wax buff.
2. **Method 2 — Turned / Folded Edge (*Rembordé*):**
   - Completely conceals the mixed-tannage interface. Skive the **outer face** perimeter to `0.45–0.55 mm` (`6–8 mm` turn allowance), fold `180°` onto the flesh side, and drop the **top-grain liner** neatly inside the folded frame (typically stopping `1.0–1.5 mm` inset from the outer folded edge, or flush-skived under the stitch line).
   - **CAD Note:** Requires a **dual-pattern offset**: Outer Face = `netContour + turnAllowanceMm`, Inner Liner = `netContour - linerInsetMm`!
3. **Method 3 — Recessed Step-Liner (Feathered Lip Edge):**
   - Ideal on thick `9–11 oz` veg-tan full-grain belts/holsters paired with a thin `2 oz` top-grain suede/calf liner where the maker *still wants a 100% burnished veg-tan edge*!
   - Cut the top-grain liner `1.5–2.0 mm` smaller than the net full-grain contour (`inset`), feather-skive its perimeter to `0.3 mm`, stitch right through the feathered overlap margin (`3.5–4.0 mm` from outer edge), and burnish the exposed full-grain outer lip!
4. **Method 4 — French Binding (*Bordé*):**
   - Common on structured bags (`LG-3`) and luxury folders: wrap a `18–22 mm` wide strip of `0.5–0.6 mm` skived matching leather around the raw mixed edge, folding both edges under (double-folded binding) or raw-trimmed on the hidden interior side, then stitch cleanly `1.5–2.0 mm` from the binding fold.

---

## 5. Adhesive Bonding, Pigment Adhesion & Oil/Dye Migration Control

### 5.1 Bonding Risks Unique to Corrected / Pigmented Top-Grain

Top-grain leathers often feature sprayed **acrylic, nitrocellulose, or polyurethane (PU) pigment coats** on the grain side, and sometimes resin-filled split backs on the flesh side:
- **Never Bond to Un-Roughed Pigmented Grain:** If a pocket or folded tab glues onto a top-grain face, adhesive sticks *only to the thin paint coat*, which peels clean off the leather corium under modest load! Always **chemically strip or mechanically abrade** the exact concealed glue zone (`120 grit` / roughing tool) stopping `1.5 mm` shy of the visible stitch line.
- **Sanded / Sealed Flesh Backs:** Some factory-split top-grain liners have a smooth resin-glued flesh back to prevent shedding. Lightly break the resin glaze with `100–120 grit` sandpaper before applying contact cement so the adhesive interlocks mechanically.

### 5.2 Oil, Wax & Dye Migration Prevention

| Contaminant Source | Victim Layer | Symptom | Engineering Mitigation |
| :--- | :--- | :--- | :--- |
| **Hot-stuffed FG** (`Chromexcel`, `Dublin`, `Bridle`) | Light beige / white / pastel **Top-Grain Liner** | Yellow-brown greasy blotches bleed right through thin (`< 1.2 mm`) light liners within days! | Insert an ultra-thin **`0.15–0.20 mm` Velodon / non-woven barrier interlining** (upgrading to a 3-layer stack, see Vol. 7), OR pair hot-stuffed hides only with mid-to-dark liners (`tan`, `chestnut`, `brown`, `black`). |
| **Heavy surface-dyed dark TG** | Light clothing / skin | Dye crocking onto dress shirts or wrists under sweat. | Specify **drum-dyed aniline/semi-aniline** or **sealed sweat-proof calf (`Zermatt`)** for all skin/clothing contact liners; apply acrylic/wax finisher (`Resolene` / `Tan-Kote`) and buff cleanly. |
| **High-tannin unbuffered Veg-Tan FG** | Metallic hardware / light chrome liner | Green verdigris on brass (with fatty acids) or dark tannin tide-marks along wet stitch holes. | Keep moisture low during assembly; use low-free-acid bridle/veg-tan; apply thin beeswax seal around hardware holes. |

---

## 6. Skiving, Hardware Hole Strength & Tear-Out Engineering

### 6.1 Skiving Corrected / Embossed Top-Grain Without Ruining the Surface

Because top-grain leather has had its topmost papillary layer lightly buffed and coated with pigment/embossing, its **structural margin before "punch-through" is thinner than full-grain**:
- **Minimum Safe Skive Thickness for Top-Grain:** Never skive corrected/embossed top-grain thinner than **`0.45–0.55 mm`** (compared to `0.25–0.35 mm` achievable on dense full-grain calf/goat). Going thinner removes the last remaining corium anchors beneath the pigment film, causing the surface to crack, stretch irreversibly, or tear along stitch lines!
- **Bell Skiver Feed-Roller Warning:** Knurled steel feed rollers on bell skivers (*Fortuna* / *Cobra NP-10*) permanently crush embossed grains (`Epsom`, `Saffiano`, `Alligator-print`) and polish bald streaks into **nubuck**! Always swap to a **smooth rubber/urethane feed roller** or **silicone-coated presser foot** when skiving cosmetic top-grain faces.
- **Asymmetric Skiving Distribution:** When thinning a hybrid belt chape (`FG + TG`) for a `180°` buckle fold, remove **`70%` of the excess thickness from the thick Full-Grain ply** and only **`30%` from the thinner Top-Grain ply**, preserving the top-grain's integrity around the bend.

### 6.2 Hole-Punching & Tear-Out Rules on Hybrid Stacks

1. **Punch Direction Matters (Architecture B — Embossed/Pigmented TG Face):**
   - Always punch **FROM the coated Top-Grain face DOWN into the Full-Grain backing** using a **mirror-polished, razor-sharp hollow punch** (or forged side-bevel clicker die) over a solid poly/poundo cutting board.
   - Punching from the back upward pushes the brittle pigment coating outward in tension, causing ugly **cratered chips / halo cracking** around every sizing hole!
2. **Minimum Hole-to-Edge & Hole-to-Stitch Rules:**
   - Because top-grain has slightly lower surface tear resistance than unbuffed full-grain, rely on the **full-grain ply** to meet minimum bearing thickness (`>= 2.0 mm` FG for belts, `>= 1.2 mm` FG for heavy snaps/rivets).
   - On `Architecture B` (thin TG face over thin TG liner — *anti-pattern*), snaps and rivets pull out rapidly; ALWAYS reinforce snaps, Sam Browne studs, and bag hardware with a **`1.2–1.6 mm` Full-Grain or `Salpa` washer backer** (`Ø18–24 mm`).

---

## 7. Stitching Mixed-Temper Plies: Eliminating Ply Creep & Knot Pull-Through

Sewing a firm, rigid `6 oz` full-grain veg-tan layer bonded to a soft, stretchy `2.5 oz` chrome-tan top-grain layer exposes two classic sewing failures:

### 7.1 Ply Creep (Differential Feed Shift)
On a standard drop-feed (bottom-feed-only) sewing machine, the bottom feed dogs grip and pull the lower ply faster than the static presser foot slides over the upper ply, causing the soft top-grain ply to ripple or come out `5–10 mm` longer at the end of a `1,100 mm` belt!
- **Machine Solution (`Cobra Class 4`):** Compound/triple walking-foot feed grips top and bottom plies synchronously. Always place the **softer, stretchier Top-Grain ply ON TOP** (if smooth non-marring feet are fitted) OR bond full-area with high-tack contact cement before sewing so the adhesive carries all feed shear.
- **Presser Foot Pressure:** Reduce top presser-foot spring tension to the **minimum pressure needed for clean stitch lifting** — excessive foot drag stretches soft top-grain and embosses permanent railroad-track marks into smooth calf/nubuck!

### 7.2 Lock-Knot Placement & Needle Selection in Mixed Densities

```mermaid
flowchart TD
    subgraph KNOT["Balanced Lock-Knot Placement in Hybrid FG + TG Stack"]
        TOP["Top Face (e.g., Soft 1.4 mm TG Calf)"]
        GLUE["Adhesive Interface"]
        BOT["Bottom Ply (e.g., Firm 2.8 mm FG Veg-Tan)"]
        NOTE["Target Lock Knot: Seated 0.3-0.5 mm INSIDE the firmer FG ply (never peeking into thin soft TG face!)"]
    end
    TOP --- GLUE --- BOT
    GLUE -.-> NOTE
```

| Sewing Parameter | Hybrid Guideline (`FG + TG`) | Why It Prevents Defects |
| :--- | :--- | :--- |
| **Needle Point Profile** | **`LR` (45° Reverse Twist)** for belts/bags; **`LL` (45° Twist)** for ultra-soft chrome TG curves | Avoid wide **`D`** triangular blades on thin pigmented top-grain — wide slits can link up ("postage-stamp perforation tear-out") if `SPI > 7`! |
| **Maximum Safe SPI on Thin TG** | `<= 8–9 SPI` (`>= 2.8 mm` pitch) on `1.2–1.5 mm` corrected TG; `<= 6–7 SPI` on belts | Overcrowding holes in snuffed/buffed leather drastically reduces seam tensile strength because the strong intact papillary grain was buffed thinner. |
| **Thread Sizing (Cobra Class 4)** | Match thread size to the **thinner/softer ply's visual ceiling**, not just total thickness (e.g., `#138` or `#207` rather than `#346` on dress hybrids) | Oversized `#346` thread looks bulky on fine top-grain dress calf and requires a `#26` needle whose huge hole rips soft liner edges. |
| **Tension Balancing** | Slightly increase bobbin tension (or step bobbin one size smaller, e.g., `#207` top / `#138` bobbin) | Pulls the lock knot cleanly inside the denser Full-Grain ply rather than letting it poke through a thin soft Top-Grain face. |

---

## 8. Comprehensive Material Pairing Matrix (`FG + TG`)

| Product & Design Goal | Face Layer | Liner / Backing Layer | Recommended Thickness (`F / L`) | Edge Strategy | Key Watch-Out |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Owner Production Dress Belt (`WYNY` Hybrid)** | Horween Veg-Retan FG or W&C Bridle FG | **WYNY Veg-Retan Top-Grain** (split `±0.2 mm`) | `5 oz` (`2.0 mm`) / `4 oz` (`1.6 mm`) | Burnish (Tokonole + wax) OR Edge Paint | Match grain `0°/0°`; test edge burnish on offcut first; deglaze if face is CXL. |
| **Luxury French Dress Belt (Hermès / Montblanc Style)** | Embossed Top-Grain Calf (*Epsom* / *Saffiano*) | **Full-Grain Zermatt** or **Veg-Tan Bridle Calf** | `3.5 oz` (`1.4 mm`) / `5 oz` (`2.0 mm`) | Multi-coat heat-ironed Edge Paint | Neutral axis shifts inward -> do not fold embossed face tighter than `R = 3 mm`; punch from TG face down! |
| **Nubuck Luxury Watch Strap (`LG-5`)** | Buffed Top-Grain **Nubuck** | **Full-Grain Zermatt** sweat-proof calf | `3 oz` (`1.2 mm`) / `2.5 oz` (`1.0 mm`) | Edge Paint (masked carefully) or *Rembordé* | Mandatory curved mandrel glue-up (`R = 30–35 mm`); use rubber roller on bell skiver! |
| **Soft-Lined Structured Briefcase (`LG-3`)** | Full-Grain English Bridle / Tasman Veg-Tan | Pigmented Top-Grain Goat / Smooth Calf | `5 oz` (`2.0 mm`) / `2.5 oz` (`1.0 mm`) | Edge Paint or French Binding (*Bordé*) | Cross-ply `0°/90°` for flat rigid walls; zero tension on liner during glue-up to avoid curl. |
| **Slim Color-Pop Bifold Wallet (`LG-2`)** | Full-Grain Buttero / Horween Shell | Bright-dyed Top-Grain Corrected Calf / Pigskin | `3 oz` (`1.2 mm`) / `1.5 oz` (`0.6 mm`) | Edge Paint or *Rembordé* folded outer | Never skive TG liner below `0.45 mm`; add `+8–10 mm` outer fold differential length. |

---

## 9. Failure-Mode Diagnostics & Remedies

| Failure Symptom | Root Physical Cause | Prevention / Design Fix |
| :--- | :--- | :--- |
| **Fuzzy, stepped, un-burnishable edge seam** | Mixed veg-tan + chrome-tan edge slickered with water/Tokonole. | Switch to heat-ironed multi-coat Italian edge paint, *rembordé* folded edge, recessed step-liner, or French binding. |
| **Finished panel curls sharply toward one face** | Bimetallic moisture/tension mismatch (stretched soft TG liner or wet water-glue swelling veg-tan FG). | Lay soft TG liner at zero tension; switch to solvent/PU cement; match veg-retan tannages where possible. |
| **Pigment cracking / crazing along belt fold or sizing holes** | Coated/embossed TG on outer bend radius exceeds tensile elongation limit or punched from back upward. | Keep TG on *inside* (Architecture A), or skive bend cleanly, enlarge bend radius, and always punch from coated face downward. |
| **Dark oil halo staining pale top-grain liner** | Wax/tallow migrating out of hot-stuffed face (`CXL`/`Bridle`) into thin porous liner. | Add `0.20 mm` Velodon barrier interlining (Vol. 7) or switch to darker/sealed liner. |
| **Card slot or strap pocket peels away with paint attached** | Contact cement applied directly over un-roughed pigmented top-grain finish. | Mechanically abrade (`120 grit`) concealed bond strip `1.5 mm` inside stitch line + stitch through all plies. |

---

## 10. SJ Cad Parametric Hybrid-Laminate CAD/DFM Specification

To make SJ Cad the first CAD platform that **understands real tannage and grain-grade physics**, `@sjcad/leather` should pair `HideMaterialProfile` (`hide-library.ts`) with an automated **Hybrid Compatibility & Asymmetric Mechanics Engine**:

```typescript
/** Extended material-physics attributes powering asymmetric 2-ply CAD solvers. */
export interface HybridLayerPhysicsMeta {
  readonly grain: 'full-grain' | 'top-grain' | 'split-suede';
  readonly tannage: 'veg-tan' | 'veg-retan' | 'chrome-tan' | 'aldehyde-free';
  readonly surfaceFinish: 'aniline' | 'semi-aniline' | 'pigmented-coated' | 'embossed' | 'nubuck' | 'hot-stuffed-waxy';
  /** Relative stiffness proxy (MPa, owner-calibratable or class default for neutral-axis k_eff). */
  readonly elasticModulusMpa: number;
  /** Minimum safe skive thickness floor in mm (e.g., 0.30 mm FG calf, 0.50 mm coated TG). */
  readonly minSafeSkiveThicknessMm: number;
  readonly burnishable: boolean;
}

export type HybridEdgeStrategy =
  | 'raw-burnish'
  | 'edge-paint-multi-coat'
  | 'remborde-turned'
  | 'recessed-step-liner'
  | 'french-binding';
```

### Mandatory Automated CAD Rules Derived from Volume 6
1. **Dissimilar-Modulus Neutral-Axis Calculator:** Automatically replaces static `k = 0.50` with exact $k_{\text{eff}} = y_{\text{NA}} / (t_1 + t_2)$ whenever two plies have different tannage/temper classes — automatically tightening curved-lamination warnings when $k_{\text{eff}} > 0.56$ (high inner compression) or flagging outer-crack risk when $k_{\text{eff}} < 0.44$ with `pigmented-coated`/`embossed` faces!
2. **Edge-Finish Policy Gate (`EdgeFinishCompatibilityValidator`):** If the user selects `raw-burnish` on any stack containing a `chrome-tan` or `nubuck` ply, SJ Cad emits an actionable DFM warning recommending `edge-paint-multi-coat`, `remborde-turned`, or `recessed-step-liner` (and for `recessed-step-liner`, automatically generates the `-1.5 to -2.0 mm` inset liner contour + feathered perimeter skive zone!).
3. **Skive Floor Safety Interlock:** Blocks or warns whenever a `SkivingZone.targetEdgeThicknessMm` drops below `minSafeSkiveThicknessMm` (`0.45–0.55 mm` on coated/embossed top-grain).
4. **Oil-Migration & Punch-Direction Shop Notes:** Automatically tags the CAM/Shop Traveller with `"PUNCH FROM TOP-GRAIN FACE DOWN"` on Architecture B stacks and `"WAX-MIGRATION WARNING — ADD VELODON BARRIER OR DARK LINER"` when a `hot-stuffed-waxy` face meets a light-colored thin liner.

---

*Previous Volume:* [Volume 5 — 2-Layer Full-Grain + Full-Grain Construction](./05-two-layer-full-grain-construction.md) · *Next Volume:* [Volume 7 — 3-Layer Construction, Cores, Stiffeners & Padding](./07-three-layer-construction-and-cores.md) · [Back to Master Index](./README.md)
