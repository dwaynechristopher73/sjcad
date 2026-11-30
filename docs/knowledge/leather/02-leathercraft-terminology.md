# Volume 2 — Complete Leather Crafting Terminology, Tools, Stitching & Hardware

> **Part of:** [SJ Cad Leather Knowledge Base](./README.md)
> **Scope:** Multilingual leathercraft traditions (English Saddlery, French *Haute Maroquinerie*, Japanese Craft, American Western), pattern layout & cutting (hand knives, clicker dies & press tonnage, laser kerf), thinning/skiving & edge-finishing pipelines, hand & machine stitching engineering (**Cobra Class 4**, System `794`, `LR`/`LL`/`S`/`D` needles, SPI/mm/thread matching), lamination/gussets/molding/tooling, adhesives & finishes, hardware/fasteners/metallurgy, and SJ Cad CAD/CAM parameter crosswalk.
> **SJ Cad Integration:** Feeds `@sjcad/leather` (`stitch-line.ts`, `skiving-and-hardware.ts`, `seam-allowance.ts`, `gusset-builder.ts`, `laminated-layers.ts`, `pattern-schema.ts`), `@sjcad/interchange` (`SVG`/`DXF` layers, `OR-01`, `OR-02`, `OR-06`, `OR-07`, `OR-11`), and shop machines (`OWNER-INPUTS.md` §2).

---

## Table of Contents

