# Volume 3 — Complete Leather Belt Sizing, Geometry & Global Standards

> **Part of:** [SJ Cad Leather Knowledge Base](./README.md)
> **Scope:** Complete belt anatomy, the 4 industry measurement datums & brand discrepancies, exact parametric belt-length equations, neutral-axis thickness & stretch compensation math, global Men's / Women's / Youth / Big & Tall conversion matrices (US / EU / UK / JP / Alpha), vanity-sizing physics, width & buckle clearances, hole/slot/tip engineering, specialty systems (IWB/OWB gun belts, Sam Browne duty rigs, Western/Ranger tapered billets, H-buckle/plaque, ratchet tracks, contoured curved belts), verified brand-by-brand rules, and customer/bench/CAD SOPs.
> **SJ Cad Integration:** Canonical companion to `packages/leather/src/patterns/belt-template.ts` (`OR-09`, `OR-10`, `LG-1`), `belt-3d-builder.ts`, `buckle-3d-builder.ts`, `OWNER-INPUTS.md` §3.2, `REFERENCE-SPECS.md` §1, and `R14` §5.

---

## Table of Contents

1. [Belt Anatomy & Coordinate System](#1-belt-anatomy--coordinate-system)
2. [The Four Industry Measurement Datums (Why Brands Disagree)](#2-the-four-industry-measurement-datums-why-brands-disagree)
3. [Exact Parametric Belt Engineering Equations](#3-exact-parametric-belt-engineering-equations)
4. [Global Belt Sizing Matrices (Men's, Women's, Youth, Big & Tall)](#4-global-belt-sizing-matrices-mens-womens-youth-big--tall)
5. [Vanity Sizing vs. True Waist vs. The "+2 Inch Rule"](#5-vanity-sizing-vs-true-waist-vs-the-2-inch-rule)
6. [Belt Width Classes, Trouser Loops & Buckle Clearances](#6-belt-width-classes-trouser-loops--buckle-clearances)
7. [Hole Counts, Pitches, Punch Geometries & Tip Profiles](#7-hole-counts-pitches-punch-geometries--tip-profiles)
8. [Specialty & Technical Belt Sizing Systems](#8-specialty--technical-belt-sizing-systems)
9. [Brand-by-Brand Verified Sizing & Datum Matrix](#9-brand-by-brand-verified-sizing--datum-matrix)
10. [Standard Operating Procedures (Customer, Bench & SJ Cad)](#10-standard-operating-procedures-customer-bench--sj-cad)

---

## 1. Belt Anatomy & Coordinate System

Every parametric belt strap in SJ Cad (`belt-template.ts`) is anchored along a single flat-pattern **X-axis** from the skived chape tail (`x = 0`) to the extreme strap tip (`x = L`).

```mermaid
flowchart LR
    X0["x = 0 (Skived Chape Tail)"] -- "F = Buckle-Fold Allowance (50.8 mm US / 50 mm EU)" --> XF["x = F (Buckle Fold & Oblong Prong Slot)"]
    XF -- "Fasteners & Fixed Keeper (~15-30 mm)" --> BODY["Main Strap Body (0° Backbone Grain)"]
    BODY -- "S = Measured Belt Size (Fold -> Center Hole)" --> XC["x = F + S (CENTER / REFERENCE HOLE: #3 of 5 or #4 of 7)"]
    XC -- "Adjustment Span A = (n-1)*p (Symmetric +/- around Center)" --> LAST["Outer Sizing Hole (x = F + S + A/2)"]
    LAST -- "Tail Clearance" --> XT["x = L = F + S + T (Belt Tip: English Point / Round / Trapezoid)"]
```

### Core Belt Component Terms

| Component | Synonyms | Structural Role |
| :--- | :--- | :--- |
| **Chape (Turnback / Buckle Tab)** | *Billet end*, *enchapure* | Folded end (`length = F`) wrapping around the buckle bar, skived on the flesh side and secured by stitching, rivets, or Chicago screws. |
| **Buckle Fold (`x = F`)** | *Inner buckle fold*, *leather start* | The exact apex where the strap wraps 180° around the buckle's heel bar or center bar. **Canonical measurement datum (`D1`).** |
| **Oblong Prong Slot** | *Buckle slot*, *tongue slot* | Oval slot punched symmetrically across `x = F` (`~4.5 × 22 mm` or `3/16" × 1"`) allowing the buckle prong to hinge freely through the folded chape. |
| **Fixed Keeper** | *Passant fixe* | Leather loop trapped permanently inside the stitched chape fold (`~15–20 mm` past fold) or between twin Chicago screws/rivets (`~25–30 mm` past fold). |
| **Floating Keeper** | *Running loop*, *passant coulissant* | Free-sliding leather loop holding long belt tails neatly against the strap. |
| **Billet / Sizing Zone** | *Hole end*, *tongue end* | End of the strap containing the adjustment holes; on a **Ranger/Western** belt, the billet is a separate narrower strap stitched onto the main body. |
| **Center (Reference) Hole** | *Middle hole* (`#3` of 5, `#4` of 7) | Target engagement hole defining the belt's nominal size `S`. Leaves symmetric room to cinch tighter (weight loss / light trousers) or let out (heavy denim / winter layers / holster). |
| **Tip (Tail / Point)** | *Belt point* | Shaped distal end extending distance `T` past the center hole so the tip slides cleanly through the keeper and first trouser belt loop without dangling. |

---

## 2. The Four Industry Measurement Datums (Why Brands Disagree)

> [!CAUTION]
> **The #1 Cause of Wrong Belt Sizes Worldwide:** Not every brand measures from the same zero point! A belt labeled `"90 cm"` can differ by **`25–75 mm` (`1–3 inches`)** in actual worn fit depending on which of the **4 industry datums** the maker uses.

```mermaid
flowchart LR
    D3["Datum D3: Outer Leading Edge of Buckle Frame (Gucci Double G, Ferragamo Gancini, Berluti, Meermin)"]
    D2["Datum D2: Tip of Buckle Prong (Some bespoke/French houses)"]
    D1["Datum D1: Inner Buckle Fold / Pin Bar (CANONICAL MAKER & SJ CAD STANDARD: Hermès, LV, Ashland, Hanks, Tanner Goods)"]
    D4["Datum D4: Rear Plaque Stud / Peg (Hermès H-Belt / Western Trophy Hook)"]
    CH["TARGET: Center Sizing Hole (Hole #3 of 5 or #4 of 7)"]

    D3 -. "+35 to +75 mm vs D1" .-> D2
    D2 -. "+20 to +45 mm vs D1" .-> D1
    D1 === "Canonical Size S (Zero Buckle-Length Drift)" ===> CH
    D4 -. "Varies by plaque geometry" .-> CH
```

### Datum Comparison Table

| Datum ID | Zero Point (`x = 0` for measurement) | Makers Using It | Engineering Consequence |
| :---: | :--- | :--- | :--- |
| **`D1` — Buckle Fold (Pin Bar)** *(Canonical)* | Exact inner fold of leather wrapping the buckle pivot bar (excludes buckle frame). | **SJ Cad (`OR-09`)**, **Hermès**, **Louis Vuitton**, **Loewe**, **Ashland Leather**, **Tanner Goods**, **Hanks Belts**, **The Beltman**, **Allen Edmonds**, **Filson**, **Standard Gucci/Ferragamo Pin Buckles**. | **Hardware-independent & repeatable.** Swapping a short heel-bar buckle for a longer roller buckle changes worn waist fit only by the tiny prong-length delta, while the cut strap stays exact. |
| **`D2` — Prong Tip** | Point where the buckle prong rests on the front frame bar (true inner closed loop length). | Select bespoke cobblers and traditional English saddlers. | Measures exact closed inner loop, *but* changes if a customer swaps buckles with different frame lengths (`~25–45 mm` longer than `D1` for the same leather cut, meaning same labeled size cuts a *shorter* strap!). |
| **`D3` — Outer Buckle Edge** | Outermost leading tip of the metal buckle frame/logo. | **Gucci Double G**, **Salvatore Ferragamo Gancini**, **Berluti**, **Meermin**. | Includes the entire metal buckle length (`35–75 mm`). Ordering by `D1` tape measure on a `D3` statement buckle can cause a belt to run **1 full size small** unless converted! |
| **`D4` — Plaque Stud / Hook** | Fixed metal stud welded to the back of a plaque or trophy buckle. | **Hermès H / Constance** (measured from stud/fold depending on boutique chart), **Western Trophy Buckles**. | On removable-plaque kits, stud-to-center-hole equals the true worn circumference; on Western trophy buckles, a massive `3.5"–4.5"` oval buckle adds `+1.5"–2.5"` to the closed loop compared to a standard heel-bar buckle! |

---

## 3. Exact Parametric Belt Engineering Equations

All SJ Cad belt math runs in canonical double-precision **millimeters (`mm`)** (`NORTH-STAR.md` §2).

### 3.1 Primary Strap Layout Equations (`OR-09`, `LG-1`, `REFERENCE-SPECS.md` §1.2)

1. **Nominal Belt Size (`S`)** *(Buckle Fold `D1` to Center Hole)*:
   - US System (`26–60 in`): $S_{\text{mm}} = \text{size}_{\text{in}} \times 25.4$
   - EU System (`70–130 cm`): $S_{\text{mm}} = \text{size}_{\text{cm}} \times 10.0$
2. **Total Blank Cut Length (`L`)**:
   $$L = F + S + T$$
   - Default Buckle-Fold / Chape Allowance (`F`): **`50.8 mm` (`2.0 in`) US** · **`50.0 mm` (`5.0 cm`) EU** *(expand to `60–75 mm` for twin Chicago screws + trapped fixed keeper or heavy 20 oz gun belts)*.
   - Default Tip Extension (`T`, center hole to extreme tip): **`139.7 mm` (`5.5 in`) US** · **`150.0 mm` (`15.0 cm`) EU**.
3. **Adjustment Span (`A`)**:
   $$A = (n - 1) \cdot p$$
   - Dress Standard: $n = 5$, $p = 25.4\text{ mm}$ (US) or $25.0\text{ mm}$ (EU) $\Rightarrow A = 101.6\text{ mm}$ (`4.0 in`) or $100.0\text{ mm}$ (`10 cm`).
   - Heavy / Gun Standard: $n = 7$, $p = 19.05\text{ mm}$ (`3/4 in`) $\Rightarrow A = 114.3\text{ mm}$ (`4.5 in`, `±2.25 in` micro-adjustment).
4. **Exact Hole Coordinates (`x_i` from skived chape tail `x = 0`)**:
   $$x_i = F + S + \left(i - \frac{n + 1}{2}\right) \cdot p \qquad \text{for } i = 1, 2, \dots, n$$
   - For odd $n$ (`5` or `7`), the center hole is strictly at $x_{\text{center}} = F + S$.
   - For even $n$ (`6` or `8`), **no hole sits at $F + S$**; the two middle holes straddle $F + S$ at $\pm p/2$! Always specify odd hole counts (`5` or `7`) for clean nominal sizing.

### 3.2 Neutral-Axis Thickness Compensation Physics (Why Thick Belts Fit Tighter!)

When a flat leather strap of thickness $t$ wraps into a closed loop around a body circumference $C_{\text{inner}}$ (radius $r_{\text{inner}} = C_{\text{inner}} / 2\pi$), the inner flesh fibers compress while the outer grain fibers stretch. The unstrained **neutral axis** sits at radial offset $k \cdot t$ outside the inner surface (where $k \approx 0.50$ for homogeneous leather, shifting slightly toward a rigid steel core in tri-layer laminates).

Therefore, the required flat unbent length along the neutral axis is:

$$L_{\text{flat}} = 2\pi \left(r_{\text{inner}} + k \cdot t\right) = C_{\text{inner}} + 2\pi k \cdot t \approx C_{\text{inner}} + \pi \cdot t$$

> [!IMPORTANT]
> **The $\pi \cdot t$ Thickness Penalty Law:** Every additional millimeter of belt thickness consumes **`3.1416 mm`** of flat strap length purely to wrap around itself! A heavy gun belt cut to the *exact* same flat length `S` as a thin dress belt will buckle **nearly one full hole tighter** on the wearer!

#### Worked Thickness Compensation Table ($k = 0.50 \Rightarrow \Delta L = \pi \cdot t$)

| Belt Construction Class | Total Weight | Thickness `t` (`mm` / `in`) | Neutral-Axis Penalty $\Delta L = \pi t$ | Delta vs. `3.0 mm` Dress Belt | Sizing Action |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Ultra-Slim Luxury Dress** | `6–7 oz` | `2.5 mm` (`0.10"`) | `+7.9 mm` (`+0.31"`) | `-1.6 mm` | Baseline nominal |
| **Standard Lined Dress** | `8–9 oz` | `3.2–3.6 mm` (`0.13"–0.14"`) | `+10.1–11.3 mm` (`+0.40"–0.45"`) | Baseline (`0`) | Baseline nominal |
| **Heritage Single-Ply Bridle** | `10–11 oz` | `4.0–4.4 mm` (`0.16"–0.17"`) | `+12.6–13.8 mm` (`+0.50"–0.54"`) | `+2.5 mm` | Negligible (`< 1/8"`) |
| **Heavy Single-Ply Gun/Work** | `13–14 oz` | `5.2–5.8 mm` (`0.20"–0.23"`) | `+16.3–18.2 mm` (`+0.64"–0.72"`) | `+6–8 mm` (`~1/4"`) | Round up if between sizes |
| **Dual-Layer Laminated Gun** | `16 oz` (`8+8`) | `6.4 mm` (`0.25"`) | `+20.1 mm` (`+0.79"`) | `+10 mm` (`~3/8"`) | Add `+0.5"` to `+1.0"` to flat layout or size up 1 step |
| **Tri-Layer Steel-Core Gun** | `20 oz` + steel | `8.5–9.4 mm` (`0.33"–0.37"`) | `+26.7–29.5 mm` (`+1.05"–1.16"`) | **`+17–19 mm` (`~3/4"`)** | **Mandatory `+1"` (`+25.4 mm`) compensation** even *before* adding holster bulk! |

### 3.3 Chape / Buckle-Fold Wrap Allowance (`F`) Calculation

When folding leather 180° around a cylindrical buckle bar of diameter $d_{\text{bar}}$, the fold arc alone consumes:
$$L_{\text{bend}} = \pi \left(\frac{d_{\text{bar}}}{2} + k \cdot t_{\text{skived}}\right)$$
Add the fastener/stitch landing zone plus keeper clearance behind the fold:
- **Slim Stitched Dress Chape** (skived to `1.8 mm`, `Ø4.5 mm` bar, 12 mm stitch box): `F = 45–50 mm` (`1.75"–2.0"`).
- **Standard US Rivet / Single Screw Chape** (unskived/light skive, `Ø6.0 mm` bar): `F = 50.8 mm` (`2.0"`).
- **Twin Chicago Screw + Trapped Fixed Keeper Chape** (heavy `10–14 oz` gun/bridle belt): `15 mm` front margin + `16 mm` keeper width + `25 mm` rear screw + `14 mm` tail = **`F = 65–75 mm` (`2.5"–3.0"`)**.
- **Center-Bar Buckle Clearance Check:** Measure rear frame clearance so the first rivet/Chicago screw sits *behind* the rear bar when fastened, preventing the screw head from jamming under the buckle frame!

### 3.4 Leather Elongation & Stretch Over Service Life

| Hide Cut & Tannage | Expected Service Elongation (12 mos daily wear) | On `914 mm` (`36"`) Belt | Suitability |
| :--- | :---: | :---: | :--- |
| **Oak-Bark / Drum Veg-Tan Bend (`0°` Spine)** | `0.5%–1.5%` | `+5 to +14 mm` (`< 1/2 hole`) | **Gold Standard** (Baker, W&C, WYNY) |
| **Laminated 2-Ply Cross-Grain / Steel-Core** | `< 0.3%` | `< +3 mm` (virtually zero) | **Best for Gun & Dress Belts** |
| **Veg-Retan / Pull-Up Side (Chromexcel `0°`)** | `1.5%–3.0%` | `+14 to +27 mm` (`~1 hole`) | Good casual; line with horsebutt/veg-tan for zero stretch |
| **Single/Double Shoulder (`0°`)** | `2.5%–4.5%` | `+23 to +41 mm` (`1–1.5 holes`) | Medium casual only; avoid for heavy carry |
| **Belly or Cross-Cut (`90°` Transverse)** | `6%–12%+` | `+55 to +110 mm` (`2–4 holes`) | **Unacceptable — scrap/exclude (`L-04`)** |

---

## 4. Global Belt Sizing Matrices (Men's, Women's, Youth, Big & Tall)

### 4.1 Men's Master Global Belt Conversion & Cut-Length Table

*Calculated on SJ Cad canonical defaults: US `F = 50.8 mm`, `T = 139.7 mm` (`5 @ 25.4 mm`); EU `F = 50.0 mm`, `T = 150.0 mm` (`5 @ 25.0 mm`). Laser tiling threshold = `1016 mm` (`OR-10`, Trotec Speedy 400 class).*

| Alpha | Typical US Pant Tag* | US / UK Belt (`in`) | US `S` (`mm`) | US Cut `L` (`mm` / `in`) | US 5-Hole Span (`mm` from fold) | Closest EU / JP (`cm`) | EU `S` (`mm`) | EU Cut `L` (`mm`) | Laser Bed (`1016 mm`) | Hide Cut Needed |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **XXS** | `22"` | `24"` | `609.6` | `800.1` (`31.5"`) | `558.8–660.4` | `60 / 65` | `600 / 650` | `800 / 850` | `1 tile` | Bend / Shoulder |
| **XS** | `24"` | `26"` | `660.4` | `850.9` (`33.5"`) | `609.6–711.2` | `65 / 70` | `650 / 700` | `850 / 900` | `1 tile` | Bend / Shoulder |
| **XS–S** | `26"` | `28"` | `711.2` | `901.7` (`35.5"`) | `660.4–762.0` | `70 / 75` | `700 / 750` | `900 / 950` | `1 tile` | Bend |
| **S** | `28"` | `30"` | `762.0` | `952.5` (`37.5"`) | `711.2–812.8` | `75 / 80` | `750 / 800` | `950 / 1000` | `1 tile` | Bend |
| **S–M** | `30"` | `32"` | `812.8` | `1003.3` (`39.5"`) | `762.0–863.6` | `80 / 85` | `800 / 850` | `1000 / 1050` | `1–2 tiles` | Bend |
| **M** | `32"` | `34"` | `863.6` | `1054.1` (`41.5"`) | `812.8–914.4` | `85` | `850.0` | `1050.0` | **`2 tiles` (`OR-10`)** | Bend |
| **M–L** | `34"` | `36"` | `914.4` | `1104.9` (`43.5"`) | `863.6–965.2` | `90` | `900.0` | `1100.0` | **`2 tiles` (`OR-10`)** | Bend |
| **L** | `36"` | `38"` | `965.2` | `1155.7` (`45.5"`) | `914.4–1016.0` | `95` | `950.0` | `1150.0` | **`2 tiles` (`OR-10`)** | Bend |
| **L–XL** | `38"` | `40"` | `1016.0` | `1206.5` (`47.5"`) | `965.2–1066.8` | `100` | `1000.0` | `1200.0` | **`2 tiles` (`OR-10`)** | Bend |
| **XL** | `40"` | `42"` | `1066.8` | `1257.3` (`49.5"`) | `1016.0–1117.6` | `105` | `1050.0` | `1250.0` | **`2 tiles` (`OR-10`)** | Bend (`>= 52"`) |
| **XL–2XL** | `42"` | `44"` | `1117.6` | `1308.1` (`51.5"`) | `1066.8–1168.4` | `110` | `1100.0` | `1300.0` | **`2 tiles` (`OR-10`)** | Long Bend (`>= 54"`) |
| **2XL** | `44"` | `46"` | `1168.4` | `1358.9` (`53.5"`) | `1117.6–1219.2` | `115` | `1150.0` | `1350.0` | **`2 tiles` (`OR-10`)** | Long Bend (`>= 56"`) |
| **2XL–3XL** | `46"` | `48"` | `1219.2` | `1409.7` (`55.5"`) | `1168.4–1270.0` | `120` | `1200.0` | `1400.0` | **`2 tiles` (`OR-10`)** | Long Bend / Back |
| **3XL** | `48"` | `50"` | `1270.0` | `1460.5` (`57.5"`) | `1219.2–1320.8` | `125` | `1250.0` | `1450.0` | **`2 tiles` (`OR-10`)** | **Back / Full Side (`>= 60"`)** |
| **3XL–4XL** | `50"` | `52"` | `1320.8` | `1511.3` (`59.5"`) | `1270.0–1371.6` | `130` | `1300.0` | `1500.0` | **`2 tiles` (`OR-10`)** | **Back / Full Side (`>= 62"`)** |
| **4XL** | `52"` | `54"` | `1371.6` | `1562.1` (`61.5"`) | `1320.8–1422.4` | `135` | `1350.0` | `1550.0` | **`2 tiles` (`OR-10`)** | **Back / Full Side (`>= 65"`)** |
| **4XL+** | `54"` | `56"` | `1422.4` | `1612.9` (`63.5"`) | `1371.6–1473.2` | `140` | `1400.0` | `1600.0` | **`2 tiles` (`OR-10`)** | **Full Side (`>= 68"`)** |
| **5XL** | `56"` | `58"` | `1473.2` | `1663.7` (`65.5"`) | `1422.4–1524.0` | `145` | `1450.0` | `1650.0` | **`2 tiles` (`OR-10`)** | **Full Side (`>= 70"`)** |
| **5XL+** | `58"` | `60"` | `1524.0` | `1714.5` (`67.5"`) | `1473.2–1574.8` | `150` | `1500.0` | `1700.0` | **`2 tiles` (`OR-10`)** | **Extra-Long Side (`>= 72"`)** |
| **6XL** | `60"`–`62"` | `62"`–`64"` | `1574.8–1625.6` | `1765.3–1816.1` | `1524.0–1676.4` | `155–160` | `1550–1600` | `1750–1800` | **`2 tiles` (`OR-10`)** | **Extra-Long Side or Spliced Chape** |

*\*US Pant Tag assumes standard non-carry retail rule (+2"); see §5 for Vanity Sizing traps and §8.1 for Gun Belt (+3" to +5") adjustments.*

### 4.2 Women's Master Belt Sizing Matrix & Rise Placement Guide

Women's belt sizing varies dramatically by **anatomical wear height (rise)** — the same woman frequently wears **three different belt sizes** for high-waist dresses, mid-rise trousers, and low-rise hip jeans!

| Alpha | Belt Size US / UK (`in`) | Belt Size EU / JP (`cm`) | Exact `S` (`mm`) | Est. US Dress Size (Mid-Rise) | Est. UK / AU Size | Est. EU Clothing Size |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **XXS** | `24"–25"` | `60–65 cm` | `600–650` | `00–0` | `4` | `32` |
| **XS** | `26"–27"` | `65–70 cm` | `650–700` | `2` | `6` | `34` |
| **S** | `28"–30"` | `70–75 cm` | `700–750` | `4–6` | `8–10` | `36–38` |
| **M** | `31"–33"` | `80–85 cm` | `800–850` | `8–10` | `12–14` | `40–42` |
| **L** | `34"–36"` | `90–95 cm` | `900–950` | `12–14` | `16` | `44–46` |
| **XL** | `38"–40"` | `100–105 cm` | `1000–1050` | `16–18` | `18–20` | `48–50` |
| **XXL** | `42"–44"` | `110–115 cm` | `1100–1150` | `20–22` | `22–24` | `52–54` |
| **3XL** | `46"–48"` | `120–125 cm` | `1200–1250` | `24–26` | `26–28` | `56–58` |

#### Women's Rise Placement Adjustment Rules
1. **High-Waist (Natural Waist — narrowest torso point above navel):** Measure over dress/blouse + `1.0"–1.5"` (`25–38 mm`). Usually **1–2 belt sizes smaller** than low-hip size. For wide high-waist belts (`> 40 mm`), use a **contoured/curved pattern** (§8.6) so the upper edge does not gape away from the ribcage!
2. **Mid-Rise (At or just below navel):** Measure through trouser loops + `1.5"–2.0"` (`38–50 mm`).
3. **Low-Rise / Hip-Slung (Across iliac crest / upper hip):** Measure through jeans loops + `2.0"` (`50 mm`) — typically **`+3" to +6"` (`+75 to +150 mm`) larger** than natural waist!

### 4.3 Youth, Kids & Junior Belt Sizing Matrix

| Category | Approx. Age | US / UK Belt (`in`) | EU / CM Belt | Exact `S` (`mm`) | Standard Width | Recommended Holes |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Toddler / XS Kids** | `2–4 yrs` | `20"–22"` | `50–55 cm` | `508–559` | `19–25 mm` (`3/4"–1"`) | `5 @ 19 mm` (`3/4"`) |
| **Small Kids** | `5–6 yrs` | `22"–24"` | `55–60 cm` | `559–610` | `25.4 mm` (`1.0"`) | `5 @ 19 mm` (`3/4"`) |
| **Medium Youth** | `7–9 yrs` | `24"–26"` | `60–65 cm` | `610–660` | `25.4–30 mm` (`1.0"–1.18"`) | `5 @ 25.4 mm` (`1.0"`) |
| **Large Youth** | `10–12 yrs` | `26"–28"` | `65–70 cm` | `660–711` | `28–31.75 mm` (`1.1"–1.25"`) | `5 @ 25.4 mm` (`1.0"`) |
| **Teen / Junior** | `13–16 yrs` | `28"–30"` | `70–75 cm` | `711–762` | `30–35 mm` (`1.25"`) | `5 @ 25.4 mm` (`1.0"`) |

### 4.4 Big & Tall Hide-Length Engineering (`48"–64"+`)

- **Physical Hide Ceiling:** Standard bovine **double bends** measure **`50–60 in` (`1270–1524 mm`)** long. A US Size `50"` belt requires cut length `L = 57.5 in` (`1460.5 mm`), and Size `60"` requires `L = 67.5 in` (`1714.5 mm`) — **physically impossible from a standard bend!**
- **Shop Solutions for Sizes `50"–64"+`:**
  1. Cut parallel to the spine from extra-long **Full Sides or Backs** (`70–85 in` / `1780–2160 mm`, e.g., Wickett & Craig / Horween full sides).
  2. For **Shell Cordovan** (where individual equine shells are only `~16–22 in` long), use **3-segment feather-skived spliced construction** backed by a full-length Horsebutt or Steerhide liner (Ashland Leather method).
  3. On `1016 mm` laser beds, always export via SJ Cad's `OR-10` **2-tile pass-through registration** (`exportTiled2D()`).

---

## 5. Vanity Sizing vs. True Waist vs. The "+2 Inch Rule"

Why do most online belt returns happen? **Men's and women's trousers are heavily vanity-sized.** A pair of US casual jeans tagged `"34"` commonly measures **`36.0"–37.5"`** physically inside the waistband! Adding denim thickness + tucked shirt + belt neutral-axis thickness means that wearer's actual belt loop circumference is often **`37"–38"`** — NOT `34"`!

```mermaid
flowchart TD
    START["Need Belt Size S (Fold D1 -> Center Hole)"] --> Q1{"Have a well-fitting existing belt?"}
    Q1 -- "YES (Gold Standard +/-2 mm)" --> M1["Lay flat; measure from INNER BUCKLE FOLD (D1) to the MOST-USED HOLE"]
    M1 --> THICK{"Upgrading to thick 14-20 oz or steel-core belt?"}
    THICK -- "Yes" --> ADD1["Add +0.5 in to +1.0 in (+13 to +25 mm) for Neutral-Axis pi*t penalty"]
    THICK -- "No" --> DONE1["Match exact S (round UP to nearest even inch or 5 cm)"]
    ADD1 --> DONE1

    Q1 -- "NO" --> M2["Thread cloth tape through belt loops of actual trousers (+ holster if carrying)"]
    M2 --> ADD2["Clothed Circumference + (pi * t) -> Round UP to nearest even inch / 5 cm"]
    ADD2 --> DONE2["Result = Exact Measured Belt Size S"]

    M2 -. "Fallback ONLY (High Error Risk)" .-> VANITY["Trouser Tag + 2 in (Dress/Casual) | +3 to +4 in (IWB Carry) | +4 in (Outer Duty)"]
```

---

## 6. Belt Width Classes, Trouser Loops & Buckle Clearances

| Width (`mm` / `in`) | SJ Cad Stocked? | Primary Style Category | Typical Trouser Belt-Loop Opening | Matching Buckle Inside Width |
| :---: | :---: | :--- | :---: | :---: |
| **`15–22 mm`** (`5/8"–7/8"`) | Custom | Women's skinny, high-waist dress, watch-style belts | `25–35 mm` | `16 / 20 / 22 mm` |
| **`25.4 mm`** (`1.00"`) | **Yes (`OWNER`)** | Formal slim dress, women's classic, youth, Ranger billets | `32–40 mm` | `26 mm` (`1"` nominal) |
| **`28–30 mm`** (`1.10"–1.18"`) | **Yes (`30 mm`)** | European tailored suiting, luxury dress (Hermès `32 mm` sibling) | `38–44 mm` | `30–31 mm` |
| **`31.75–32 mm`** (`1.25"`) | **Yes (`31.75 mm`)** | **Classic US Dress & Smart Casual** (suits, chinos, dress carry) | `40–45 mm` | `32.5 mm` (`1.25"` nominal) |
| **`35 mm`** (`1.38"`) | **Yes (`35 mm`)** | **Canonical European Dress/Smart Casual** (LV, Meermin, Loewe) | `42–48 mm` | `35.5–36 mm` |
| **`38.1 mm`** (`1.50"`) | **Yes (`38.1 mm`)** | **Canonical US Jeans, Heritage, Work & Concealed Carry Gun Belt** | `45–52 mm` | `38.5–39 mm` (`1.50"` nominal) |
| **`40 mm`** (`1.57"`) | **Yes (`40 mm`)** | European casual denim & heavy artisan bridle straps | `48–55 mm` | `40.5–41 mm` |
| **`44.45 mm`** (`1.75"`) | Custom | Heavy workwear, Western/Garrison, tactical rigger belts | `50–58 mm` *(check jeans loops!)* | `45 mm` (`1.75"` nominal) |
| **`50.8–57.15 mm`** (`2.0"–2.25"`) | Custom | Law enforcement Sam Browne outer duty belts | Worn over underbelt w/ keepers | `51–58 mm` |

> [!TIP]
> **Buckle-to-Strap Running Clearance Rule:** Cut leather straps **`0.5–1.0 mm` narrower** than the measured *inside* opening of the cast buckle frame (e.g., `37.5–38.0 mm` strap for a `38.5 mm` cast `1.5"` buckle). Zero clearance binds and scrapes edge paint/burnish; `> 2.0 mm` excess play lets the buckle rack sideways diagonally under tension.
> **Keeper Loop Inner Length Formula:** For a double-thickness belt stack ($2 \times t$) plus width $W$, the flat keeper cut length before skived lap-joining is approximately:
> $$L_{\text{keeper}} \approx 2W + 4t_{\text{belt}} + 2\pi \cdot k \cdot t_{\text{keeper}} + L_{\text{lap}}$$
> *(Always test-fit on actual skived stock — a too-tight keeper ruins edge paint on the first wear!)*

---

## 7. Hole Counts, Pitches, Punch Geometries & Tip Profiles

### 7.1 Hole Configurations & Adjustment Spans

| Preset / Style | Count `n` | Pitch `p` | Total Span `A = (n-1)p` | Range Around Center | Engineering Notes |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Minimal Luxury** | `3` | `25.0 mm` | `50.0 mm` | `±25 mm` (`±1"`) | Ultra-clean tail; minimal forgiveness for weight fluctuation. |
| **US Standard Dress** *(SJ Cad)* | **`5`** | **`25.4 mm` (`1.0"`)** | **`101.6 mm` (`4.0"`)** | `±50.8 mm` (`±2.0"`) | Universal US dress & casual benchmark (`OWNER-INPUTS.md`). |
| **EU Standard Dress** *(SJ Cad)* | **`5`** | **`25.0 mm` (`2.5 cm`)** | **`100.0 mm` (`10 cm`)** | `±50.0 mm` (`±5.0 cm`) | Universal Hermès / LV / Loewe / EU dress benchmark. |
| **Heavy / Gun Belt** *(SJ Cad)* | **`7`** | **`19.05 mm` (`3/4"`)** | **`114.3 mm` (`4.5"`)** | `±57.15 mm` (`±2.25"`) | **Best for IWB/OWB carry:** finer `3/4"` micro-steps eliminate "between holes" discomfort under holster tension! |
| **Heavy Multi-Hole** (Hanks/Bullhide) | `8` or `9` | `25.4` or `19.05 mm` | `177.8` / `152.4 mm` | Wide swing | Note: even counts (`6`, `8`) lack a true center hole at `F + S`. |

### 7.2 Hole Punch Geometries & Mechanical Stress (`OWNER-INPUTS.md` §3.2)

- **Oval / Teardrop Punch (`5.0 × 3.5 mm` or `3/16" × 1/4"`):** **Gold Standard for Leather Belts.** The elongated/keyhole notch accommodates the arched cross-section of a solid-brass buckle prong so the prong lies flat without wedging the leather upward or tearing the distal lip under high tension (used by Ashland Leather, bespoke English saddlers).
- **Round `3/16 in` (`4.76 mm`):** Heavy-duty standard for thick `4.0–4.5 mm` brass/steel prongs on `10–14 oz` gun and work belts.
- **Round `5/32 in` (`3.97 mm`):** Clean slim hole for refined `3.0–3.5 mm` dress buckle prongs.
- **Oblong / Bag Punch (`4.5 × 22 mm` / `3/16" × 1"`):** Punched centered on the buckle fold `x = F` so the hinged prong swings cleanly without splitting the folded grain.
- **Minimum Edge-to-Hole Ligament Rule:** Keep sizing hole centers at least `W/2` centered laterally, and keep the *outermost* hole at least **`65–90 mm` (`2.5"–3.5"`)** back from the extreme belt tip (`T >= A/2 + 75 mm`) so the tip stays visually balanced and stays tucked inside the keeper!

### 7.3 Belt Tip Shapes & Tip Extension `T` (`OR-09`)

- **Standard Tip Extension (`T` = Center Hole to Tip):** **`139.7 mm` (`5.5 in`) US** · **`150.0 mm` (`15 cm`) EU**.
  - On a 5-hole `1"` belt (`A/2 = 2.0"`), `T = 5.5"` leaves **`3.5 in` (`88.9 mm`)** past the outermost hole — ideal to pass through the keeper and anchor cleanly into the first left-hip trouser loop without drooping.
- **Classic Tip Profiles (`BeltTipShape` in `belt-template.ts`):**
  1. **English Point (Shield / Gothic Taper):** Symmetrical convex-curved taper to a softly rounded apex — the most iconic heritage & dress silhouette.
  2. **Round / Half-Circle (Semicircular):** Smooth `180°` radius `R = W/2` — classic casual, bridle, and equestrian stirrup style.
  3. **Trapezoid / Blunt-Tapered (Clipped Corner):** Clean chamfered linear taper to a flat narrow tip — modern European luxury & architectural dress (Hermès, Celine).
  4. **Square / Flat-Cut:** Utilitarian workwear or minimalist modern strap.
  5. **Bullet / Long Western Point:** Extended steep point built for narrow Western billet loops.

---

## 8. Specialty & Technical Belt Sizing Systems

### 8.1 Concealed Carry (IWB / OWB) & Heavy Gun Belts

1. **Structural Requirement ("Hoop Test"):** Hold the buckled belt horizontally by one edge — a true gun belt holds a rigid open circle without collapsing vertically (`12–14 oz` single-ply steer/bullhide, `14–16 oz` dual-ply laminated, or `14–20 oz` tri-layer with **spring-steel or Kydex internal stiffener**).
2. **OWB (Outside the Waistband) Allowance:** Add **`+2" to +3"` (`+50 to +75 mm`)** over true clothed waist (or `+1` to `+2` belt sizes above dress belt) to account for pancake belt loops + leather thickness neutral axis.
3. **IWB (Inside the Waistband) Allowance:** Add **`+3" to +5"` (`+75 to +125 mm`)** over true naked/tight waist (Hanks rule: **+2 sizes / +4" above pant tag**; Beltman rule: measure directly *over pants with holstered firearm installed*!).
4. **Recommended Layout:** `38.1 mm` (`1.50"`) width, **`7 holes @ 3/4" (19.05 mm)`**, `4.0–4.5 mm` stitch edge margin, `#277`/`#346` bonded thread @ `4–5 SPI`, solid brass/stainless roller or heel-bar buckle on twin `3/16"` Chicago screws (blue Loctite!).

### 8.2 Law Enforcement / Military Duty Belts (Sam Browne Inner-Outer Rig)

- **Two-Belt System:** A `1.5"–1.75"` **inner garrison / loop-Velcro underbelt** threads through trouser loops; a rigid `2.0"–2.25"` (`50.8–57.15 mm`) **outer Sam Browne duty belt** wraps *outside* the uniform and locks onto the underbelt via Velcro + 4 leather belt keepers.
- **Safariland / Industry Sizing Formula:**
  - **Inner Underbelt:** `Pant Size + 2 inches`
  - **Outer Duty Belt:** **`Pant Size + 4 inches`** (absorbs uniform layers + inner belt thickness + holster/radio/cuff-pouch inner circumference displacement).

### 8.3 Western, Ranger & 3-Piece Tapered Billet Belts

- **Architecture:** Wide carved/tooled main body (`1.50"` or `1.75"`) tapers down via stitched-on narrower **`0.75"` or `1.00"` buckle chape and billet end** (with matching narrow silver/engraved Western buckle, keeper, and metal tip cap).
- **Sizing Caveat:** Because the overlapping billet layers sit *outside* the main strap body at the buckle zone, total thickness triples locally (`~12–15 mm`!). Always verify worn fit from the actual **buckle fold / rear trophy hook** to center billet hole, and avoid cutting billets too short to reach the fixed keeper.

### 8.4 Plaque, H-Buckle & Cut-to-Size Reversible Belts

- **Hermès H / Constance Kit:** Reversible `24 / 32 / 38 mm` leather strap with zero sewn buckle; buckle attaches via rear loop + **welded metal peg/stud** pushing through one of 5 holes (`2.5 cm` pitch; older vintage straps sometimes had 3 holes). Size in `cm` = distance to middle hole.
- **Cut-to-Size Clamp Straps (Ferragamo, Louis Vuitton, Montblanc):** Sold intentionally oversized (`115–125 cm`); buckle clamps onto the rear strap end via hinged jaw or recessed screws. **Trim SOP:** Unclamp buckle, measure desired `S` backwards from the middle hole to the new cut line, cut strictly square with a sharp knife, re-seat deeply into the clamp, and test before trimming further (trim incrementally — never over-cut!).

### 8.5 Ratchet / Track (Micro-Adjust) Belts (Kore Essentials, Anson, Mission)

- **Mechanics:** Zero punched holes. A hidden molded polymer/reinforced track (`~10"` / `250 mm` long) sewn into the flesh-side tail provides **`35–40+` locking positions at exact `1/4 in` (`6.35 mm`) increments**.
- **Cut-to-Size Formula:** Straps ship full-length (`44"` or `54"` max) with printed inch markings on the back. Trim at **`Pant Size + 4 inches`** (or exact clothed waist + `2"` safety buffer for IWB carry), leaving the wearer centered in the middle of the `10"` ratchet track!

### 8.6 Contoured (Curved) Waist Belts

Human torsos above the hip flare outward from the narrow natural waist down toward the pelvis — geometrically a **truncated cone (frustum)**, NOT a cylinder!
- A straight flat strap wider than `40 mm` worn high on the waist stands away along its top edge (**back gaping**).
- **Engineering Solution:** Draft the belt strap as a gentle **concentric circular arc** matching the cone unroll radius $R_{\text{unroll}} = \frac{r_{\text{waist}}}{\sin\alpha}$ (where $\alpha$ is the torso taper angle, typically yielding an arc camber of `25–50 mm` rise over the strap length). Essential for wide women's waist belts (`45–75 mm`) and wide contoured Western gun belts.

---

## 9. Brand-by-Brand Verified Sizing & Datum Matrix

| Maker / Brand | Unit | Measurement Datum | Standard Holes & Pitch | Signature Construction & Fit Notes |
| :--- | :---: | :--- | :---: | :--- |
| **Hermès** | `cm` (`65–120`, step `5`) | `D1` Buckle Fold / Stud -> Center Hole | `5 @ 2.5 cm` *(some vintage 3)* | `24 / 32 / 38 mm`; reversible Box Calf / Togo / Epsom kits; exact cm waist match. |
| **Louis Vuitton** | `cm` (`80–110`, step `5`) | `D1` Inner Buckle Fold -> Center Hole | `5 @ 2.5 cm` | `30 / 35 / 40 mm`; many straps reversible or boutique cut-to-size. |
| **Gucci** | `cm` (`65–120`, step `5`) | **`D3` Outer Edge** *(Double G)* / `D1` *(Pin)* | `5 @ 2.5 cm` | **Check buckle style!** Double G statement buckles run ~1 size shorter if measured by `D1`. |
| **Salvatore Ferragamo** | `cm` / US (`30–46`) | **`D3` Outer Edge** *(Gancini)* / `D1` *(Pin)* | `5 @ 2.5 cm` | Many Gancini straps are **cut-to-size** at the clamp hinge (`35 mm` standard). |
| **Berluti** | `cm` (`80–120`, step `5`) | **`D3` End of Buckle** -> Center Hole | `5 @ 2.5 cm` | Venezia patinated calf; `30 / 35 mm` dress belts. |
| **Meermin** | `cm` (`70–130`, step `5`) | **`D3` End of Buckle** -> Center Hole | `5 @ 2.5 cm` | `35 mm` veg-tan calf, solid brass buckle. |
| **Loewe / Dalgado** | `cm` (`75–115`, step `5`) | `D1` Buckle Fold -> Center Hole | `5 @ 2.5 cm`, `T = 15 cm` | Clean EU metric formula: `Total Strap = Size + 15 cm`. |
| **Allen Edmonds** | `in` (`30–46`, even) | `D1` Buckle Fold -> Center Hole | `5 @ 1.0 in` | US Dress rule (`Pant + 2"`); `32–35 mm` matched to welted dress shoe calfskins. |
| **Ashland Leather** | `in` (`28–48`, even) | `D1` Buckle Fold -> Center Hole | **`7` Teardrop Holes** | `1.25"` (`9 oz`) & `1.50"` (`10 oz`) Horween Dublin/CXL/Latigo/3-piece Shell Cordovan. |
| **Tanner Goods** | `in` (`28–44`, even) | `D1` Buckle Fold -> Center Hole | `5 @ 1.0 in` | `1.25"` & `1.50"` `10–11 oz` English Bridle; order `Pant + 2"`. |
| **Hanks Belts** | `in` (`32–60`, even) | `D1` Buckle Fold -> Center Hole | `6–8 @ 1.0 in` / `7 @ 3/4"` | **No carry: +1 size (`+2"`)**; **CCW carry: +2 sizes (`+4"`)**; `14–20 oz` + steel core. |
| **The Beltman** | `in` (`28–60`) | `D1` Buckle Fold -> Center Hole | `5` or `7 @ 3/4 in` | Dual-layer `1/4"` bullhide/horsehide + internal stiffener; measure clothed w/ holster (`+3"–6"`). |
| **Kore Essentials** | Cut-to-size (`24"–54"`) | Clamp end -> Hidden Track | **`40+ @ 1/4 in` ratchet** | Cut strap at `Pant Size + 4"` for centered micro-adjust range. |
| **Safariland (Duty)** | `in` (`26–56`, even) | Outer loop circumference | Sam Browne twin-prong | **Outer Duty Belt = `Pant + 4"`**; Inner Underbelt = `Pant + 2"`. |

---

## 10. Standard Operating Procedures (Customer, Bench & SJ Cad)

### SOP-A: Measuring an Existing Belt (Customer Gold Standard — `±2 mm`)
1. Select a belt the wearer uses comfortably in the **same trouser rise** (dress vs. jeans).
2. Lay it flat on a rigid table; straighten any slight waist curve gently without stretching.
3. Place the `0` mark of a steel ruler or non-stretch fiberglass tape strictly at the **inner buckle fold (`D1`)** where the leather wraps the buckle bar (*exclude* the metal buckle frame).
4. Read the exact distance to the **center of the single most-used hole** (ignore the stamped size on the back — stamped sizes lie across brands!).
5. If upgrading from a `3 mm` dress belt to a `6–9 mm` laminated/steel-core gun belt, add **`+0.5" to +1.0"` (`+13 to +25 mm`)** per §3.2.

### SOP-B: Clothed Waist + Gear Measurement (When No Reference Belt Exists)
1. Wear the actual trousers, tucked shirt, and (if applicable) unloaded holstered firearm + spare magazine carrier at the exact intended ride height.
2. Thread a flexible tailor's tape directly **through the trouser belt loops** (over the holster/clips for IWB/OWB).
3. Pull to normal comfortable snugness (do not suck in stomach; sit down briefly to verify comfort).
4. Take that raw circumference, add the neutral-axis thickness allowance $\Delta L = \pi \cdot t$ (§3.2), and round **up** to the nearest even US inch or `5 cm` EU size.

### SOP-C: Bench Maker Strap Layout & Pre-Ship QC Checklist
1. **Cut Grain Check:** Verify strap cut `0°` parallel to spine from a **bend/back**; inspect flesh side for hidden butcher cuts.
2. **Thickness Verification:** Micrometer/caliper check both ends (`±0.2 mm` split / `±0.4 mm` unsplit); verify buckle frame inside width (`+0.5–1.0 mm` clearance) and keeper clearance.
3. **Skive Chape (`F`):** Taper flesh side smoothly over `F` so folded chape bends cleanly without grain crack; punch oblong slot centered strictly at `x = F`.
4. **Verify Hole Symmetry:** Measure `x_center - F` with a calibrated tape (`±1.0 mm` tolerance) *before* punching all sizing holes; confirm `T >= A/2 + 75 mm`.
5. **Hardware & Lock:** Apply blue threadlocker (`Loctite 242/243`) to Chicago screw threads; peen `#9` copper rivets flush without mushroom-cracking the leather.

### SOP-D: SJ Cad Parametric Production Mapping (`LG-1`, `OR-09`, `OR-10`, `OR-11`)

```typescript
// Canonical SJ Cad BeltPatternSpec mapping (packages/leather/src/patterns/belt-template.ts)
// Example: US 36" Heavy Laminated Steel-Core Gun Belt (1.50" / 38.1 mm wide)
{
  sizeSystem: 'US',
  sizeValue: 36,                      // S = 914.4 mm (D1 Buckle Fold -> Center Hole #4 of 7)
  widthMm: 38.1,                      // 1.50 in stocked width (OWNER_BELT_WIDTHS_MM)
  stylePreset: 'heavy-gun',           // 7 holes @ 19.05 mm (3/4 in), 4.25 mm margin, 5 SPI (#277/#346)
  holeShape: 'oval-teardrop',         // 5.0 × 3.5 mm teardrop prong relief
  tipShape: 'english-point',          // T = 139.7 mm (5.5 in) -> L = 50.8 + 914.4 + 139.7 = 1104.9 mm
  keeperLayout: 'fixed-between-fasteners',
  buckleFoldAllowanceMm: 65.0,        // Expanded F for twin Chicago screws + trapped fixed keeper
  // Auto-triggers OR-10 2-tile pass-through export on 1016 mm laser bed (L > 1016 mm)
  // Auto-generates OR-02 0-kerf R12/AC1015 clicker die DXF + OR-11 20T/40T tonnage report
}
```

---

*Previous Volume:* [Volume 2 — Leathercraft Terminology](./02-leathercraft-terminology.md) · *Next Volume:* [Volume 4 — Master A–Z Glossary & Workshop Cheat Sheets](./04-master-glossary-and-quick-reference.md) · [Back to Master Index](./README.md)
