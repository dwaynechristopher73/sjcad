# Volume 1 — Complete Leather Terminology & Material Science Reference

> **Part of:** [SJ Cad Leather Knowledge Base](./README.md)
> **Scope:** Hide biology & cross-sectional anatomy, legal grain grades (ISO 15115 / FTC 16 CFR Part 24), bovine/equine/exotic hide cut maps, tanning chemistry & beamhouse operations, tannery surface finishes, physical/mechanical properties (`oz`/`mm`/tolerances/temper), hide grading & defects, and global benchmark tannery profiles.
> **SJ Cad Integration:** Feeds `@sjcad/leather` (`hide-library.ts`, `OR-13`), 3D-to-2D flattening presets (`unroll/hide-flatten-preset.ts`), and backbone-aligned 2D nesting (`nesting/nester.ts`, `L-04`).

---

## Table of Contents

1. [Biological Hide Anatomy & Cross-Sectional Layers](#1-biological-hide-anatomy--cross-sectional-layers)
2. [Grain Grades, Legal Definitions & Marketing Myths](#2-grain-grades-legal-definitions--marketing-myths)
3. [Hide Cut Maps & Anatomical Topography](#3-hide-cut-maps--anatomical-topography)
4. [Animal Species & Exotic Leathers](#4-animal-species--exotic-leathers)
5. [The Tanning Pipeline & Beamhouse Chemistry](#5-the-tanning-pipeline--beamhouse-chemistry)
6. [Tannery Finishes, Textures & Surface Treatments](#6-tannery-finishes-textures--surface-treatments)
7. [Physical & Mechanical Properties (Weight, Tolerance, Temper & Aging)](#7-physical--mechanical-properties-weight-tolerance-temper--aging)
8. [Hide Area Measurement, Grading, Yield & Natural Defects](#8-hide-area-measurement-grading-yield--natural-defects)
9. [Global Benchmark Tanneries & Tannage Profiles](#9-global-benchmark-tanneries--tannage-profiles)

---

## 1. Biological Hide Anatomy & Cross-Sectional Layers

Raw animal skin (*hide* for large animals like cattle/horses; *skin* for smaller animals like calves, goats, sheep, or reptiles) consists of three primary biological strata. Only the middle **dermis** becomes leather; the epidermis and subcutaneous tissue are chemically and mechanically removed in the tannery beamhouse.

```mermaid
flowchart TD
    E["Epidermis & Hair (Removed in Liming/Unhairing)"]
    subgraph DERMIS["Dermis (Becomes Leather)"]
        direction TB
        G["Papillary / Grain Layer (Upper ~15-20% of thickness: ultra-dense, fine horizontal collagen fibers + hair follicles)"]
        J["Grain-Corium Junction (Transition boundary; splitting below this removes natural grain)"]
        C["Reticular / Corium Layer (Lower ~80-85% of thickness: coarse, interwoven 3D collagen fiber bundles providing tensile strength)"]
    end
    S["Subcutaneous Tissue / Hypodermis (Fat & meat; removed in Fleshing)"]

    E --> G
    G --> J
    J --> C
    C --> S

    G -.-> FG["Full-Grain (Intact Grain + Corium)"]
    G -.-> TG["Top-Grain / Corrected (Sanded Grain Surface + Corium)"]
    C -.-> SP["Split / Drop Split / Suede (Corium Only; No Natural Grain)"]
```

### Key Cross-Sectional Terms

| Term | Anatomical Meaning | Craft & Engineering Significance |
| :--- | :--- | :--- |
| **Grain Side (Hair Side)** | Outermost surface of the papillary layer exposed after hair removal; contains natural follicle pore patterns. | Highest abrasion resistance, tightest fiber interlock, burnishes smoothly, develops natural patina. |
| **Flesh Side** | Underside of the corium facing the animal's body. | Fibrous, nappy texture; either resin-backed, slicker-burnished (Tokonole/gum tragacanth), or concealed with a lining (e.g., Zermatt calfskin, horsebutt). |
| **Corium (Reticular Layer)** | Thick central collagen network making up 80–85% of hide thickness. | Primary load-bearing tensile skeleton. Fiber weave angle determines stretch vs. firmness (tight high-angle weave in the bend; loose horizontal weave in the belly). |
| **Grain-Corium Junction** | Interface between fine papillary fibers and coarse corium bundles. | Weak plane if poorly tanned or stressed; delamination or separation here causes **loose grain** (*pipeyness*). |
| **Splitting Plane** | Horizontal cut made by a **band-knife splitting machine** to slice a thick hide into a **grain split** (upper) and one or more **flesh/drop splits** (lower). | Controls final hide weight (`oz`/`mm`) to `±0.5 oz` (`±0.2 mm`) on leveled panels (`OWNER-INPUTS.md` §3.1). |
| **Equine Shell Membrane** | Non-porous, ultra-dense fibrous sub-dermal layer located exclusively beneath the dermis in two oval pockets on the equine rump. | Exposed by shaving away overlying grain and flesh layers to produce **Shell Cordovan** — rolls instead of creasing. |

---

## 2. Grain Grades, Legal Definitions & Marketing Myths

Global technical vocabulary is governed by **ISO 15115:2019** (*Leather — Vocabulary*) and **EN 15987**, while US commercial marketing is policed under **FTC 16 CFR Part 24** (*Guides for Select Leather and Imitation Leather Products*). Understanding the gap between **technical grade** and **retail marketing buzzwords** prevents costly material mistakes.

### 2.1 Authoritative Material Grade Classification

| Grade / Material | Structural Origin | Surface Treatment | ISO 15115 / FTC 16 CFR Part 24 Status | Structural Suitability (Belts & Goods) |
| :--- | :--- | :--- | :--- | :--- |
| **Full-Grain** | Entire intact papillary (grain) layer + corium; *may* be split from the flesh side to reduce thickness. | **Unbuffed / unsanded** grain surface; natural pores, healed marks, and growth lines remain intact. | Highest technical grade. If embossed to imitate another species, true species must be disclosed (FTC). | **Gold Standard.** Mandatory for heirloom belts, saddlery, holsters, watch straps, and unlined straps (`OWNER-INPUTS.md`). |
| **Top-Grain (Corrected / Snuffed)** | Upper grain layer + corium, with the topmost hair-cell surface mechanically sanded/buffed away. | Buffed to remove scars/defects, then finished with pigment coats and/or embossed artificial grain plates. | Authentic upper-layer leather; must not be misrepresented as unbuffed full-grain. | Good for uniform fashion bags, wallets, and dress linings; slightly lower surface abrasion resistance and patina depth than full-grain. |
| **Nubuck** | **Top-grain** leather whose *grain side* has been lightly buffed/sanded to raise a microscopic velvety nap. | Fine velvet nap on the strong papillary side. | Authentic top-grain leather (stronger than suede). | Casual boots, soft watch straps, luxury bag interiors; stains easily unless fluorocarbon/wax protected. |
| **Roughout** | **Full-grain** leather worn/assembled *flesh-side out*, keeping the intact grain layer on the inside. | Unaltered grain hidden inside; nappy corium outside. | Full-grain strength with suede-like exterior aesthetics. | Extreme-duty boots, rugged work bags, holsters (highly abrasion-resistant and puncture-resistant). |
| **Split Leather (Drop Split)** | Lower corium layer(s) remaining after the grain layer is sliced off horizontally. | Fuzzy on both faces unless coated/embossed (**coated split**). | Legally leather under FTC/ISO, **cannot** be called top-grain or full-grain. | Unsuitable as a primary load-bearing belt strap (low tear/hole strength); valid for lightweight linings or suede panels. |
| **Suede** | Usually a **flesh split** (lower corium) buffed/velveted on one or both sides (true *reversed calf* suede retains full thickness). | Open fibrous nap; breathable and pliable. | Authentic split leather (must not be called top-grain unless reversed full-grain). | Linings, soft pouches, footwear uppers; never primary tension-bearing belt billets without reinforcement. |
| **Bicast / Bycast** | **Split leather** backing laminated with a thick polyurethane (PU) or vinyl (PVC) surface film embossed with faux grain. | Heavy synthetic plastic surface over weak split backing. | Regulated as coated split; under EN/ISO, coatings exceeding thickness limits (`> 0.15 mm` or `> 1/3` total thickness) cannot be labeled simply "leather". | **Avoid.** Cracks, peels, and delaminates along belt bend points and buckle holes. |
| **Bonded / Reconstituted** | Leather dust, shavings, and scraps ground up and glued with latex/PU binders onto paper or cloth backing (10–60% leather fiber). | Synthetic stamped surface. | **NOT classified as leather** by ISO 15115. FTC 16 CFR Part 24 forbids calling it "leather" without disclosing exact fiber % (e.g., *"Bonded leather containing 40% leather fibers"*). | **Zero structural integrity.** Never used in real leathercraft (except **Salpa / Leatherboard**, a specialized stiffener core *concealed* inside bags/wallets). |
| **Simulated / Vegan / PU / PVC** | 100% synthetic polymer (polyurethane, PVC) or plant-composite (mycelium/cactus/apple pulp bound in PU resin) on textile backing. | Embossed plastic film. | FTC mandates clear non-leather disclosure (*"imitation"*, *"simulated"*, *"non-leather"*). | Outside SJ Cad leathercraft scope; behaves mechanically like coated fabric, not collagen fiber. |

### 2.2 The "Genuine Leather" Myth (Critical Clarification)

> [!WARNING]
> **"Genuine Leather" is NOT an official quality grade.** Legally under FTC 16 CFR Part 24, *"Genuine Leather"* simply means the material contains real animal hide (distinguishing it from vinyl or PU). In commercial retail practice, however, makers using Full-Grain or Top-Grain explicitly advertise those higher terms — so an unqualified *"Genuine Leather"* stamp on a belt almost always signals a **coated split** or **heavily corrected low-grade hide**, frequently glued over a cardboard/foam filler core.

---

## 3. Hide Cut Maps & Anatomical Topography

An animal hide is a strongly **anisotropic** (direction-dependent) biological membrane. Fiber density, thickness, and stretch change dramatically from the **backbone (spine)** down to the **belly (flank)** and forward to the **neck/shoulder**.

### 3.1 Bovine (Cow / Steer / Bull) Hide Cut Map

```mermaid
flowchart LR
    subgraph HIDE["Whole Bovine Hide (Axis: Spine runs Left-to-Right = 0° Primary Grain Direction)"]
        direction TB
        B1["LEFT BELLY (Loose fibers, high transverse stretch, uneven thickness — EXCLUDE from belts)"]
        subgraph CORE["Prime Structural Zone (Back / Double Bend + Double Shoulder)"]
            direction LR
            SH["DOUBLE SHOULDER (Neck & Shoulders: 2.5-3.5 mm, fat wrinkles, good for wallets/bags/medium straps)"]
            BD["DOUBLE BEND / BUTT (Spine & Back: 3.5-6.0 mm, tightest fibers, lowest stretch — GOLD STANDARD FOR BELTS)"]
        end
        B2["RIGHT BELLY (Loose fibers, high transverse stretch — EXCLUDE from belts)"]
    end

    B1 --- CORE
    CORE --- B2
```

### 3.2 Standard Bovine Cut Definitions

| Cut Name | French / Italian Equivalent | Typical Area | Typical Length | Fiber & Mechanical Profile | Best Production Use |
| :--- | :--- | :---: | :---: | :--- | :--- |
| **Whole Hide** | *Peau entière* / *Pelle intera* | `45–55 sq ft` (`4.2–5.1 m²`) | `75–90 in` (`1.9–2.3 m`) | Complete unsplit animal skin (left + right sides joined across spine). | Industrial die cutting, upholstery, full-hide nesting. |
| **Side (Half-Hide)** | *Demi-peau* / *Mezzina* | `20–27 sq ft` (`1.9–2.5 m²`) | `70–85 in` (`1.8–2.15 m`) | One half cut cleanly down the backbone; includes half-shoulder, single bend, and belly. | Most common US tannery format (Horween, Wickett & Craig). Ideal for Big & Tall belts (`> 50"`). |
| **Back** | *Dos* / *Groppone lungo* | `18–20 sq ft` (`1.7–1.9 m²`) | `70–80 in` (`1.8–2.0 m`) | A **Side** with the stretchy belly trimmed off (retains shoulder + bend). | High-yield belt & bag production (minimal waste). |
| **Bend (Single Bend)** | *Croupon* / *Groppone* | `12–15 sq ft` (`1.1–1.4 m²`) | `50–60 in` (`1.27–1.52 m`) | Rectangular prime back section from one side of the spine (no shoulder, no belly). | **Gold standard for belts, bridle work, heavy straps, holsters, shoe soles.** |
| **Double Bend (Butt)** | *Double croupon* / *Doppio groppone* | `22–28 sq ft` (`2.0–2.6 m²`) | `50–60 in` (`1.27–1.52 m`) | Both left and right bends joined across the spine (`~50–60" × 45–55"`). | **Primary belt-shop stock** (J. & F.J. Baker, WYNY, Wickett & Craig); yields 25–35 prime belt blanks per double bend up to ~US size 48–50. |
| **Single Shoulder** | *Épaule* / *Spalla* | `6–9 sq ft` | `30–40 in` | Neck + shoulder from one side; tighter than belly, displays natural growth/neck wrinkles. | Wallets, cardholders, notebook covers, bag panels, medium straps. |
| **Double Shoulder** | *Collet* / *Spalla doppia* | `12–18 sq ft` | `45–55 in` | Continuous neck and shoulder across both sides; very popular for Tuscan veg-tan (Buttero, Pueblo). | Small leather goods, gussets, bags, dress watch straps. |
| **Culatta (Bovine)** | *Culatta* | `16–22 sq ft` | `55–70 in` | Bend + shoulder combined (excludes belly); common in Italian Tuscan tanneries. | Versatile workshop cut covering both straps and panels. |
| **Belly** | *Flanc* / *Fianco* | `5–8 sq ft` | `45–60 in` | Outer lower flank; loose, spongy fibers, high transverse stretch, uneven weight. | Practice pieces, non-structural fillers, small reinforced linings. **Excluded from belt straps (`L-04`).** |
| **Cheek / Head / Shank** | *Tête / Patte* | Small offcuts | — | Very dense or irregular peripheral limbs/head. | Heavy washers, tack keepers, small craft accents. |

### 3.3 Equine (Horsehide) Cut Definitions (Horween & Shinki Hikaku Convention)

| Equine Cut | Anatomy & Characteristics | Primary Use |
| :--- | :--- | :--- |
| **Double / Single Horsefront (DHF / SHF)** | Forward half of horsehide (neck, shoulders, forequarters). Tighter, denser, more abrasion-resistant than cowhide; distinctive pronounced grain. | Rugged jackets, service boots, bags, structured watch straps. |
| **Horsebutt / Horsebutt Strip** | Rear transition strip surrounding the shell pockets; high density with mixed smooth/oily grain character. | Heavy boot vamp/heel counters, **Shell Cordovan belt linings** (e.g., Ashland Leather), heavy straps. |
| **Equine Culatta** | Entire rear hindquarters *including* the un-shaved shell zones plus surrounding flank/leg leather. | Heritage boots and artisanal leathercraft mixing smooth shell and textured horsebutt. |
| **Shell Cordovan** | Two isolated oval sub-dermal fibrous membranes from the equine rump (`~1.5–2.5 sq ft` per shell). Zero hair-pore grain, glassy density, rolls instead of creasing. | Watch straps, bespoke dress shoes, luxury wallets, 3-segment spliced dress belts. |

### 3.4 Grain Direction (`0°` Spine Rule)

> [!IMPORTANT]
> **The Backbone Alignment Law (`L-04`):** Collagen fibers run predominantly parallel to the animal's **backbone (`0°` axis)**. Tensile stretch is lowest parallel to the spine (`0°`) and highest perpendicular to the spine (`90°`, toward the belly).
> - **Belts & load-bearing straps** MUST be cut parallel (`0°`) to the backbone from the **bend/back**. Cutting a belt perpendicular to the spine causes rapid ovalization of sizing holes and `15–30 mm` permanent elongation within weeks.
> - **Wallets & bags** orient primary bending folds across the grain where smooth flexure is desired, while keeping gusset tension edges aligned along the tighter axis.

---

## 4. Animal Species & Exotic Leathers

| Species | Typical Weight (`oz` / `mm`) | Grain & Structural Signature | Typical Applications |
| :--- | :---: | :--- | :--- |
| **Steer / Cowhide (Bovine)** | `3–15 oz` (`1.2–6.0 mm`) | Balanced pore density, high versatility, thick uniform bends; steers (castrated males) yield cleaner, thicker hides than cows (calving stretch marks). | Universal benchmark: belts, holsters, bags, saddlery, boots, wallets. |
| **Bullhide** | `8–16 oz` (`3.2–6.4 mm`) | Very heavy, thick neck/shoulder creases, aggressive bold grain texture, extreme abrasion & tear resistance. | Heavy gun belts (Beltman, Bullhide), heavy work boots, Western gear. |
| **Calfskin (Box Calf / Barénia / Zermatt)** | `1.5–4.0 oz` (`0.6–1.6 mm`) | Ultra-fine tight pores, smooth supple hand, high fiber density per mm; minimal scarring due to young age. | Luxury dress belts (face + lining), watch straps, Hermès/Berluti/Meermin leather goods. |
| **Kipskin** | `2.5–4.5 oz` (`1.0–1.8 mm`) | Intermediate between calf and adult steer; tighter than cowhide, slightly thicker than calf. | Dress shoes, fine structured wallets, lined dress belts. |
| **American Bison / Water Buffalo** | `4–12 oz` (`1.6–4.8 mm`) | Deep, pronounced natural pebble grain (not embossed), looser fiber weave than steer (slightly more stretch unless lined), rugged character. | Statement gun belts (often laminated to steerhide liner), boots, duffels. |
| **Horsehide / Shell Cordovan** | `3.5–6.0 oz` (`1.4–2.4 mm`) | Ultra-dense, high water & abrasion resistance; Shell Cordovan has zero pores and refuses to crease. | Luxury watch straps, wallets, boots, heirloom dress belts. |
| **Goatskin (*Chèvre*)** | `1.5–3.5 oz` (`0.6–1.4 mm`) | Natural tight pebbled grain (*Sully* / *Morocco*), naturally lanolin-rich, extraordinarily strong and scratch-resistant for its thinness. | Luxury wallet interiors, watch strap linings, structured handbags (Alran Sully). |
| **Sheepskin / Lambskin / Cabretta** | `1.0–2.5 oz` (`0.4–1.0 mm`) | Very soft, porous, stretchy, low tear strength; *Cabretta* (hair sheep) is tighter and stronger than wool sheep. | Gloves, luxury garment leather, soft pouch linings (never load-bearing belts). |
| **Pigskin / Peccary** | `1.5–3.5 oz` (`0.6–1.4 mm`) | Signature clusters of 3 triangular hair-follicle dimples penetrating completely through the hide; breathable, abrasion-resistant. | Shoe/bag linings, driving gloves (peccary), small goods. |
| **Deerskin / Elk / Moose** | `2.5–5.5 oz` (`1.0–2.2 mm`) | Spongy, supple, high stretch, stays soft even after getting wet and drying. | Gloves, moccasins, soft pouches, chaps (too stretchy for unlined belts). |
| **Kangaroo** | `1.5–3.5 oz` (`0.6–1.4 mm`) | Highest **tensile strength-to-weight ratio** of any commercial leather (~60–80% stronger than cowhide at equal thickness) due to horizontal layered fiber weave. | Braided whips, ultra-thin slim wallets, motorcycle racing suits, watch straps. |
| **Alligator & Crocodile** *(CITES regulated)* | `2.0–4.0 oz` | **Belly cut** (rectangular smooth symmetrical scales — luxury watch straps/belts); **Flank** (round oval scales); **Hornback** (bony dorsal osteoderms). | Bespoke dress belts (lined with calf), luxury watch straps (`LG-5`), small leather goods. Requires CITES permits for international trade. |
| **Ostrich (Full-Quill / Smooth / Leg)** | `2.5–4.0 oz` | Raised diamond-patterned **quill follicles** in the crown (center); smooth flanks; **ostrich leg** resembles miniature reptilian scales. Rich in natural oils, resists cracking. | Western/luxury belts, boots, watch straps, wallets. |
| **Stingray (*Shagreen / Galuchat*)** | `2.5–4.5 oz` | Calcified calcium-phosphate dermal denticles ("pearls") + iconic white center eye (*crown*); virtually cut-proof and fire-resistant (destroys regular knives & needles!). | Watch straps, inlaid Western belts, luxury wallets (requires diamond/carbide cutting or heavy sanding). |
| **Shark / Lizard (Teju, Ring) / Kudu** | `2.0–5.0 oz` | Shark: deep irregular grain, extreme scuff resistance. Lizard: fine delicate rectangular scales (requires conditioning against drying). Kudu: African antelope with wild bush scars and soft drape. | Specialty watch straps, boots, exotic dress belts. |

---

## 5. The Tanning Pipeline & Beamhouse Chemistry

Tanning is the irreversible biochemical crosslinking of hide **collagen** proteins so the skin resists bacterial putrefaction, heat shrinkage, and moisture decay.

```mermaid
flowchart LR
    subgraph P1["Phase 1: Beamhouse (Pre-Tanning)"]
        direction TB
        S1["1. Soaking (Rehydrate cured hides)"] --> S2["2. Liming & Unhairing (Alkaline pH ~12.5, opens fibers)"]
        S2 --> S3["3. Fleshing (Mechanical removal of fat/meat)"]
        S3 --> S4["4. Deliming & Bating (Enzymatic cleaning & softening)"]
        S4 --> S5["5. Pickling (Acid + salt pH ~2.8-3.2 prep)"]
    end

    subgraph P2["Phase 2: Tanning"]
        direction TB
        T1["Vegetable Tanning (Oak/Mimosa/Quebracho: 2 wks - 14 mos)"]
        T2["Chrome Tanning (Cr-III salts: 1-2 days -> Wet Blue)"]
        T3["Combination / Veg-Retan (Chrome base + Veg retannage)"]
        T4["Aldehyde / Zeolite (Metal-free -> Wet White)"]
    end

    subgraph P3["Phase 3: Wet-End & Crust"]
        direction TB
        W1["6. Sammying (Roller de-watering)"] --> W2["7. Splitting & Shaving (Exact thickness oz/mm)"]
        W2 --> W3["8. Retanning, Drum Dyeing & Fatliquoring / Hot-Stuffing"]
        W3 --> W4["9. Setting Out & Drying (Toggling / Vacuum / Paste)"]
        W4 --> W5["10. Staking (Mechanical flexing) -> CRUST LEATHER"]
    end

    subgraph P4["Phase 4: Finishing"]
        direction TB
        F1["Jack-Glazing / Hot-Plating / Milling / Boarding / Topcoat"]
    end

    P1 --> P2
    P2 --> P3
    P3 --> P4
```

### 5.1 Primary Tanning Methods Compared

| Tanning Method | Chemistry & Duration | Core Physical Characteristics | Edge Burnishing | Wet Molding / Tooling | Best Applications |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **Pit Vegetable Tanning** | Slow immersion in escalating natural plant tannin liquor pits (oak bark, chestnut, mimosa, quebracho). **3 to 14 months** (e.g., J. & F.J. Baker 14-month oak bark). | Dense, firm, zero-stretch, deep rich patina, sweet woody aroma, highest structural longevity. | **Excellent** (glass-smooth with water/wax) | **Excellent** (carves, stamps, wet-molds cleanly) | Heirloom bridle belts, stirrup leathers, saddlery, holsters, Shell Cordovan. |
| **Drum Vegetable Tanning** | Rotating wooden drums accelerate plant tannin penetration (**2 to 6 weeks**, e.g., Wickett & Craig, Tuscan vachetta). | Firm to medium temper, rich patina, uniform dye penetration, eco-friendly biodegradable tannins. | **Excellent** | **Excellent** | Belts, wallets, structured bags, watch straps, sheaths. |
| **Chrome Tanning ("Wet Blue")** | Basic Chromium(III) sulfate salts (**24–48 hours**; ~80–85% of global leather). | Supple, thin, high heat resistance (`> 100 °C` shrinkage temp), colorfast, water-resistant, minimal patina. | **Poor** (fuzzy edges — requires **edge paint** or **turned edges**) | **Poor** (springs back; does not stamp/case) | Soft garments, upholstery, flexible tote bags, watch strap linings (Zermatt), goatskin (Alran). |
| **Combination / Veg-Retan** | Chrome tannage base followed by heavy vegetable retannage (e.g., **Horween Chromexcel**, **Horween Illini Latigo**, **Haas Barénia**). | Combines chrome tensile toughness & weather resistance with veg-tan moldability, edge burnishing, and warm pull-up patina. | **Good to Very Good** (wax/Tokonole) | **Moderate** | Heavy casual belts, boots, rugged bags, heritage wallets (`OWNER-INPUTS.md`). |
| **Aldehyde / Zeolite ("Wet White")** | Metal-free synthetic glutaraldehyde or zeolite mineral tannins. | Soft, pale cream base ideal for pastel/white dyes; biodegradable & hypoallergenic. | **Poor** (paint/turn) | **Poor** | Automotive interiors, hypoallergenic footwear/watch linings, white luxury goods. |
| **Alum Tanning (Tawing)** | Aluminum salts + egg yolk/flour; technically reversible if heavily soaked. | Pure white, very stretchy, high tensile strength. | N/A | N/A | Traditional baseball covers, whip lashes, archival bookbinding. |
| **Brain / Oil Tanning (Chamois)** | Emulsified animal brains or cod-liver oils oxidized in fibers + wood smoke. | Ultra-soft, washable, velvety, porous, smoke-scented. | N/A | N/A | Traditional buckskin, chamois polishing cloths, moccasins. |

### 5.2 Essential Beamhouse & Wet-End Glossary

- **Soaking:** Rehydrates salted/dried raw hides and washes out dirt, blood, and curing salt.
- **Liming / Unhairing:** Alkaline calcium hydroxide + sodium sulfide bath swells collagen fibers and dissolves hair keratin.
- **Fleshing:** Rotating helical-blade cylinder strips residual fat and meat from the flesh side.
- **Deliming & Bating:** Neutralizes lime alkalinity and uses proteolytic enzymes to digest unwanted non-collagen proteins, yielding clean grain and supple drape.
- **Pickling:** Acid + salt bath lowers pH to ~2.8–3.2 to prevent tanning salts from crashing out prematurely on the surface.
- **Sammying:** High-pressure felt rollers squeeze water out of wet hides to uniform dampness before splitting.
- **Splitting & Shaving:** Band-knife slices hide into horizontal layers; helical shaving cylinder calibrates thickness to `±0.2 mm`.
- **Fatliquoring:** Introduces water-emulsified oils/fats into the drum so collagen fibers stay lubricated and slide without cracking when dried.
- **Hot-Stuffing:** Tumbles damp veg-tan or retan hides inside heated drums with molten **tallow, beeswax, stearin, and natural oils** (signature of **English Bridle**, **Harness**, and **Chromexcel**).
- **Setting Out:** Flattens grain wrinkles and squeezes out residual moisture.
- **Toggling / Vacuum / Paste Drying:** Clamping hides flat on perforated frames (*toggling*), sucking moisture out on heated plates (*vacuum* — tighter grain), or pasting onto glass plates (*paste* — maximum flat yield).
- **Staking:** Mechanical flexing/beating via vibrating pins to separate dried fiber bundles and dial in final **temper**.
- **Crust Leather:** Tanned, retanned, dyed, fatliquored, dried, and staked leather *prior* to final surface finishing.

---

## 6. Tannery Finishes, Textures & Surface Treatments

| Finish / Treatment | How It Is Produced | Visual & Tactile Result | Care & Patina Behavior |
| :--- | :--- | :--- | :--- |
| **Pure Aniline (Full Aniline)** | Transparent soluble drum dyes only; zero opaque pigment coat. | Natural pores, healed marks, and subtle color depth completely visible; warm, naked feel. | Absorbs oils/water easily; develops the richest, fastest **patina**. |
| **Semi-Aniline** | Aniline drum dye + thin translucent protective resin/wax mist with trace pigment. | Natural grain visible with slightly more uniform color and stain protection. | Moderate patina; easier daily maintenance. |
| **Pigmented (Protected / Finished)** | Opaque polymer + pigment surface coating (often over corrected top-grain). | Completely uniform color, high scratch/water resistance, cooler/firmer feel. | Minimal patina; resists staining well (automotive, commercial dress belts). |
| **Pull-Up** | Heavy hot-stuffed oils and waxes migrate within the fiber matrix when bent or stretched (e.g., *Chromexcel*, *Dublin*, *Crazy Horse*). | Creases and bends immediately lighten into warm golden/amber highlights; rub with a finger or horsehair brush to redistribute oils. | Dramatic high-contrast heritage patina. |
| **Jack-Glazing** | A heavy glass cylinder mounted on an oscillating mechanical arm presses and polishes the grain under high pressure. | High luster, dense compacted smooth surface (e.g., *Shell Cordovan*, *Wickett & Craig Traditional Harness*, *Glazed Kid*). | Resists moisture and scuffs; buffs back easily with horsehair brush. |
| **Hot-Plating (Smooth / Embossed)** | Heated hydraulic press (`80–120 °C`) flattens and polishes the grain (*smooth plating* — e.g., Horween *Dublin*) or stamps a geometric pattern (*embossing* — *Epsom*, *Saffiano*, *Alligator print*). | Crisp, flat, structured surface or sharp uniform embossed texture; slightly firms temper. | Holds shape tightly; embossed hides resist light scratches well. |
| **Milling (Drum Tumbling)** | Dry crust hides are tumbled in rotating wooden drums for hours (e.g., Horween *Derby*, *Togo*, *Clemence*). | Softens temper and naturally raises organic pebble highs/lows without artificial heat stamping. | Supple, forgiving, hides daily scratches gracefully. |
| **Boarding (*Boxed* / *Willow* Grain)** | Hide is folded grain-to-grain and rolled back and forth by hand/machine (*cork board*) in one direction (*willow*) or two perpendicular directions (*box calf* / *morocco*). | Micro-creased geometric natural grain grid with subtle sheen (e.g., *Weinheimer Box Calf*). | Classic European luxury dress finish. |
| **Shrunken Grain** | Chemical astringent tanning shrinks the upper grain surface faster than the corium. | Deep, natural, uneven organic valleys and ridges (e.g., *Perlinger Shrunken Calf*, *Shrunken Bison*). | Extremely scratch-resistant and plush. |
| **Waxed / Tallow Bridle ("Bloom")** | Hand-curried or hot-stuffed with tallow and beeswax (`J. & F.J. Baker`, `Sedgwick`, `Wickett & Craig`). | Often exhibits a white powdery wax haze (**bloom** or **spew**) when cool — sign of heavy tallow nourishment; buffs immediately into a deep mirror glow. | Naturally weatherproof; thrives in harsh rain/sweat. |
| **Patent / Enamel** | Multi-coat high-gloss lacquer or polyurethane finish over leather. | Mirror-glass tuxedo shine. | Zero patina; prone to cracking on tight folds; formal evening wear only. |
| **Vachetta** | Unfinished or lightly oiled pale natural Tuscan vegetable-tanned calf/cowhide. | Raw pale biscuit/tan color straight from the tannery. | Darkens dramatically in sunlight (UV tanning) and hand oils into deep honey/caramel. |

---

## 7. Physical & Mechanical Properties (Weight, Tolerance, Temper & Aging)

### 7.1 Exact Leather Weight (`oz`) to Thickness (`mm` & `in`) Conversion

In North American leathercraft, weight is expressed in **ounces per square foot (`oz`)**, which historically translates to exact linear thickness via:

$$1\text{ oz} = \frac{1}{64}\text{ in} = 0.015625\text{ in} = 0.396875\text{ mm}$$

*(Encapsulated verbatim as `LEATHER_OZ_TO_MM = 25.4 / 64` in `packages/leather/src/hide-library.ts`.)*

| Weight (`oz`) | Exact Thickness (`in`) | Exact Thickness (`mm`) | Fraction (`in`) | Primary Craft & Belt Applications |
| :---: | :---: | :---: | :---: | :--- |
| **1 oz** | `0.0156"` | `0.40 mm` | `1/64"` | Skived turned edges (*rembordé*), thin pocket dividers, watch-strap turnbacks |
| **2 oz** | `0.0313"` | `0.79 mm` | `1/32"` | Card slots, Zermatt watch-strap linings, luxury bag linings |
| **3 oz** | `0.0469"` | `1.19 mm` | `3/64"` | Slim wallet exteriors, dress belt linings, padded watch-strap faces |
| **4 oz** | `0.0625"` | `1.59 mm` | `1/16"` | Bifold wallet shells, dress belt face (for 2-ply lined belt), small pouches |
| **5 oz** | `0.0781"` | `1.98 mm` | `5/64"` | Structured tote panels, messenger bags, watch-strap body (2-ply total) |
| **6 oz** | `0.0938"` | `2.38 mm` | `3/32"` | Medium bag panels, gussets, lightweight lined belt plies |
| **7 oz** | `0.1094"` | `2.78 mm` | `7/64"` | Laminated gun belt individual ply (`2 × 7 oz = 14 oz` total), sheaths |
| **8 oz** | `0.1250"` | `3.18 mm` | `1/8"` | Light casual single-layer belts, medium holsters, heavy bags |
| **9 oz** | `0.1406"` | `3.57 mm` | `9/64"` | Standard dress-casual single-layer belts (e.g., Ashland Bucktown `1.25"`), holsters |
| **10 oz** | `0.1563"` | `3.97 mm` | `5/32"` | **Standard Heritage Single-Layer Belt** (Ashland, Tanner Goods, Bridle `1.5"`), knife sheaths |
| **11 oz** | `0.1719"` | `4.37 mm` | `11/64"` | Heavy bridle belts, stirrup leathers, heavy holsters |
| **12 oz** | `0.1875"` | `4.76 mm` | `3/16"` | Heavy English bridle & harness work belts, saddle skirting |
| **13 oz** | `0.2031"` | `5.16 mm` | `13/64"` | Single-ply gun/work belts, thick saddlery |
| **14 oz** | `0.2188"` | `5.56 mm` | `7/32"` | Heavy single-ply gun belt (Hanks Gunner) or dual `7+7 oz` laminated belt |
| **16 oz** | `0.2500"` | `6.35 mm` | `1/4"` | Dual-layer heavy bullhide gun belt (`8+8 oz` / Beltman / CrossBreed), saddle fenders |
| **20 oz** | `0.3125"` | `7.94 mm` | `5/16"` | Extreme tri-layer steel-core gun belt (`10+10 oz` + spring steel, up to `9.4 mm` finished) |

### 7.2 Supplier Thickness Tolerance Bands (`OWNER-INPUTS.md` §3.1)

Because hides are biological, suppliers quote weight ranges (e.g., `8/9 oz` = `3.2–3.6 mm`):
- **Split / Leveled Panels:** `±0.5 oz` (`±0.20 mm`) — used for precision wallets, watch straps, and laminated belt plies.
- **Unsplit Full-Weight Hides:** `±1.0 oz` (`±0.40 mm`) — natural taper from thick spine bend toward thinner shoulders/flanks.
- **Laminated Stack Tolerance Math (`hide-library.ts`):** For a multi-layer assembly (face + optional steel core + liner), worst-case thickness half-band sums linearly ($\sum \delta_i$), while statistical RSS half-band sums in quadrature ($\sqrt{\sum \delta_i^2}$). Always check buckle-slot and keeper-loop clearances against **worst-case max thickness**!

### 7.3 Temper Scale & Mechanical Behavior

| Temper Class | Hand & Flex Behavior | Typical Leathers | Ideal Product Match |
| :--- | :--- | :--- | :--- |
| **Soft (Pliable / Drapey)** | Collapses under its own weight; effortless fold. | Deerskin, lambskin, heavily milled chrome-tan, garment cowhide. | Slouchy totes, gloves, pouches, turned bags. |
| **Medium-Soft** | Gentle self-support with supple drape. | Milled Chromexcel, Alran Sully, soft Essex, Horween Derby. | Unstructured bags, watch-strap linings, bifold interiors. |
| **Medium** | Balanced structure and comfort; creases cleanly. | Standard Chromexcel, Horween Dublin, Badalassi Minerva/Pueblo. | Wallets, watch straps, structured bags, soft casual belts (when lined). |
| **Medium-Firm** | Holds flat geometry; resists buckling under moderate load. | Walpier Buttero, Horween Latigo, Wickett & Craig Harness. | Dress belts, structured wallets, watch straps, holsters. |
| **Firm (Stiff / Bridle / Harness)** | Board-like structural rigidity; passes the belt "hoop test" with zero sag. | Pit oak-bark Bridle (J. & F.J. Baker), Wickett & Craig English Bridle, Skirting, Shell Cordovan. | Single-layer heirloom belts, heavy gun belts, molded holsters, saddlery. |

### 7.4 Aging, Patina & Diagnostic Terms

- **Patina:** Progressive surface luster, darkening, and color depth gained through UV exposure, hand oils, friction, and oxidation (strongest on pure aniline veg-tan and hot-stuffed retan).
- **Bloom / Spew:** Harmless whitish crystalline haze of natural tallow/stearin/beeswax rising to the surface of hot-stuffed bridle or harness leather in cool temperatures. **Test:** Gently warm with a hairdryer or rub briskly with a horsehair brush — *bloom* melts immediately into a glossy sheen; *mold/mildew* stays chalky, smells musty, and smears.
- **Grain Break (Tight vs. Loose / Pipey Grain):** When leather is flexed grain-side *inward*, tight high-quality leather forms micro-fine uniform ripples (**tight break**). Low-density belly leather or poorly bonded junctions form large, coarse, wrinkly folds (**loose grain** or **pipeyness**).
- **Grain Crack:** Fine surface fissures appearing when dry, over-tanned, or brittle leather is bent tightly around a buckle bar or sharp fold. Prevent by proper **skiving**, light conditioning, and casing damp before sharp veg-tan folds.
- **Crocking (Color Transfer):** Rub-off of surface dye onto clothing or light fabrics — tested dry and wet (ISO 11640 / ASTM D5053). Seal hand-dyed veg-tan thoroughly and buff off all excess pigment before sealing.

---

## 8. Hide Area Measurement, Grading, Yield & Natural Defects

### 8.1 Area Units & Conversion

- **North America / UK:** **Square Feet (`sq ft` / `ft²`)** — measured via electronic pin-wheel or optical area-measuring machines at the tannery.
- **Europe / International:** **Square Decimeters (`dm²`)** or **Square Meters (`m²`)**.
  - $1\text{ sq ft} = 9.2903\text{ dm}^2 = 0.092903\text{ m}^2$
  - $1\text{ m}^2 = 100\text{ dm}^2 = 10.7639\text{ sq ft}$
- **Cutting Yield:** Percentage of usable pattern area cut from a hide after excluding edges, belly, and defects:
  - **Double Bends (belts):** `75%–88%` usable yield.
  - **Sides (mixed goods):** `65%–75%` usable yield.
  - **Whole Hides (large panels):** `55%–70%` usable yield.

### 8.2 Tannery Selection Grades

| Tannery Grade | Alternative Labels | Surface Cleanliness | Workshop Role |
| :--- | :--- | :--- | :--- |
| **Grade 1 (Select / First)** | `TR1`, `Grade A`, `Standard` (W&C) | `85–95%+` clean cutting surface; negligible blemishes. | Unlined dress belts, luxury visible panels, uncarved aniline goods. |
| **Grade 2 (Standard / Second)** | `TR2`, `Grade B` | `75–85%` clean; occasional minor healed scratch or small mark near edges. | Everyday belts, wallets, small goods (pattern nesting works around blemishes). |
| **Grade 3 (Utility / Economy)** | `TR3`, `Utility` (W&C), `Special` | `60–75%` clean; visible brands, neck wrinkles, or insect scars. | Small leather goods, linings, heavily stamped/tooled work, shop prototypes. |
| **Grade 4 (Reject / Craft)** | `TR4`, `Seconds` | Significant holes, brands, or loose grain. | Practice runs, test coupons (`MEASUREMENT-KIT.md`), scrap fillers. |

### 8.3 Common Hide Defects

- **Hot-Iron Brand:** Permanent deep scar through the grain; weakens tensile strength (never place across a belt hole zone or buckle fold).
- **Barbed-Wire / Horn Scars:** Linear healed or open tears; minor healed marks are often prized as "character" on heritage casual belts.
- **Grub Holes (*Warbles*):** Small circular holes along the prime back left by warble-fly larvae emerging through the hide.
- **Tick Marks:** Tiny pinpoint pockmarks clustered on neck/flanks.
- **Fat / Neck Wrinkles:** Deep parallel growth folds across the shoulder/neck; structurally sound and visually striking on rustic pieces, undesirable on ultra-formal dress belts.
- **Flay / Butcher Cuts:** Accidental knife gouges on the *flesh side* made during skinning — invisible from the grain side until the strap tears under load! Always inspect the flesh side before cutting belt blanks.
- **Vein Marks:** Subtle branching channels visible on thin calfskin or glazed leathers.

---

## 9. Global Benchmark Tanneries & Tannage Profiles

### 9.1 Owner-Stocked Tanneries (`OWNER-INPUTS.md` §3.1, `OR-13`)

| Tannery | Origin | Signature Tannages & Cuts | Typical Weight & Temper | Best Workshop Uses |
| :--- | :--- | :--- | :--- | :--- |
| **Horween Leather Co.** *(Est. 1905)* | Chicago, IL, USA | **Chromexcel** (veg-retan hot-stuffed pull-up), **Shell Cordovan** (6-mo pit veg-tan equine shell), **Dublin** (full veg-tan hot-plated pull-up), **Essex / Derby** (veg-tan milled), **Illini Latigo** (combo-tan belt strap). | `3.5–10 oz` (`1.4–4.0 mm`); Medium to Medium-Firm. | Heritage casual & dress belts, watch straps, wallets, Shell Cordovan luxury goods. |
| **Wickett & Craig** *(Est. 1867)* | Curwensville, PA, USA | Pure 100% pit/vat vegetable-tanned North American steer: **English Bridle** (hot-stuffed wax/tallow), **Traditional & Milled Harness** (jack-glazed), **Skirting / Tooling**, **Oiled Latigo**. | `3–15 oz` (`1.2–6.0 mm`); Medium-Firm to Firm. | **Gold-standard US bridle & harness belts**, gun belts, holsters, tooling, saddlery. |
| **Tasman Leather Group** | North America (Umbrella: Acadia, Thoroughbred, etc.) | Full-grain & top-grain bovine sides, pull-up, veg-tan, and combo-tanned harness/bridle/boot leathers. | `4–12 oz` (`1.6–4.8 mm`); Medium to Firm. | Production belts, bags, rugged straps, consistent multi-hide dye lots. |
| **Grupo WYNY** | Mexico (Global export) | Large-scale eco-modern **100% vegetable-tanned full-grain bends, double bends, shoulders, and heavy sole leather**. | `5–14 oz` (`2.0–5.6 mm`); Medium-Firm to Firm. | High-yield production belt double bends, laminated gun-belt cores/liners, holsters. |

### 9.2 International Heritage & Luxury Benchmark Tanneries

| Tannery | Origin | Flagship Leathers | Distinctive Trait |
| :--- | :--- | :--- | :--- |
| **J. & F.J. Baker & Co Ltd** *(Est. 1862)* | Colyton, Devon, UK | **14-Month Oak Bark Pit-Tanned English Bridle & Stirrup Butts** | World's last traditional oak-bark pit tannery; hand-curried with tallow/cod oil; unmatched zero-stretch belt longevity (`4.0–5.5 mm`). |
| **J. & E. Sedgwick** *(Est. 1900)* | Walsall, UK | Traditional English Bridle Butts & Shoulders | Classic equestrian bridle standard; rich bloom and tight burnish. |
| **Tanneries Haas** *(Est. 1842)* | Eichhoffen, France | **Zermatt** (hypoallergenic sweat-proof calf lining), **Barénia** (double-tanned smooth calf), **Novonappa**, **Derby** | Premier French luxury calfskin supplier; **Zermatt** is the global gold standard for watch-strap linings (`LG-5`). |
| **Weinheimer Leder** / **Tanneries du Puy** | Germany / France | **Box Calf** (chrome-tanned boarded European calfskin) | Tight micro-grain, razor-crisp crease retention for formal dress belts & shoes. |
| **Alran S.A.S.** *(Est. 1903)* | Tarn, France | **Chèvre Sully** (full-grain goatskin) | Scratch-proof fine pebble grain, vibrant dyes, supple strength for wallets & linings. |
| **Badalassi Carlo** *(Tuscan Veg-Tan Consortium)* | Tuscany, Italy | **Pueblo** (hand-buffed rustic patina), **Minerva Smooth**, **Minerva Box** (milled), **Waxy** | Heavy natural oil-infused Tuscan vachetta shoulders/culattas with rapid dramatic patina. |
| **Conceria Walpier** *(Tuscan Veg-Tan Consortium)* | Tuscany, Italy | **Buttero** (firm, glass-smooth aniline veg-tan double shoulders), **Dollaro** (embossed) | Crisp skiving, effortless water burnishing, razor-sharp edge creasing for wallets & dress straps. |
| **Shinki Hikaku** *(Est. 1951)* | Himeji, Japan | **Pit-Tanned Shell Cordovan** (up to 10 months), Horsebutt, Horsehide | Mirror-glossy Japanese shell cordovan with firm temper and tight glaze. |
| **Tochigi Leather** *(Est. 1937)* | Tochigi, Japan | Multi-pit mimosa vegetable-tanned full-grain steerhide | Celebrated in Japanese heritage belt & saddle craft for dense fibers and rich caramel aging. |

---

*Next Volume:* [Volume 2 — Leathercraft Techniques, Tools, Stitching & Hardware](./02-leathercraft-terminology.md) · [Back to Master Index](./README.md)