1. [Multilingual Craft Rosetta Stone (English / French / Japanese)](#1-multilingual-craft-rosetta-stone-english--french--japanese)
2. [Pattern Drafting, Layout, Cutting, Clicker Dies & Lasers](#2-pattern-drafting-layout-cutting-clicker-dies--lasers)
3. [Thinning, Splitting, Skiving & Edge Finishing Pipelines](#3-thinning-splitting-skiving--edge-finishing-pipelines)
4. [Stitching, Pricking Irons, Needles, Threads & Machine Sewing](#4-stitching-pricking-irons-needles-threads--machine-sewing)
5. [Construction Methods, Lamination, Gussets, Molding & Tooling](#5-construction-methods-lamination-gussets-molding--tooling)
6. [Adhesives, Dyes, Antiques, Conditioners & Chemical Finishes](#6-adhesives-dyes-antiques-conditioners--chemical-finishes)
7. [Hardware, Fasteners & Metallurgy Encyclopedia](#7-hardware-fasteners--metallurgy-encyclopedia)
8. [SJ Cad CAD/CAM Parameter & Layer Crosswalk](#8-sj-cad-cadcam-parameter--layer-crosswalk)

---

## 1. Multilingual Craft Rosetta Stone (English / French / Japanese)

Modern world-class leathercraft draws from four distinct vocabularies: **English Saddlery**, **French *Haute Maroquinerie*** (Hermès / Camille Fournet / Blanchards), **Japanese Craft**, and **American Western Saddlery**. Knowing the exact equivalences lets you read global specs, machinery manuals, and luxury benchmarks fluently.

| Craft Concept | English Saddlery / US Term | French *Maroquinerie* Term | Japanese Craft Term | Meaning & Role |
| :--- | :--- | :--- | :--- | :--- |
| **Hand Saddle Stitch** | Saddle stitch | *Point sellier* | *Hira-nui* (平縫い) | Two-needle figure-eight hand lockstitch; will not unravel if one strand breaks. |
| **Skiving / Thinning** | Skiving | *Parage* (knife: *couteau à parer*) | *Suki* (漉き) | Beveling or thinning flesh-side leather at edges, laps, or folds to eliminate bulk (*bourrelet*). |
| **Edge Creasing** | Edge creasing / lining | *Filetage* (iron: *fer à filet* / *formoir*) | *Nen-biki* / *Hen-neri* (捻引き) | Pressing a heated or cold decorative/sealing groove parallel to a cut edge. |
| **Edge Burnishing** | Burnishing / slicking | *Astiquage* (slicker: *brunissoir*) | *Koba-migaki* (コバ磨き) | Friction-polishing veg-tan edges (*tranches*) with moisture/wax into a glossy seal. |
| **Edge Painting** | Edge painting | *Teinture de tranche* | *Koba-nuri* (コバ塗り) | Building sanded, heat-creased polymer paint layers on raw cut edges (required for chrome-tan). |
| **Raw / Cut Edge** | Raw edge | *Coupe franche* | *Kiri-me* (切り目) | Cleanly sliced exposed edge finished by burnishing or painting (not folded). |
| **Turned / Folded Edge** | Turned / folded edge | *Rembordé* | *Heri-kaeshi* (ヘリ返し) | Edge skived to ~0.4–0.5 mm and folded 180° back over a stiffener or lining to hide raw layers. |
| **Raised / Padded Profile** | Raised / padded / domed | *Bombé* (core: *âme*) | *Mori-age* (盛り上げ) | Domed 3D crown created by sandwiching a skived filler strip between face and lining. |
| **Turned-Out Bag Construction** | Turned bag | *Piqué retourné* | *Uchi-nui* (内縫い) | Sewn inside-out with softer edges, then turned right-side out (e.g., soft Birkin *Retourné*). |
| **Outseamed Rigid Construction** | Outseam / rigid seam | *Sellier* (cut-edge outseam) | *Soto-nui* (外縫い) | Sewn right-side out with crisp visible painted/burnished seams (e.g., structured Kelly *Sellier*). |
| **Pricking Iron / Chisel** | Pricking iron / stitching chisel | *Griffe à frapper* | *Hishime-uchi* (菱目打ち — diamond) / *Yoroppa-meuchi* (French) | Multi-tooth spacing tool marking or piercing angled stitch holes. |
| **Awl** | Diamond / saddler's awl | *Alêne losange* (diamond) / *Alêne plate* | *Hishime-giri* (菱目錐) | Hand blade piercing stitch holes to exact geometry before passing needles. |
| **Leather Cutting Knife** | Head knife / round knife | *Couteau demi-lune* | *Kawa-bocho* (革包丁) | Primary bench blade for straight cuts, curves, and freehand skiving. |
| **Buckle Fold Tab** | Chape / turnback | *Chape* / *Enchapure* | *Koma* / *Orikaeshi* | Folded leather tab wrapping around a buckle bar or D-ring to anchor hardware. |
| **Belt Keeper Loop** | Keeper (fixed / floating) | *Passant* (*fixe* / *coulissant*) | *Sarukawa* (サル革) | Leather loop retaining the belt tail past the buckle. |
| **Buckle Prong** | Prong / tongue / pin | *Ardillon* | *Tsukubo* (つく棒) | Hinged metal pin engaging sizing holes in the belt billet. |
| **Piping / Edge Binding** | Piping / French binding | *Passepoil* (piping) / *Bordé* (binding) | *Tamabuchi* (玉縁) | Leather strip wrapped around a cord (*piping*) or folded across a raw seam (*binding*). |

---

## 2. Pattern Drafting, Layout, Cutting, Clicker Dies & Lasers

### 2.1 Pattern Drafting & Geometry Terms

- **Grain Line / Spine Arrow:** Directional vector on every 2D pattern piece locking its alignment parallel (`0°`) to the hide backbone (`L-04`).
- **Seam Allowance (`SA`):** Extra margin beyond the stitch line to the cut edge (typically `3.0–3.5 mm` on wallets/dress belts, `4.0–4.5 mm` on heavy/gun belts, `5.0–8.0 mm` on turned bags).
- **Trim Allowance (*Overcut*):** Extra `2–4 mm` left on an oversized lining or outer layer during glue-up so both glued layers can be sliced flush together after assembly (**trim-after-glue** produces razor-clean aligned edges).
- **Turn / Fold Allowance:** Extra perimeter margin (`5–7 mm` on wallets; `8–12 mm` on bags) skived thin to fold 180° for *rembordé* turned edges.
- **Alignment Notch / Witness Mark:** Small triangular `V`-nick or center-tick cut into seam allowances (`AlignmentNotch` in `pattern-schema.ts`) ensuring long curved gussets and laminated belt plies stay synchronized during glue-up.
- **Unrolling (`UnrollSrf`) vs. Flattening (`Squish`):**
  - **Developable Surface (Gaussian curvature $K = 0$):** Cylinders, cones, straight gussets, and simple rolled straps unroll to 2D with zero geometric distortion (`<= 0.05 mm` edge error).
  - **Doubly-Curved Surface ($K \neq 0$):** Molded holsters, wet-formed cases, and curved shoe vamps cannot unroll isometrically; they require **strain-compensated flattening** (LSCM + asymmetric ARAP in `@sjcad/leather/unroll`) that reports localized tension/compression stretch % against hide stretch limits.

### 2.2 Hand Cutting & Strap-Cutting Tools

- **Head Knife / Round Knife (*Demi-Lune*):** Crescent-shaped double-edged saddlery blade pushed forward in a rocking motion for crisp inside curves, tight radii, and controlled skiving.
- **Japanese Leather Knife (*Kawa-bocho*):** Single-bevel (chisel-ground) flat carbon/blue-steel blade ideal for surgical straight cuts against a cork-backed steel ruler and feathered bench skiving.
- **Clicker Knife (Curved / Hooked Blade):** Short replaceable curved steel blade modeled after factory pattern-clicking knives; rides flush against rigid brass/acrylic templates.
- **Draw Gauge:** T-handled graduated brass/steel strap cutter pulled *toward* the maker along a straight hide edge to slice uniform belt blanks.
- **Plough Gauge (Plow Gauge):** Heavy wooden-fenced saddler's strap cutter pushed *forward* away from the body; excels on thick `10–15 oz` English bridle and skirting leather without wandering.
- **Wooden Strap Cutter (Tandy / Weaver style):** Lightweight pull-through slotted handle with replaceable razor blade for medium-weight veg-tan straps.

### 2.3 Clicker Presses & Die Cutting Engineering (`OR-02`, `OR-11`)

Your shop operates **20-ton** and **Herman Schwabe 40-ton** hydraulic clicker presses (`OWNER-INPUTS.md` §2). Choosing the right die type, bevel, and tonnage prevents blade blowouts, distorted parts, and press overload.

| Die Class | Construction & Standard Height | Bevel & Accuracy | Typical Lifespan | Best Production Role |
| :--- | :--- | :--- | :---: | :--- |
| **Steel-Rule Die (SRD)** | Hardened Swedish/strip cutting steel (`2 pt`–`4 pt` thick, height `19 mm` / `0.75"` or `23.8 mm` / `0.937"`) bent and embedded in laser-cut birch plywood or acrylic board with ejection foam. | Center bevel (CB) or Side bevel (SB); `±0.25–0.50 mm` tolerance; slight flex on very thick hides. | `10,000–50,000` strikes | Low-to-medium runs, wallets, watch straps, multi-size belt prototypes, custom DXF orders. |
| **Forged / Solid Machined Clicker Die** | Drop-forged or CNC-machined monolithic tool steel, typically **`32 mm` (`1.25"`)** or `19 mm` tall; open hollow center lets cut parts pass upward through the die. | **Side/Single Bevel** (flat outside, angled inside drop) eliminates outward part distortion on thick leather; `±0.10 mm` precision. | `100,000–500,000+` strikes | High-volume belt end/tip dies, buckle-slot dies, heavy `10–15 oz` bridle/holster production. |

#### Die Bevel Types
- **Center Bevel (Double Bevel, CB):** Symmetrical V-edge; durable general-purpose rule, slightly wedges thick leather outward on both sides.
- **Side Bevel (Single Bevel, SB):** Flat vertical face on the part side, angled bevel on the waste side; produces square, distortion-free precision edges.
- **Long Bevel (LB / Long Center / Long Side):** Shallower taper angle reduces required cutting tonnage on dense `10–14 oz` veg-tan hides, though slightly more delicate against hard cutting pads.

#### Clicker Press Tonnage Formula (`OR-11`)
$$\text{Required Tonnage (US Short Tons)} = \frac{L_{\text{rule (in)}} \times F_{\text{shear (lb/in)}}}{2000} \times K_{\text{rubber}}$$
- **Rule of Thumb Shear Factor ($F_{\text{shear}}$):** `300–500 lb per linear inch` of cutting rule for leather (`~300 lb/in` for soft `3–4 oz` chrome-tan; `~400–500 lb/in` for dense `10–14 oz` veg-tan bridle/harness).
- **Ejection Rubber/Foam Factor ($K_{\text{rubber}}$):** Multiply by **`1.15–1.20`** when dense ejection foam/rubber lines the blade.
- **Example (40" Full-Perimeter Belt Die in 10 oz Bridle):** Total cutting rule `≈ 95 in` (outline + slot + 5 holes) × `450 lb/in` × `1.15` ÷ `2000` = **`24.6 tons`** -> exceeds a `20-ton` press (requires cutting in two hits or running on the **40-ton Herman Schwabe**!).
- **Die-Maker DXF Rules (`OR-02`):** Closed polylines/arcs, **`0.000 mm` kerf** (zero offset), `1:1` scale (`R12` / `AC1015`), distinct layers for outer cut rule, internal punch tubes (`3/16"`, oval/teardrop, oblong slot), and non-cutting alignment notches.

### 2.4 Laser Cutting Terminology (`OR-07`, `OR-10`)

- **Kerf:** Width of leather vaporized by the CO₂ laser beam (published baseline `~0.14 mm` on `1.4 mm` hide; verify per leather/thickness via the `50.00 mm` square-and-hole coupon test in `MEASUREMENT-KIT.md`: $\text{Kerf} = (\text{Hole} - \text{Part}) / 2$).
- **Kerf Compensation:** Offsetting outer cut contours *outward* by `+kerf/2` and inner holes *inward* by `-kerf/2` so finished physical dimensions match CAD nominals `1:1`.
- **Edge Char / Soot:** Carbonized dark residue along laser-cut leather edges; wipe with mild soap/alcohol or lightly sand (`320–400 grit`) before burnishing or edge-painting. *Never laser-cut PVC/vinyl synthetic leather* (releases corrosive/toxic HCl gas) and avoid high-power chrome-tan cutting without heavy fume extraction (trace hexavalent chromium risk).
- **Pass-Through Tiling (`OR-10`):** Splitting long belt patterns exceeding the laser bed (`> 1016 mm` on a Trotec Speedy 400 class bed — i.e., US belt sizes `34"–60"` up to `1714.5 mm`) into registered multi-tile SVG/DXF segments with fiducial crosshairs.

---

## 3. Thinning, Splitting, Skiving & Edge Finishing Pipelines

### 3.1 Splitting vs. Skiving

- **Splitting:** Reducing the thickness of an *entire panel or strap uniformly* from face to flesh across its full width using a **band-knife splitter** (factory precision `±0.1 mm`) or **bench pull-through / crank blade splitter** (e.g., Landis, Weaver, Osborne).
- **Skiving (*Parage*):** Reducing thickness *locally* along an edge, fold, lap joint, or end tab so overlapping layers remain sleek and bend without cracking.

#### Standard Skiving Profiles (`SkivingZone` in `skiving-and-hardware.ts`)

| Skive Profile | Geometry Cross-Section | Target End Thickness | Primary Use |
| :--- | :--- | :---: | :--- |
| **Linear Bevel / Taper Skive** | Smooth angled ramp tapering from full thickness to thin margin over `10–25 mm`. | `0.6–1.2 mm` | Belt chape turnbacks (`F`), strap laps, gusset joins, pocket edges. |
| **Feather Skive (Zero-Edge)** | Tapers all the way down to a paper-thin `~0.2–0.3 mm` invisible feathered edge. | `0.2–0.3 mm` | Overlap splices (e.g., 3-piece Shell Cordovan belt seams), invisible T-slot pockets. |
| **Folded-Edge Skive (*Rembordé*)** | Flat step-down channel along perimeter (`6–10 mm` wide) with sharp shoulder at the fold line. | `0.4–0.6 mm` | Luxury turned-edge bifold wallets, watch straps, formal lined belts. |
| **Lap / Step Skive (Rabbet)** | Uniform flat recessed shelf along one side of a strap end. | `50%` of strap thickness | Flush butt/lap joints where two joined ends equal one strap thickness. |
| **French / Channel Skive** | Narrow U-shaped trench carved along a fold crease line (via French skiver or U-gouge) leaving outer leather thick. | `40–50%` at fold hinge | Clean 90°–180° crisp bends in thick `9–12 oz` bridle chapes or structured box bags. |

#### Skiving Machinery
- **Bell Skiver (*Pareuse*, e.g., Fortuna / NP-4 / Cobra NP-10):** Industrial benchtop machine using a spinning circular cup-shaped ("bell") blade, presser foot, and stone/steel feed roller to execute repeatable bevel, step, and folded-edge skives in seconds.
- **Hand Skiving Knife / French Edger / Safety Beveler:** Manual bench tools for fine localized adjustments and small runs.

### 3.2 Edge Finishing Pipelines Compared

```mermaid
flowchart TD
    CUT["Clean Cut Edge (Flush-trimmed after glue-up)"] --> CHOICE{"Tannage & Style?"}

    CHOICE -- "Veg-Tan / Veg-Retan (Raw Edge)" --> B1["1. Edge Bevel (#1-#4 Edger rounds 90° corners)"]
    B1 --> B2["2. Progressive Sanding (240 -> 400 -> 800 grit)"]
    B2 --> B3["3. Edge Creasing (Heated fileteuse or cold creaser)"]
    B3 --> B4["4. Burnish / Astiquage (Water / Tokonole / CMC / Gum Trag + Canvas or Wood Slicker)"]
    B4 --> B5["5. Wax Seal (Beeswax / Columbus wax + friction buff)"]

    CHOICE -- "Chrome-Tan / Luxury Dress (Coupe Franche)" --> P1["1. Edge Bevel (Light #0-#1 or square)"]
    P1 --> P2["2. Sand Flat (320 grit) + Primer / Base Coat"]
    P2 --> P3["3. Heated Fileteuse Smoothing (Melts & levels edge paint)"]
    P3 --> P4["4. Sand Smooth (400-800 grit) + 2nd/3rd Color Coats"]
    P4 --> P5["5. Final Matte/Satin Topcoat + Paraffin/Beeswax Buff"]

    CHOICE -- "Turned Edge (Rembordé)" --> R1["1. Perimeter Skive (0.4-0.6 mm, width 6-10 mm)"]
    R1 --> R2["2. Adhesive + Notch/Pleat Corners (Curve relief)"]
    R2 --> R3["3. Fold 180° Over Core/Liner + Hammer Flat"]
    R3 --> R4["4. Stitch & Heat-Crease (Zero raw edge exposed)"]
```

- **Edge Beveler (Edger):** Slotted groove blade sized `#0` (`~0.4 mm`, thin wallets/watch straps) through `#5` (`~2.0 mm`, heavy `12–14 oz` harness/saddlery) that shaves sharp `90°` corners into a rounded profile.
- **Edge Creaser (*Fileteuse* / *Fer à Filet* / *Formoir*):** Electric temperature-controlled brass tip (e.g., Regad, Campbell-Randall) or manual tool that embosses a crisp parallel line `1.5–2.5 mm` from the edge while compressing edge fibers.
- **Burnishing Agents:**
  - **Plain Water:** Classic veg-tan friction burnish (compresses collagen fibers, darkens slightly).
  - **Tokonole (Seiwa, Japan):** Water-based resin/wax/gum emulsion — fast, glass-smooth, flexible, non-flaking (industry bench favorite).
  - **Gum Tragacanth / CMC (Carboxymethyl Cellulose):** Traditional plant-gum mucilage for clean organic burnishing.
  - **Beeswax / Paraffin / Carnauba:** Final hydrophobic friction seal.

---

## 4. Stitching, Pricking Irons, Needles, Threads & Machine Sewing

### 4.1 Hand Stitching vs. Machine Lockstitch Anatomy

```mermaid
flowchart LR
    subgraph HAND["Hand Saddle Stitch (Point Sellier)"]
        direction TB
        H1["Two needles pass through EVERY hole from opposite sides"]
        H2["Continuous figure-eight interlock inside leather thickness"]
        H3["Failure mode: If 1 thread breaks, adjacent stitches STAY LOCKED"]
    end

    subgraph MACH["Industrial Machine Lockstitch (Cobra Class 4)"]
        direction TB
        M1["Top needle thread loops around bottom bobbin shuttle thread"]
        M2["Lock knot sits centered mid-thickness (balanced tension)"]
        M3["Failure mode: High production speed (3-22 SPI), requires back-tacking at ends"]
    end
```

### 4.2 Hand Stitching Tools & Styles

- **Saddle Stitch (*Point Sellier*):** Two blunt **harness needles** (John James `002`–`004`) on opposite ends of one waxed thread passed alternately through pre-punched holes. *Casting* (looping the second needle over/under the first inside the hole) locks the diagonal slant on both front and back faces.
- **Box Stitch / Mitred Corner Stitch:** Joining two thick pieces at a `90°` butt/mitered angle by entering the face and exiting through the thickness edge (used for structured trays, cases, and leather boxes).
- **Butt / Baseball / Cross Stitch:** Joining two edges side-by-side flat without overlapping (steering wheel wraps, heavy handle covers).
- **Stitching Pony / Stitching Clam:** Bench or leg-clamped wooden vise holding the leather vertically so both hands stay free for two-needle saddle stitching.
- **Pricking Iron (*Griffe*) vs. Stitching Chisel:**
  - **Traditional French Pricking Iron:** Tapered angled teeth originally used to *mark* the top surface (`~1–2 mm` deep), followed by piercing through with a **diamond awl**. Modern **reverse/European irons** (Sinabroks, KS Blade, Kevin Lee, Crimson Hides) feature polished slim teeth engineered to punch cleanly all the way through thin-to-medium stacks.
  - **Japanese Diamond Chisel (*Hishime-uchi*):** Diamond-cross-section prongs designed to punch completely through leather.
  - **Round Dent / Punch Iron:** Circular holes for rugged straight-line utility stitching (zero slant).
- **Stitch Groover vs. Wing Divider:**
  - **Wing Divider:** Scribes a subtle non-cutting guide line parallel to the edge without weakening the grain layer (preferred for fine goods and watch straps).
  - **Stitch Groover:** Carves a recessed channel into thick veg-tan (`8–14 oz` belts, holsters, saddles) so thread sits *below* the grain surface, protecting it from abrasion.
- **Overstitch Wheel:** Spiked brass wheel rolled over finished hand or machine stitches to seat thread deeply, even out stitch tension, and close punched holes cleanly.

### 4.3 Hand Pricking Iron Pitch, SPI & Thread Diameter Matrix

Conversion law: $\text{Pitch (mm)} = \frac{25.4}{\text{SPI}}$ and $\text{SPI} = \frac{25.4}{\text{Pitch (mm)}}$.
*(ADR 006 canonical SJ Cad hand pitches: `2.7, 3.0, 3.38, 3.85, 4.0, 5.0 mm`.)*

| Iron Pitch (`mm`) | Exact SPI | Recommended Thread Ø (`mm`) | Fil Au Chinois (Linen) | Ritza 25 Tiger (Flat Poly) | Vinymo MBT (Round Bonded) | Primary Applications |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`2.70 mm`** | `9.41` | `0.30–0.40 mm` | `#632` (`0.43 mm`) / `#832` (`0.35 mm`) | — | `#8` (`~0.40 mm`) | Bespoke watch straps (`LG-5`), ultra-fine luxury SLGs |
| **`3.00 mm`** | `8.47` | `0.35–0.45 mm` | `#632` (`0.43 mm`) | — | `#8` (`~0.40 mm`) | Luxury cardholders, watch straps, slim bifold interiors |
| **`3.38 mm`** | `7.51` | `0.45–0.55 mm` | `#532` (`0.51 mm`) | `0.6 mm` | `#5` (`~0.55 mm`) | Classic French *maroquinerie* wallets (`LG-2`), clutches, dress belts |
| **`3.85 mm`** | `6.60` | `0.55–0.65 mm` | `#432` (`0.57 mm`) | `0.6 mm` | `#5` (`~0.55 mm`) | Dress belts, structured totes, notebook covers, medium bags |
| **`4.00 mm`** | `6.35` | `0.60–0.70 mm` | `#332` (`0.63 mm`) | `0.6–0.8 mm` | `#5` / `#1` | Everyday belts, messenger bags, dopp kits (`LG-3`) |
| **`5.00 mm`** | `5.08` | `0.75–1.00 mm` | `#232` (`0.72 mm`) | `0.8–1.0 mm` | `#1` (`~0.75 mm`) | Heavy bridle/gun belts (`LG-1`), holsters (`LG-4`), sheaths, saddlery |

### 4.4 Industrial Machine Sewing & Cobra Class 4 Engineering (`OWNER-INPUTS.md` §2 & §3.3)

The **Cobra Class 4** is a heavy-duty **compound-feed (unison / triple-feed) walking-foot cylinder-arm** leather sewing machine (`3–22 SPI`, sewing capacity `6 oz` up to `7/8 in` / `22.2 mm` stack).
- **Compound / Triple Feed:** Bottom feed dog, alternating presser foot, and needle move *in unison* to advance sticky or multi-ply laminated leather without ply-shifting.
- **Cylinder Arm:** Narrow cantilevered cylindrical bed allows sewing 3D tubes, holsters, bag gussets, and belt keepers that cannot lay flat on a flatbed table (can convert to flatbed via attachable tabletop).
- **Needle System:** **System `794`** (also cross-listed as `7x4` for leather cutting points, `7x3` for round cloth/webbing points, `DYx3`). Standard lighter industrial needles (`135x16` / `DPx16`) do **NOT** fit the Class 4.

#### Leather Cutting Needle Point Profiles (Schmetz / Groz-Beckert)

| Point Code | Cross-Section & Cut Angle | Stitch Visual & Strength | Best Application |
| :---: | :--- | :--- | :--- |
| **`LR`** *(Reverse Twist)* | Lens blade rotated **`45°` right** to feed direction. | **Classic slanted saddle-stitch look**; thread sits slightly elevated & decorative. | **Primary choice for belts**, wallets, bags, straps, holsters. |
| **`LL`** *(Twist Point)* | Lens blade rotated **`45°` left** to feed direction. | Straight, slightly recessed seam; thread fills cut tightly. | Soft-to-medium chrome/veg leather, multi-directional curves, footwear uppers. |
| **`S`** *(Narrow Cross / Wedge)* | Narrow straight blade **`0°` inline** (or narrow transverse variant depending on brand: verify package diagram — Groz-Beckert `S` = straight inline, Schmetz `S` = narrow wedge). | Razor-straight continuous line; very high tear-out resistance when stitches aren't overcrowded. | Hard dense veg-tan bridle, heavy saddlery, thick multi-ply belts. |
| **`D`** *(Triangular)* | Three-sided triangular cutting point. | Wide, bold straight stitch holes; slices smoothly through tough dry hides. | Heavy harness, tough chrome-tan luggage, dense boot stacks. |
| **`R`** *(Round / Normal)* | Non-cutting tapered round cone (`7x3`). | Pushes fibers aside instead of cutting. | Nylon webbing, canvas, Biothane — **avoid on thick veg-tan leather** (causes skipped stitches & needle deflection). |

#### Cobra Class 4 Thread, Tex, Needle & SPI Reference Matrix (`REFERENCE-SPECS.md` §2.1–§2.2)

| Bonded Nylon / Poly Size | Metric Tex | Diameter (`mm`) | Breaking Strength (`lb`) | System `794` Needle (US / Metric `Nm`) | Owner Standard SPI (`OWNER-INPUTS.md`) | Typical Shop Product |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`#69`** | `Tex 70` | `~0.29 mm` | `~11 lb` | `#18–#19` (`Nm 110–120`) *(better on Class 26)* | `8–10 SPI` (`2.54–3.18 mm`) | Fine watch straps (`LG-5`), delicate wallet liners |
| **`#138`** | `Tex 135` | `0.414 mm` | `22 lb` | `#22–#23` (`Nm 140–160`) | `7–8 SPI` (`3.18–3.63 mm`) | Thin bifold wallets (`LG-2`), light dress straps |
| **`#207`** | `Tex 210` | `0.508 mm` | `32 lb` | `#24–#25` (`Nm 180–200`) | `6–7 SPI` (`3.63–4.23 mm`) | **Dress belts (`LG-1`)**, bags (`LG-3`), medium straps |
| **`#277`** | `Tex 270` | `0.587 mm` | `45 lb` | `#25–#26` (`Nm 200–230`) | `5–6 SPI` (`4.23–5.08 mm`) | **Standard/heavy gun belts**, holsters (`LG-4`), sheaths |
| **`#346`** | `Tex 350` | `0.633 mm` | `50 lb` | `#26–#27` (`Nm 230–250`) | `4–5 SPI` (`5.08–6.35 mm`) | **Extreme heavy/steel-core gun belts**, heavy saddlery |
| **`#415`** | `Tex 400` | `~0.75 mm` | `~62 lb` | `#27–#28` (`Nm 250–280`) | `3–4 SPI` (`6.35–8.47 mm`) | Heavy harness, draft tack (verify hook/bobbin clearance) |

> [!TIP]
> **Top vs. Bobbin Thread Rule:** On a Cobra Class 4, stepping the **bobbin thread one size smaller** than the top thread (e.g., `#277` top with `#207` bobbin, or `#346` top with `#277` bobbin) pulls the lock knot cleanly inside the leather core, doubles bobbin yardage, and produces an ultra-clean flesh-side seam!

---

## 5. Construction Methods, Lamination, Gussets, Molding & Tooling

### 5.1 Multi-Layer Lamination & Core Stiffeners (`OR-06`)

- **Single-Ply Strap:** One full-thickness strip (`9–14 oz`) cut from a dense bend; flesh side slicker-burnished with Tokonole/gum tragacanth.
- **Two-Ply Lined Construction:** Grain face (`4–7 oz`) bonded flesh-to-flesh with a smooth full-grain liner (`3–7 oz`, e.g., calfskin, Zermatt, horsebutt, or cross-grain steerhide), stitched continuously around the perimeter. Eliminates raw flesh rub and cuts stretch in half.
- **Tri-Layer Steel-Core / Polymer-Core Belt:** Face leather + internal **spring-steel / 301 stainless steel (`0.6–0.8 mm`)** or **Kydex/Nylon stiffener strip** + liner leather. The core stops **`25–40 mm` short of the buckle fold** (so the chape bends smoothly) and sits inset **`4–6 mm` from both strap edges** so sewing needles stitch strictly through leather, never striking steel!
- **Raised / *Bombé* / Padded Construction:** A central skived leather, felt, or compressed-paper core (*âme*) narrower than the stitch lines is cemented between face and liner; the face leather is boned tightly down around the core shoulders with a **bone folder** before stitching, creating a sculpted domed crown (Hermès dress belts, padded watch straps `LG-5`).
- **Reinforcement Interlinings (Wallets & Bags):**
  - **Salpa (Bonded Leatherboard):** Flexible, skivable regenerated leather fiber sheet (`0.4–1.0 mm`) giving crisp body to bags and belt cores.
  - **Velodon / Anti-Stretch Tape:** Ultra-thin (`0.15 mm`) non-woven polyester reinforcement bonded behind watch-strap spring-bar folds, wallet pockets, and bag handles to eliminate permanent stretch.
  - **Bontex / Texon / Bag Stiffener:** Cellulose fiberboard for structured briefcase bottoms and rigid panels.

### 5.2 Bag Gussets, Welts & Seam Architectures (`LG-3`)

- **One-Piece Continuous Gusset:** Single strip wrapping left side, bottom, and right side in one continuous seam.
- **Three-Piece Gusset:** Separate bottom base panel joined to left and right side gussets (reduces waste on large hides and reinforces load-bearing bottoms).
- **Accordion / Pleated Gusset:** Folded `M`-shaped multi-compartment side panel expanding dynamically with contents.
- **Boxed Corner:** Square notch cut out of flat panel corners; pulling adjacent edges together creates 3D depth without a separate gusset piece.
- **Welt:** Narrow sacrificial leather strip sandwiched between two outer layers along a seam — mandatory in **knife sheaths** (prevents the blade edge from severing the stitching) and structural **piped seams**.
- **Turned (*Piqué Retourné*) vs. Outseamed (*Sellier*):** Turned bags conceal stitch lines inside for soft rounded corners; outseamed bags expose crisp painted/burnished edges for architectural rigidity.

### 5.3 Wet Molding, Casing & Leather Tooling (`LG-4`)

- **Casing:** Dampening unfinished vegetable-tanned leather with clean water and letting it rest until the surface returns nearly to its dry color while the internal corium remains cool and damp. Proper casing yields crisp tool impressions and burnished dark relief; too wet makes leather mushy, too dry resists impression.
- **Wet Molding / Wet Forming:** Stretching cased veg-tan leather tightly over a 3D wooden, Delrin, or 3D-printed **mold buck/form** (using clamps, vacuum bag, or bone folder) and drying at moderate warmth (`35–45 °C`). Once dry, collagen fibers lock rigidly into the 3D shell (holsters, molded watch-roll cases, wet-formed pouches).
- **Carving & Stamping (Western / Sheridan Style):**
  - **Swivel Knife:** Rotating yoke-handle knife carving flowing contour outlines into cased veg-tan.
  - **Beveler Stamp:** Angled textured or smooth stamp hammered along swivel-knife cuts to depress background leather and raise 3D floral/geometric relief.
  - **Pear Shader, Camouflage, Veiner, Seeder, Backgrounder, Basketweave:** Specialized steel stamps creating botanical depth, borders, and geometric textures.

---

## 6. Adhesives, Dyes, Antiques, Conditioners & Chemical Finishes

| Category | Key Products / Chemistries | Craft Mechanics & Rules |
| :--- | :--- | :--- |
| **Solvent Contact Cement** | Barge All-Purpose, Masters, Renia Colle de Cologne (polychloroprene/neoprene) | Apply thin coats to *both* rough-sanded surfaces, allow tack-dry (`3–10 min`), press firmly — instant permanent bond. Strongest hold for heavy belts, shoe soles, and stress points; requires strong ventilation. |
| **Water-Based Contact Adhesive** | Renia Aquilim 315, Ecostick 1816B, Seiwa water glue | Odorless, zero VOCs, brushable, very high bond strength once dried clear and pressed; ideal for indoor bench work on wallets, watch straps, and lined belts. |
| **Leather Dyes** | **Alcohol/Spirit** (Fiebing's Leather Dye), **Oil/Pro Dye** (Fiebing's Pro Dye — superior evenness, minimal drying), **Water-Based** (Eco-Flo, Angelus) | **Dip dyeing** immerses the entire strap for uniform edge-to-edge saturation; **wool dauber / airbrush** allows sunburst/patina shading. Always buff thoroughly after drying to prevent crocking. |
| **Resist / Blockers** | Acrylic Resolene (`50/50` diluted with water), Fiebing's Tan-Kote, Neat-Lac / Wyosheen | Seals dyed leather to block moisture and prevent **antique paste** from staining high carved spots while letting antique settle into deep carved recesses. |
| **Conditioners & Dressings** | **Pure Neatsfoot Oil** (softens dry veg-tan — use sparingly, darkens leather), **Tallow & Beeswax Balms** (Smith's, Skidmore's, Bick 4), **Saddle Soap** (mild glycerin cleanser) | Replenishes lipids lost during dyeing/casing. *Never over-oil structural gun belts or holsters* — excessive oil softens fibers and ruins rigidity! |

---

## 7. Hardware, Fasteners & Metallurgy Encyclopedia

### 7.1 Belt Buckle Families (`buckle-3d-builder.ts`, `R14`)

| Buckle Type | Structural Mechanics | Common Belt Styles | Chape / Attachment Style |
| :--- | :--- | :--- | :--- |
| **Heel-Bar Buckle** | Single rear pivot bar (`heel bar`) anchors BOTH the leather chape and the hinged prong; front of frame supports the engaged prong tip. | Classic heritage, casual, dress (`Buckleguy 1035`, `B8790`). | Leather wraps rear heel bar; oblong slot lets prong pivot. |
| **Center-Bar Buckle** | Frame has a rear bar AND a **central crossbar** where the prong pivots; leather wraps around the center bar while the strap passes cleanly beneath the rear bar (acts as built-in keeper!). | Traditional harness, work, dress (`Buckleguy 1382`). | Chape wraps the *center bar* (`F` must clear rear frame bar). |
| **Roller Buckle** | Heel-bar or center-bar frame fitted with a free-spinning coaxial cylindrical **roller sleeve** on the front bar. | Heavy bridle, gun, work, horse tack (`Buckleguy B1187`). | Reduces friction and abrasion on heavy `10–14 oz` straps during daily cinching. |
| **Garrison Buckle** | Heavy rectangular two-bar military frame with wide bar profile and heavy-duty prong. | Military, work, heavy `1.5"–1.75"` jeans & gun belts. | Often fastened via twin snaps or Chicago screws. |
| **Stirrup / Horseshoe Buckle** | Sculpted arched U-frame echoing equestrian stirrups (e.g., Montblanc, Hermès dress). | Formal dress & luxury suiting (`28–35 mm`). | Slim skived stitched chape. |
| **Plaque / H-Buckle / Box-Frame** | Solid decorative front face with a rear **peg/stud** (Hermès `H` / Constance) or clamping teeth (webbing/ratchet). | Luxury reversible belt kits (`24–38 mm`), formal wear. | Rear stud drops directly into strap sizing holes; reversible straps use snap-free peg holes on both ends or twist-clamp. |
| **Western / Trophy Buckle** | Large ornamental oval/rectangular plaque with a rear wire bail (loop) on one end and a fixed hook/stud on the other. | Western, Ranger 3-piece tapered billets. | Strap attaches to rear wire loop via snap-on chape (`Line 24` snaps or Chicago screws) for easy buckle swapping. |
| **Ratchet / Track Buckle** | Enclosed spring-loaded pawl/lever head clamping onto the cut back end of the strap; pawl engages teeth sewn under the tail. | Micro-adjust dress & EDC gun belts (Kore, Anson). | Screw-clamp or tooth-clamp jaw (zero punched holes). |
| **Watch Tang Buckle (Pre-V / Dress)** | Miniature heel-bar frame (`16 / 18 / 20 / 22 mm`) with flat/chamfered tongue; **spring bar** acts as the pivot axle. | Wristwatch straps (`LG-5`, `HG-1`). | Slim `2–3 mm` skived fold around `Ø1.5–1.8 mm` spring bar. |
| **Deployant (Deployment) Clasp** | Hinged folding metal clasp (butterfly or single-fold) eliminating sharp bending of the strap tail. | Luxury dress & dive watch straps (`LG-5`). | Greatly extends watch-strap lifespan by avoiding daily buckle creasing. |

### 7.2 Rivets, Screws, Snaps & Connectors (`HARDWARE_PRESET_SPECS`)

| Fastener | SJ Cad Preset / Hole Ø | Mechanical Role & Shop Notes |
| :--- | :--- | :--- |
| **Double-Cap Rivet** | `rivet-double-cap` (`Ø3.0 mm` hole, `Ø9.0 mm` cap) | Clean finished dome on both grain & flesh sides; friction-fit stem (light-to-medium shear loads, wallets, bag tabs, dress keepers). |
| **#9 / #12 Copper Rivet & Burr** | `rivet-copper` (`Ø3.6 mm` hole, `Ø12.0 mm` burr) | Solid copper shaft + interference-fit washer (*burr*) hammered down and peened with a rivet setter — **indestructible permanent mechanical joint** for heritage belts, harness, and heavy bags. |
| **Chicago Screw (Sex Bolt)** | `chicago-screw` (`Ø5.0 mm` hole, `Ø10.0 mm` head; `3/16"` post) | Two-piece threaded brass/steel post & slotted screw cap; enables **interchangeable buckles** on heavy/gun belts. *Always apply medium-strength blue threadlocker (`Loctite 242/243`) to prevent vibrating loose!* |
| **Line 20 / Line 24 Snaps** | `snap-line-20` (`Ø3.2 mm`) / `snap-line-24` (`Ø3.8 mm`) | Ring-spring heavy snaps; Line 20 for `5–7 oz` wallets/pouches, Line 24 for `8–10 oz` removable belt chapes & holsters. |
| **Sam Browne / Button Stud** | `sam-browne-stud` (`Ø4.0 mm` post hole) | Ball-head threaded brass post engaging a **keyhole slit** (round punch + short radial slit) — silent, slim, classic saddlery closure. |
| **Grommet & Eyelet** | `grommet-eyelet` (`#0` = `Ø6.35 mm` hole) | Metal-lined reinforcement ring preventing cord wear or hole tearing. |
| **D-Ring / O-Ring / Swivel Snap** | Bag hardware (`19 / 25 / 32 / 38 mm` inside width) | Load-bearing strap anchors; always verify **wire thickness** matches strap chape fold clearance. |

### 7.3 Hardware Metallurgy & Foundry Casting Reference (`OWNER-INPUTS.md` §3.5)

- **Solid Cast Brass (`C83600` Red Brass / `C85700` Yellow Brass / Low-Lead `< 90 ppm`):** Heirloom standard; never rusts, ages gracefully, melts/casts cleanly in perforated investment flasks (`1.30–1.55%` metal shrink; add resin/investment scale via `OR-03`).
- **Silicon Bronze (`C65500`) & Aluminum Bronze (`C95400`):** Higher tensile strength & marine corrosion resistance (`1.05–2.10%` shrink).
- **316L Stainless Steel:** Maximum tensile strength, zero tarnish, hypoallergenic (ideal for watch cases, watch tang buckles, and heavy gun-belt roller buckles).
- **Zinc Alloy / Zamak (Die-Cast):** Economical mass-market plated hardware; brittle under impact and prone to plating flake — avoid for heirloom gun/bridle belts.
- **Surface Platings & Finishes:** Natural/Tumbled Brass, Antique Brass, Polished Nickel, Brushed Satin Nickel, **Palladium** (hypoallergenic luxury silver-white finish used by Hermès/Montblanc), **PVD Black** (Physical Vapor Deposition titanium-carbide vacuum coating — far tougher than black paint/enamel).

---

## 8. SJ Cad CAD/CAM Parameter & Layer Crosswalk

| Traditional Bench Concept | SJ Cad Package / Module | Exact Engineering Field / Constant |
| :--- | :--- | :--- |
| Leather Weight (`oz`) & Thickness | `@sjcad/leather` (`hide-library.ts`) | `LEATHER_OZ_TO_MM = 25.4 / 64` (`0.396875 mm/oz`); split `±0.2 mm` / unsplit `±0.4 mm` |
| Cobra Class 4 Stitch Density (`SPI`) | `@sjcad/leather` (`stitch-line.ts`) | `COBRA_CLASS_4_SPI_MIN = 3`, `MAX = 22`; `MACHINE_SPI_PRESETS` (`4–10 SPI`) |
| Hand Pricking Iron Pitches | `@sjcad/leather` (`stitch-line.ts`) | `PRICKING_IRON_PITCHES_MM = [2.7, 3.0, 3.38, 3.85, 4.0, 5.0]` |
| Pricking Iron / Needle Geometry | `@sjcad/leather` (`stitch-line.ts`) | `StitchPunchGeometry`: `'french-slit' \| 'french-slant' \| 'diamond' \| 'round'` |
| Skiving & Turned-Edge Zones | `@sjcad/leather` (`skiving-and-hardware.ts`) | `evaluateSkivingZone()` -> `score`/`pen` polygon + `crease` fold segment |
| Hardware Holes & Cap Clearances | `@sjcad/leather` (`skiving-and-hardware.ts`) | `HARDWARE_PRESET_SPECS` (11 presets -> `cut` + `construction` layers) |
| Multi-Layer / Steel-Core Lamination | `@sjcad/leather` (`laminated-layers.ts`) | `buildLaminatedPatternStack()` (`OR-06` per-layer offsets & core inset) |
| SVG / DXF Machine Operation Layers | `@sjcad/interchange` (`DEFAULT_LEATHER_LAYER_MAPPING`) | `cut`, `score`, `engrave`, `stitch`, `pen`, `knife`, `crease`, `construction` |
| Clicker Die Output & Tonnage | `@sjcad/interchange` (`OR-02`, `OR-11`) | Closed R12/AC1015 contours, `0` kerf, total cutting rule length & 20T/40T tonnage check |
| Laser Bed Kerf & Pass-Through Tiling | `@sjcad/interchange` (`tiled-export.ts`, `OR-07`, `OR-10`) | `DEFAULT_LASER_BED_MM = 1016 × 610 mm`; `exportTiled2D()` with registration fiducials |

---

*Previous Volume:* [Volume 1 — Leather Terminology](./01-leather-terminology.md) · *Next Volume:* [Volume 3 — Leather Belt Sizing & Sizes](./03-belt-sizing-and-sizes.md) · [Back to Master Index](./README.md)
