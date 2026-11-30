# Volume 1 — Sewing Threads, Cords, Materials, Sizing Systems & Physics

> **Part of:** [SJ Cad Stitching & Lacing Knowledge Base](./README.md) · **Companion to:** [SJ Cad Leather Knowledge Base](../leather/README.md)
> **Scope:** Exhaustive reference on sewing thread fiber chemistry (natural, synthetic, technical/high-performance, metallic/conductive), every global thread numbering & sizing system with exact conversion equations, twist physics (`Z-twist` vs. `S-twist`), ply/braid/monocord architectures, bonding & wax coatings, mechanical/thermal/UV durability matrices, brand-by-brand datasheets (Fil Au Chinois, Ritza 25 Tiger, Vinymo MBT, MeiSi, A&E, Coats, Amann, Gore Tenara, Kevlar/Nomex, Dyneema), and exact parametric thread consumption mathematics.
> **SJ Cad Integration:** Feeds `@sjcad/leather` (`ThreadCatalogEntry`, `ThreadConsumptionModel`, `stitch-line.ts`), `@sjcad/app` (3D thread PBR rendering & BOM estimator), and Cobra Class 4 / hand-bench shop workflows (`OWNER-INPUTS.md` §3.3, `REFERENCE-SPECS.md` §2).

---

## Table of Contents

1. [Fiber Chemistry & Complete Material Encyclopedia](#1-fiber-chemistry--complete-material-encyclopedia)
2. [Thread Construction Architectures & Twist Physics (`Z` vs. `S`)](#2-thread-construction-architectures--twist-physics-z-vs-s)
3. [Coatings, Bonding, Lubrication & Waxing Chemistry](#3-coatings-bonding-lubrication--waxing-chemistry)
4. [Global Thread Numbering & Sizing Systems (Exact Formulas)](#4-global-thread-numbering--sizing-systems-exact-formulas)
5. [Master Unified Thread Size, Strength & Needle Cross-Reference](#5-master-unified-thread-size-strength--needle-cross-reference)
6. [Premier Leathercraft Brand Datasheets](#6-premier-leathercraft-brand-datasheets)
7. [Mechanical, Chemical, Thermal & Environmental Failure Modes](#7-mechanical-chemical-thermal--environmental-failure-modes)
8. [Exact Parametric Thread Consumption Equations (BOM Engine)](#8-exact-parametric-thread-consumption-equations-bom-engine)

---

## 1. Fiber Chemistry & Complete Material Encyclopedia

In leathercraft and heavy industrial sewing, the thread is a structural engineering element—often carrying 20–90+ lbf per individual stitch loop while enduring repeated flexing, abrasion against hide fibers, sweat acids, leather tannins, and UV radiation. Choosing the wrong polymer or fiber chemistry causes premature seam failure even when stitch geometry is perfect.

### 1.1 Master Fiber Comparison Matrix

| Fiber Class | Polymer / Origin | Dry Tenacity (`g/den`) | Elongation at Break (`%`) | Moisture Regain (`%`) | Melt / Char Temp (`°C`) | UV Resistance | Abrasion Resistance | Heat-Sealable (Zapper)? | Primary Leathercraft Role |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **Linen (Flax)** | *Linum usitatissimum* cellulose | `5.0–6.5` *(+15–20% wet)* | `2–3%` | `12%` | Chars `~250 °C` (no melt) | Moderate | Moderate *(waxed)* | **No** *(burns/chars)* | Haute *maroquinerie*, Hermès-style *point sellier*, heritage saddlery |
| **Cotton (Mercerized)** | *Gossypium* cellulose | `3.0–4.5` *(+10% wet)* | `6–8%` | `7–8.5%` | Chars `~240 °C` (no melt) | Low–Mod | Low–Mod | **No** | Vintage garment linings, soft interiors *(avoid chrome-tan / outdoor)* |
| **Silk (Mulberry)** | *Bombyx mori* fibroin protein | `3.5–5.0` *(-15% wet)* | `15–22%` | `11%` | Chars `~170–200 °C` | Low | Moderate | **No** | Luxury watch straps, bespoke gloves, fine dress footwear, decorative buttonholes |
| **Hemp / Ramie** | Bast cellulose fiber | `5.0–6.8` | `2–4%` | `10–12%` | Chars `~250 °C` | Moderate | Mod–High | **No** | Rustic heritage bags, heavy hand-waxed harness cords |
| **Natural Sinew** | Animal tendon collagen | Very High | `8–12%` | Hydrophilic | Denatures `~65 °C` wet | Moderate | High *(dry)* | **No** | Historical Indigenous / Plains rawhide & brain-tan moccasin craft |
| **Polyester (PET)** | Polyethylene terephthalate | `6.0–9.0` | `12–18%` | `< 0.4%` | Melts `255–260 °C` | **Excellent** | **Very High** | **Yes** *(clean bead)* | Universal #1 all-rounder: braided Tiger, round Vinymo MBT, outdoor bonded poly |
| **Nylon 6,6** | Polyamide 6,6 | `6.5–9.5` | `18–25%` | `4.0–4.5%` | Melts `250–260 °C` | Poor–Mod *(degrades)* | **Exceptional** | **Yes** *(clean bead)* | Heavy belts, holsters, saddles, Cobra Class 4 indoor/dynamic shock loads |
| **Polypropylene (PP)** | Isotactic polypropylene | `4.5–7.0` | `15–25%` | `< 0.05%` | Melts `160–170 °C` | Low *(unless UV-stab)* | Moderate | **Yes** *(low temp)* | Buoyant marine straps, chemical-resistant utility webbing *(rare in fine leather)* |
| **PTFE / ePTFE** | Polytetrafluoroethylene (*Tenara*) | `1.5–2.5` | `15–30%` | `0.0%` | Melts `~327 °C` *(toxic fumes >350 °C)* | **Absolute (Lifetime)** | Moderate *(low friction)* | **No** *(do not burn!)* | Extreme outdoor marine, convertible leather seats, UV-critical horse tack |
| **Para-Aramid** | *Kevlar* / *Twaron* (PPTA) | `20–28` | `2.4–3.6%` | `4–7%` | Chars `425–500 °C` (no melt) | **Poor** *(UV weakens)* | Moderate *(self-abrades)* | **No** | Cut-resistant motorcycle leathers, ballistic/tactical holsters, extreme load |
| **Meta-Aramid** | *Nomex* / *Conex* | `4.5–5.5` | `20–30%` | `4.5–6.5%` | Chars `370–425 °C` (no melt) | Poor–Mod | High | **No** | Firefighter gear, welding/foundry aprons, flame-retardant race gloves |
| **UHMWPE** | *Dyneema* / *Spectra* | `30–40` | `2.8–4.0%` | `0.0%` | Melts **`135–145 °C`** *(critical!)* | Good | **Exceptional** | **Caution** *(low melt)* | Ultra-high tensile tactical/marine; **fails under high-speed needle friction heat** |
| **Stainless / Conductive** | 316L SS micro-fiber / core-spun | High | `1–3%` | `0.0%` | Melts `~1400 °C` | Absolute | High *(abrades leather!)* | **No** | Touchscreen glove fingertips, RFID-shielded/anti-static industrial leather |

---

### 1.2 Natural Fibers — Craft Heritage & Chemical Realities

1. **Linen (Waxed Cabled Flax):**
   - **Signature Trait:** Virtually zero elastic rebound (`2–3%`). When pulled tight during hand saddle stitching (*point sellier*), linen locks into place immediately without springing back, producing razor-crisp diagonal stitch geometry that stays permanently seated in the pricking-iron slit.
   - **Wet Strength Paradox:** Unlike silk or wool, wet flax fibers gain `+15–20%` tensile strength—why historical ship sails and horse harnesses relied on tarred/waxed linen.
   - **Vulnerability:** Vulnerable to continuous wet-dry cycling, alkaline detergents, and prolonged abrasion unless heavily sealed with beeswax or traditional shoemaker's *coad* (beeswax + pine rosin + pitch). Cannot be melt-sealed; ends must be back-stitched (`2.5–3` stitches) and locked with PVA/water-based glue or tucked hidden inside the ply stack.
2. **Mercerized & Glazed Cotton:**
   - Soft, breathable, zero static, dyes identically with vegetable-tanned leathers in dip-dye baths.
   - **Warning:** Chrome-tanned leather contains residual acidic chromium salts that slowly hydrolyze cotton cellulose over years; never use unblended cotton on structural load-bearing chrome-tan goods, belts, or outdoor gear.
3. **Mulberry Filament Silk (Buttonhole Twist / *Tire* Silk):**
   - Triangular prism fiber cross-section refracts light with unmistakable pearlescent sheen. High natural elasticity (`15–22%`) makes it superb for curved bespoke watch straps (`LG-5`), fine dress gloves, and luxury interior linings where thread should feel supple against skin.
   - Degrades rapidly under sustained direct sunlight (UV yellowing and embrittlement) and loses ~15% strength when saturated with sweat.
4. **Natural & Artificial Sinew:**
   - **Natural Sinew:** Dried deer/elk/bison backstrap or leg tendon stripped into fibers; swells slightly when damp and shrinks taut upon drying, locking seams like biological rawhide.
   - **Artificial Sinew:** Flat, heavily waxed, splittable multi-filament polyester ribbon (`~5-ply`, `~70 lb` unsplit breaking strength, `~1.0–1.5 mm` flat width). Can be split lengthwise into 2–5 thinner ribbons at the bench; melts cleanly and never rots.

### 1.3 Mainstream Synthetic Fibers — The Modern Production Backbone

1. **Continuous Filament Bonded Polyester (`CF-Poly`):**
   - **Why it dominates outdoor & modern luxury leathercraft:** Hydrophobic (`<0.4%` moisture absorption—zero rot, zero swelling), superb UV stability (outlasts nylon 3–5× in direct sunlight), moderate stretch (`12–18%`) preventing seam puckering while absorbing working flex, and clean thermal melt (`255–260 °C`) for electric thread zappers.
   - **Three Primary Forms in Leathercraft:**
     - *Flat Braided Waxed Polyester* (**Ritza 25 Tiger**, **Maine Thread**, **Slam**, **Galaces**): Impossible to untwist during hand stitching; flattened lenticular profile fills angled chisel slits dramatically.
     - *Round Bonded Twisted Polyester* (**Vinymo MBT**, **MeiSi XianGe**, **Yue Fung**): Mimics classic French cabled linen's round rope texture and slant with synthetic durability and zero fraying.
     - *Industrial Machine Bonded Polyester* (**A&E Anefil Poly**, **Coats Dabond**, **Amann Serafil**, **Sungard**): Engineered for high-speed compound-feed machines like the **Cobra Class 4**; UV-stabilized for exterior saddlery, marine leather, convertible interiors, and sun-exposed belts.
2. **Continuous Filament Bonded Nylon 6,6 (`CF-Nylon`):**
   - **Why saddlers & holster makers swear by it:** Slightly higher abrasion resistance and higher elastic stretch/recovery (`18–25%`) than polyester. Under sudden shock loads (gun-belt draw stress, holster retention flex, horse-tack pulls), nylon stretches elastically and recovers instead of snapping or tearing the leather grain.
   - **Trade-Offs:** Absorbs ~4% atmospheric moisture (can slightly relax tension when soaked and re-tighten as it dries), and degrades significantly under prolonged UV exposure (loses 40–60% strength after extended direct sunlight). Ideal for indoor leather goods, EDC gun belts, holsters, bags, and footwear.
3. **Core-Spun Poly/Poly & Poly/Cotton:**
   - High-tenacity polyester filament core wrapped in spun polyester or cotton staple fibers. The fuzzy outer wrap carries lubricating air/oil through high-speed machine needles to reduce needle heating—common in garments and lightweight bags (`Tex 40–80`), rarely used in heavy visible topstitching where continuous-filament luster and abrasion resistance are preferred.

### 1.4 Technical, High-Performance & Specialty Fibers

1. **Expanded PTFE (`ePTFE` — *Gore Tenara*, *Profilen*, *SolarFix*):**
   - Chemically inert Teflon tape/filament. Zero UV degradation—warranted to outlast the leather or canvas it holds together in salt spray, pool chlorine, acid rain, and desert sun.
   - **Bench & Machine Caveats:** Ultra-low coefficient of friction (`μ ≈ 0.04`) causes knots and shallow back-tacks to slip! Always use `4–5` tight back-tack stitches or lock-knot terminations, reduce upper tension dramatically, and **NEVER melt/burn PTFE with a lighter or thread zapper** (pyrolysis above `350 °C` emits toxic fluoropolymer fumes / polymer fume fever!).
2. **Para-Aramid (*Kevlar* / *Twaron*) & Meta-Aramid (*Nomex*):**
   - **Kevlar:** 3× the tensile strength of nylon at equal diameter, near-zero elongation (`~3%`), chars at `425–500 °C` without melting. Used for motorcycle racing leathers, cut-resistant tactical pouches, and fire-exposure work gear.
   - **Machine Caveats:** Abrasive on steel needle eyes, tension discs, and rotary hook tips (causes grooving over long production runs—requires ceramic/titanium-nitride guides); poor loop/knot strength efficiency (`~40–50%` vs. `~70%` for nylon); degrades rapidly under direct UV unless jacketed or dyed black.
3. **UHMWPE (*Dyneema* / *Spectra*):**
   - Highest tenacity of any commercial thread (`30–40 g/den`).
   - **CRITICAL THERMAL TRAP:** Melts at just **`135–145 °C`**! High-speed industrial sewing needles easily exceed `200 °C` from leather friction, instantly severing UHMWPE mid-seam. Must only be hand-stitched or sewn at ultra-low RPM (`< 200 SPM`) with silicone needle cooling. Subject to static creep under continuous tension.
4. **Metallic, Lurex & Stainless-Steel Conductive Threads:**
   - **Decorative Metallic / Lurex:** Polyester core wrapped in vapor-deposited aluminum/silver/gold mylar foil. Low tensile strength and high fray risk—use only as **top decorative thread** with a normal bonded nylon/poly bobbin, oversized needle eye (`+2 sizes` up to eliminate eye friction), and lowered tension.
   - **Conductive Stainless-Core / Silver-Plated Nylon Thread:** Blended 316L stainless micro-filaments (`~20–50 Ω/m`) sewn into leather glove fingertips for capacitive smartphone/tablet operation, or into anti-static/ESD industrial holsters.

---

## 2. Thread Construction Architectures & Twist Physics (`Z` vs. `S`)

The internal geometry of how filaments are combined determines how a thread behaves in a needle eye, how it sits inside a pricking-iron slit, and whether a sewing machine will stitch smoothly or shred the thread into bird's nests.

```mermaid
flowchart LR
    subgraph TWIST["ISO 2:1973 Twist Direction"]
        Z["Z-Twist (Slopes '/' up-right)\nStandard for single-needle machines\nHook rotation TIGHTENS twist"]
        S["S-Twist (Slopes '\' up-left)\nSpecialized left-hook / twin-needle\nStandard machine UNRAVELS twist!"]
    end

    subgraph ARCH["Cross-Section & Structural Architecture"]
        A1["3-Ply Twisted (Round)\nVinymo MBT, Bonded Nylon, MeiSi"]
        A2["3x3 Cabled (Round Rope)\nFil Au Chinois Lin Cable"]
        A3["16-Ply Braided Flat (Lenticular)\nRitza 25 Tiger, Slam, Galaces"]
        A4["Monocord (Unplied Fused)\nCoats Nylbond, Maine Polycord"]
    end
```

### 2.1 `Z-Twist` vs. `S-Twist` — The Non-Negotiable Machine Law (ISO 2:1973)

Hold a thread vertically in front of your eyes and inspect the angle of the outer plies:
- **`Z-Twist` (Standard Machine Sewing Thread):** Plies slope **upward from bottom-left to top-right (`/`), matching the central stroke of the letter `Z`**.
  - Constructed from **`S`-twisted single yarns** plied together with final **`Z`-twist** (`S/Z` balance) so internal torque cancels out and the thread hangs limp without snarling.
  - **Why Single-Needle Machines (incl. Cobra Class 4) REQUIRE `Z-Twist`:** As the rotary/oscillating shuttle hook sweeps the upper thread loop around the bobbin case, it imparts a slight twisting torque. On virtually all single-needle lockstitch machines, hook motion **adds twist to `Z-twist` thread** (keeping plies tight) and **removes twist from `S-twist` thread** (causing instant untwisting, ply separation, loop collapse, and thread snapping!).
- **`S-Twist` (Reverse / Specialty Twist):** Plies slope **upward from bottom-right to top-left (`\`), matching the central stroke of the letter `S`**.
  - Used only on specialized left-hand hook machines, the left needle of certain twin-needle machines, or hand-embroidery/cording applications.
- **Hand Saddle-Stitch Slant Interaction:** Twist direction subtly interacts with hand needle casting! On a **`Z`-twist** round thread (Fil Au Chinois, Vinymo MBT, MeiSi), passing the back needle through and casting **over** aligns with the ply helix for a smoother, tighter slant; pulling aggressively against the twist slightly opens the plies over a 2-meter strand. **Braided threads (Ritza 25 Tiger)** have zero net twist and therefore zero untwisting regardless of seam length!

### 2.2 Thread Structural Architectures Compared

| Architecture | Internal Structure | Cross-Section Shape (`w : h` Aspect) | Hand-Stitch Behavior | Machine-Stitch Behavior | Iconic Examples |
| :--- | :--- | :---: | :--- | :--- | :--- |
| **3-Ply Twisted** | 3 multi-filament strands twisted `S` then plied `Z` | Circular (`1.0 : 1.0`) | Crisp diagonal *point sellier* slant; shows rope texture | Industry standard for all industrial lockstitch machines | *Vinymo MBT*, *A&E Anefil*, *MeiSi*, *Coats Dabond* |
| **Cabled (`3×3` / `2×3`)** | 3 plied yarns twisted together a second time | Round, dense cord (`1.0 : 1.0`) | Ultra-round, high-relief traditional French saddlery crown | Used on needle-and-awl harness stitchers (*Campbell-Randall*) | *Fil Au Chinois Lin Câblé*, *Campbell's Irish Linen* |
| **Flat Braided (8–16 Carrier)** | Interwoven multi-carrier braid heat-flattened | Lenticular / flat ribbon (`~1.8 : 1.0`) | **Zero untwisting**; ribbon fills slanted chisel cut wall-to-wall | Generally hand-only *(braid catches in rotary hooks unless low-speed)* | *Ritza 25 Tiger*, *Slam*, *Galaces*, *Havanna* |
| **Round Braided (Hollow/Core)** | Tubular 8–16 carrier weave | Round (`1.0 : 1.0`), compresses oval | Zero untwisting; heavy bold bead; ideal for rough utility/moccasins | Hand or ultra-heavy slow harness machines | *Maine Thread Waxed Polycord* (round), braided waxed hemp |
| **Monocord** | Parallel untwisted filament bundle resin-fused as one strand | Ribbon-oval (`~1.5 : 1.0`) | Flat, sleek, zero ply-splitting | **Superior needle-eye abrasion resistance** in ultra-thick leather; flat low-profile seam | *Coats Nylbond / Monocord*, *A&E Anecord*, *Nymo* |

---

## 3. Coatings, Bonding, Lubrication & Waxing Chemistry

Raw twisted filaments snag on leather grain, unravel under needle friction, and wick water straight into belt cores. Surface chemistry transforms raw yarn into precision leathercraft thread:

1. **Internal vs. External Resin Bonding (Machine Threads):**
   - **External (Surface) Bonding:** Thermoplastic resin coats the outside of the plied yarn. Good ply lock, slightly stiffer hand, can gum up tension discs if over-applied.
   - **Internal (Penetrating) Bonding:** Polymer resin penetrates *between* individual filaments before heat-setting (e.g., *Vinymo MBT*, *A&E Anefil*, *Amann Strongbond*). Locks every filament together internally while preserving soft drape and clean tension-disc flow. **Mandatory for heavy leather machine sewing (`#138–#415`)**—soft unbonded nylon/poly shreds immediately at the needle eye when piercing `10–14 oz` veg-tan!
2. **Machine Thread Lubrication (Silicone vs. Paraffin):**
   - Industrial bonded threads carry a micro-film (`2–5%` by weight) of silicone or specialty synthetic wax finish to reduce needle friction heat (which can reach `250–320 °C` at `1,500+ SPM` in dense leather).
   - **Warning:** Excessive liquid silicone oil can migrate into unfinished natural veg-tan leather and leave dye-resisting spots before dyeing—always sew *after* dyeing, or use dry-bonded thread on natural veg-tan!
3. **Hand-Sewing Waxes:**
   - **Pure Beeswax:** Natural, warm amber aroma, tacky grip locks saddle stitches during pull-up, softens slightly with finger heat, zero synthetic residue.
   - **Microcrystalline / Paraffin Wax Blend:** Harder, cleaner, less sticky/lint-collecting than raw beeswax (factory coating on *Ritza 25 Tiger* and *MeiSi*).
   - **Traditional Shoemaker's *Coad* (Wax + Pine Rosin + Pitch):** Used historically on Irish linen for harness and Goodyear-welt shoemaking—creates extreme waterproof tack that physically cements thread inside the awl hole.
   - **Over-Waxing Trap:** Excess wax clogs pricking holes, picks up dark bench grime on light/white threads, and leaves dull white streaks on dark aniline leather. Always draw freshly waxed thread through a scrap leather pad or brown paper bag under thumb pressure to melt and strip excess wax before sewing!
4. **Anti-Wicking (WR / Hydrophobic) Finish:**
   - Fluorocarbon-free hydrophobic barrier applied to continuous-filament poly/nylon for waterproof boots, marine upholstery, and outdoor saddlery—blocks capillary water migration through stitch perforations.

---

## 4. Global Thread Numbering & Sizing Systems (Exact Formulas)

Thread manufacturers worldwide use **seven incompatible numbering systems**—half are **Direct Systems** (higher number = thicker thread) and half are **Indirect Systems** (higher number = thinner thread!). SJ Cad's parametric kernel normalizes every thread internally to **canonical diameter (`mm`)** and **linear mass density (`Tex`)**.

### 4.1 Direct Systems (Higher Number = Thicker Thread)

1. **Tex (`T` — ISO 1144 International Standard):** Mass in **grams of 1,000 meters** of thread.
   $$\text{Tex} = \frac{\text{Mass (g)}}{1000\text{ m}} \qquad \text{dtex (Decitex)} = 10 \times \text{Tex}$$
2. **Denier (`den` — Filament/Synthetic Standard):** Mass in **grams of 9,000 meters** of thread.
   $$\text{Denier} = 9 \times \text{Tex} \qquad \Longleftrightarrow \qquad \text{Tex} = \frac{\text{Denier}}{9}$$
   *Example:* A 3-ply filament thread made from three `210 denier` strands is denoted **`210D/3`** (`630 denier total` $\approx \text{Tex } 70$ = US Size `#69`).
3. **US Commercial / Government Size (`#` — Industrial Nylon/Poly Standard):** Derived historically from total denier divided by `10` (plus ~10% twist/bonding take-up).
   - `#69` $\approx 630\text{ den} \to \text{Tex } 70$ (`3 × 210D`, Gov Size **`E`**)
   - `#92` $\approx 840\text{ den} \to \text{Tex } 90$ (`4 × 210D` or `3 × 280D`, Gov Size **`F`**)
   - `#138` $\approx 1260\text{ den} \to \text{Tex } 135$ (`3 × 420D`, Gov Size **`FF`**)
   - `#207` $\approx 1890\text{ den} \to \text{Tex } 210$ (`3 × 630D`, Gov Size **`3-cord`**)
   - `#277` $\approx 2520\text{ den} \to \text{Tex } 270$ (`3 × 840D`, Gov Size **`4-cord`**)
   - `#346` $\approx 3150\text{ den} \to \text{Tex } 350$ (`3 × 1050D`, Gov Size **`5-cord`**)
   - `#415` $\approx 3780\text{ den} \to \text{Tex } 400$ (`3 × 1260D`, Gov Size **`6-cord`**)
   - `#554` $\approx 5040\text{ den} \to \text{Tex } 550$ (`3 × 1680D`, Gov Size **`8-cord`**)
4. **Direct Diameter (`mm`):** Used by *Ritza 25 Tiger* (`0.6, 0.8, 1.0, 1.2, 1.4, 1.7 mm`), *MeiSi* (`M30–M90` paired with `0.35–0.90 mm`), and *Slam*.
   - **Physics-Derived Effective Circular Diameter from Tex:**
     $$d_{\text{eff (mm)}} = \sqrt{\frac{4 \cdot \text{Tex}}{1000 \cdot \pi \cdot \rho_{\text{eff}}}}$$
     where $\rho_{\text{eff}}$ is effective packed bulk density (`~0.85–0.95 g/cm³` for bonded nylon/poly vs. solid polymer density `1.14 / 1.38 g/cm³`, accounting for ~25–35% inter-filament void fraction). For quick CAD approximation on bonded nylon/poly:
     $$d_{\text{mm}} \approx 0.0365 \times \sqrt{\text{Tex}}$$
     *(Check: `Tex 70 -> 0.305 mm`; `Tex 135 -> 0.424 mm`; `Tex 210 -> 0.529 mm`; `Tex 270 -> 0.600 mm`; `Tex 350 -> 0.683 mm` — tracks published micrometer diameters within `±5%`!)*

### 4.2 Indirect Systems (Higher Number = Thinner Thread)

1. **Metric Ticket Number (`Tkt` / `M-ticket` — European Standard, *Amann Serafil*, *Coats*, *Gütermann*):**
   $$\text{Ticket No.} \approx \frac{3000}{\text{Tex}} \quad (\text{exact historical formula: } \frac{1000}{\text{single-ply Tex}} \text{ for 3-ply threads})$$
   - `Tkt 40` $\approx \text{Tex } 70–80$ (`#69`) · `Tkt 30` $\approx \text{Tex } 90–105$ (`#92`) · `Tkt 20` $\approx \text{Tex } 135–150$ (`#138`) · `Tkt 15` $\approx \text{Tex } 210$ (`#207`) · `Tkt 10` $\approx \text{Tex } 270–300$ (`#277`) · `Tkt 8` $\approx \text{Tex } 350$ (`#346`).
2. **French Linen Cable Numbering (*Fil Au Chinois Lin Câblé* — `#332` through `#1032`):**
   - Read the digits as `[Count] + [32]`: the leading digit(s) (`3, 4, 5, 6, 8, 10`) represent the **French linen yarn count** (higher = finer yarn), and **`32`** denotes **3 plies twisted in 2 cabling stages**! Thus `#832` (`0.43 mm`) is finer than `#532` (`0.57 mm`), which is finer than `#332` (`0.77 mm`).
3. **Japanese *Bante* Numbering (*Vinymo MBT* — `#0, #1, #5, #8, #20, #30`):**
   - Inverse scale: `#0` (`~0.85 mm`) is heaviest, `#1` (`~0.65–0.75 mm`), `#5` (`~0.55 mm`), `#8` (`~0.40 mm`), `#20` (`~0.30 mm`).
4. **Irish / British Linen Cord (`18/3, 18/4, 18/5, 18/6, 18/7`):**
   - `18` = **Lea count** (`18 × 300 yards = 5,400 yd/lb` per single strand); the denominator (`/3` to `/7`) = **number of plies** twisted together! (`18/3 ≈ 0.55 mm`, `18/4 ≈ 0.65 mm`, `18/5 ≈ 0.75 mm`, `18/6 ≈ 0.85 mm`, `18/7 ≈ 0.95 mm`).

---

## 5. Master Unified Thread Size, Strength & Needle Cross-Reference

> **Verification Grounding:** Synthesized from American & Efird (A&E), Coats Industrial, Amann Serafil, Toledo Industrial Sewing, Groz-Beckert, Schmetz, Buckleguy / Fil Au Chinois, Julius Koch Ritza 25, and `REFERENCE-SPECS.md` §2.2.

| Tex (`T`) | Denier (`D`) | US Comm. Size | Gov. Letter | Metric Ticket (`Tkt`) | Effective Ø (`mm`) | Effective Ø (`in`) | Nylon 6,6 Break (`lbf` / `N`) | Poly Break (`lbf` / `N`) | Kevlar Break (`lbf` / `N`) | Machine Needle (`US / Nm`) | Cobra Class 4 SPI | Hand Pricking Pitch (`mm`) | Harness Hand Needle (`John James`) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`Tex 45`** | `~420D` | **`#46`** | `B` | `Tkt 60` | `0.23 mm` | `0.0091"` | `7.5 lb` / `33 N` | `7.5 lb` / `33 N` | `~9 lb` / `40 N` | `#14–16` / `90–100` | *(Class 26)* `10–12` | `2.25–2.70 mm` | `#4` (`004`) |
| **`Tex 70`** | `~630D` | **`#69`** | `E` | `Tkt 40` | `0.29 mm` | `0.0115"` | `11.0 lb` / `49 N` | `11.0 lb` / `49 N` | `~12 lb` / `53 N` | `#16–18` / `100–110` | `8–10 SPI` *(Class 26 ideal)* | `2.70–3.00 mm` | `#4` (`004`) |
| **`Tex 90`** | `~840D` | **`#92`** | `F` | `Tkt 30` | `0.34 mm` | `0.0133"` | `14.5 lb` / `64 N` | `15.0 lb` / `67 N` | `~18 lb` / `80 N` | `#19–20` / `120–125` | `8–9 SPI` | `2.70–3.00 mm` | `#4` (`004`) |
| **`Tex 135`** | `~1260D` | **`#138`** | `FF` | `Tkt 20` | `0.41 mm` | `0.0163"` | `22.0 lb` / `98 N` | `23.0 lb` / `102 N` | `~28 lb` / `125 N` | `#22–23` / `140–160` | **`7–8 SPI`** | `3.00–3.38 mm` | `#4` (`004`) / `#2` (`002`) |
| **`Tex 210`** | `~1890D` | **`#207`** | `3-cord` | `Tkt 15` | `0.51 mm` | `0.0200"` | `32.0 lb` / `142 N` | `34.0 lb` / `151 N` | `~43 lb` / `191 N` | `#24–25` / `180–200` | **`6–7 SPI`** | `3.38–3.85 mm` | `#2` (`002`) |
| **`Tex 270`** | `~2520D` | **`#277`** | `4-cord` | `Tkt 10` | `0.59 mm` | `0.0231"` | `45.0 lb` / `200 N` | `46.5 lb` / `207 N` | `~58 lb` / `258 N` | `#25–26` / `200–230` | **`5–6 SPI`** | `3.85–4.00 mm` | `#2` (`002`) / `#1` (`001`) |
| **`Tex 350`** | `~3150D` | **`#346`** | `5-cord` | `Tkt 8` | `0.66 mm` | `0.0258"` | `53.0 lb` / `236 N` | `53.0 lb` / `236 N` | `~70 lb` / `311 N` | `#26–27` / `230–250` | **`4–5 SPI`** | `4.00–5.00 mm` | `#1` (`001`) / `#0` (`000`) |
| **`Tex 400`** | `~3780D` | **`#415`** | `6-cord` | `Tkt 7` | `0.72 mm` | `0.0283"` | `72.0 lb` / `320 N` | `73.0 lb` / `325 N` | `~88 lb` / `391 N` | `#27–28` / `250–280` | **`3–4 SPI`** | `5.00–6.00 mm` | `#0` (`000`) |
| **`Tex 550`** | `~5040D` | **`#554`** | `8-cord` | `Tkt 5` | `0.85 mm` | `0.0335"` | `92.0 lb` / `409 N` | `95.0 lb` / `423 N` | `~115 lb` / `512 N` | `#28–29` / `280–300` | *(Harness only)* `3 SPI` | `5.50–7.00 mm` | `#0` (`000`) / `#1/0` |

> [!NOTE]
> **Diameter Variance Warning:** Published diameters for `#346` vary between `0.633 mm` (`REFERENCE-SPECS.md` §2.2, compressed bonded nylon) and `0.66 mm` (relaxed micrometer average). In SJ Cad's parametric validator, always model thread cross-section with **relaxed diameter (`d_relaxed`)** for visual rendering and **compressed diameter (`d_compressed ≈ 0.85 × d_relaxed`)** for hole-fill & needle-eye clearance calculations!

---

## 6. Premier Leathercraft Brand Datasheets

### 6.1 Fil Au Chinois — *Lin Câblé* (Sajou, France — Waxed Cabled Linen)

The global benchmark for French *haute maroquinerie* (used by Hermès and Parisian ateliers since 1847).

| Size Code | Official Diameter (`mm`) | Approx. Tex | Spool Length (50 g) | Ideal French Iron Pitch (`mm`) | John James Needle | Signature Use Cases |
| :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **`#1032`** | `~0.35 mm` | `~Tex 60` | `~450 m` | `2.25–2.70 mm` | `#4` (`004`) | Miniature watch straps, fine exotic inlays |
| **`#832`** | **`0.43 mm`** | `~Tex 85` | `375 m` | `2.70–3.00 mm` | `#4` (`004`) | Bespoke watch straps (`LG-5`), ultra-fine cardholders |
| **`#632`** | **`0.51 mm`** | `~Tex 115` | `285 m` | `3.00–3.38 mm` | `#4` / `#2` | All-around luxury wallets (`LG-2`), clutches, slim dress belts |
| **`#532`** | **`0.57 mm`** | `~Tex 145` | `250 m` | `3.38–3.85 mm` | `#2` (`002`) | Structured handbags, medium wallets, watch straps (tool) |
| **`#432`** | **`0.63 mm`** | `~Tex 190` | `200 m` | `3.85–4.00 mm` | `#2` (`002`) | Dress & casual belts, structured totes, briefcases (`LG-3`) |
| **`#332`** | **`0.77 mm`** | `~Tex 265` | `133 m` | `4.50–5.00 mm` | `#1` / `#0` | Heavy bridle belts, luggage handles, traditional saddlery |

### 6.2 Julius Koch — *Ritza 25 Tiger Thread* (Germany — 16-Ply Flat Braided Waxed Polyester)

Unmatched zero-untwist reliability and bold ribbon-like stitch presence. Flat lenticular profile (`w : h ≈ 1.8 : 1`).

| Nominal Width (`mm`) | Thickness (`mm`, approx.) | Approx. Tex | Ideal Iron Pitch (`mm`) | John James Needle | Signature Use Cases |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **`0.6 mm`** | `~0.33 mm` | `Tex 70–90` | `3.00–3.85 mm` | `#4` (`004`) / `#2` (`002`) | Wallets (`LG-2`), cardholders, watch straps (`LG-5`), slim goods |
| **`0.8 mm`** | `~0.44 mm` | `Tex 135–200` | `3.85–5.00 mm` | `#2` (`002`) | Universal workhorse: bags (`LG-3`), dress/casual belts, portfolios |
| **`1.0 mm`** | `~0.55 mm` | `Tex 210–270` | `4.50–6.00 mm` | `#1` (`001`) / `#0` (`000`) | Heavy bridle/gun belts (`LG-1`), holsters (`LG-4`), knife sheaths |
| **`1.2 mm`** | `~0.66 mm` | `Tex 350+` | `5.00–6.50 mm` | `#0` (`000`) | Bold heritage belts, heavy luggage, decorative saddle stitching |
| **`1.4 / 1.7 mm`** | `~0.78–0.95 mm` | `Tex 450–600` | `6.00–8.00 mm` | `#1/0` | Moccasins, bold decorative accent seams, heavy harness |

### 6.3 Vinymo — *MBT (Multi-Filament Bonded Thread)* (Japan — Round Bonded Twisted Polyester)

Internally bonded, un-waxed (light bench beeswax optional), works cleanly on **both hand saddle-stitching AND industrial machines**!

| Japanese *Bante* | Approx. Ø (`mm`) | Approx. Tex | US Machine Equiv. | Est. Break Strength (`lb`) | Ideal Pitch (`mm`) | Machine Needle (`Nm`) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`#20`** | `~0.30 mm` | `Tex 45–60` | `#46–#69` | `~9–11 lb` | `2.45–2.70 mm` | `Nm 90–110` |
| **`#8`** | `~0.40 mm` | `Tex 90` | `#92` | `~14–15 lb` | `2.70–3.00 mm` | `Nm 120–130` |
| **`#5`** | `~0.50–0.60 mm` | `Tex 135` | `#138` | `~20–22 lb` | `3.38–3.85 mm` | `Nm 140–160` |
| **`#1`** | `~0.60–0.75 mm` | `Tex 210` | `#207` | `~32–34 lb` | `4.00–5.00 mm` | `Nm 180–200` |
| **`#0`** | `~0.75–1.00 mm` | `Tex 270–350` | `#277–#346` | `~45–53 lb` | `5.00–6.00 mm` | `Nm 200–230` |

### 6.4 MeiSi — *Super Fine Waxed Linen* & *XianGe* Round Waxed Polyester

3-ply precision-polished round profile with double wax dressing—popular modern alternative to Fil Au Chinois with clean metric M-coding.

| MeiSi Code | Diameter (`mm`) | Approx. Tex | Spool Length | Ideal Pitch (`mm`) | Primary Role |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **`M30`** | `0.35 mm` | `Tex 40–50` | `150 m` | `2.70 mm` | Ultra-fine watch straps, high-SPI luxury SLGs |
| **`M40`** | `0.45 mm` | `Tex 60–70` | `90 m` | `3.00–3.38 mm` | Wallets, cardholders, slim structured interiors |
| **`M50`** | `0.55 mm` | `Tex 90–100` | `80 m` | `3.38–3.85 mm` | General wallets, clutches, medium bags |
| **`M60`** | `0.65 mm` | `Tex 120–135` | `50 m` | `3.85–4.00 mm` | Totes, bag handles, medium belts |
| **`M70`** | `0.75 mm` | `Tex 150–210` | `30 m` | `4.50–5.00 mm` | Heavy structural accent seams, rugged straps |
| **`M90`** | `0.90 mm` | `Tex 210–270` | `25 m` | `5.00–6.00 mm` | Heavy belts, bold ornamental saddlery |

---

## 7. Mechanical, Chemical, Thermal & Environmental Failure Modes

A world-class CAD system must model **why seams fail in the real world** so DFM validators warn designers *before* cutting a single hide:

1. **Seam Abrasion Failure (Surface Thread Wearing Through):**
   - Exposed surface thread on belt edges, holster sweat guards, and boot welts wears through years before internal fibers degrade.
   - **Mitigation:** Carve a recessed **stitch groove** (`0.3–0.6 mm` deep on `8–14 oz` veg-tan), step up one thread size, or select high-abrasion bonded **Nylon 6,6** / **Polyester** over linen/cotton.
2. **Knot & Loop Strength Derating:**
   - Bending a thread `180°` around another thread at a lockstitch interlock reduces effective tensile capacity to **loop strength** (`~70–80%` of straight tensile for nylon/poly; only **`~40–50%` for stiff Kevlar**!).
3. **Chemical & Tannin Degradation:**
   - **Vegetable-Tanned Leather (`pH 3.5–4.5`):** Acidic tannins slowly weaken unprotected cotton and corrode mild steel/304 hardware; **polyester, nylon, waxed linen, and PTFE** are unaffected.
   - **Chrome-Tanned Leather (`pH 3.5–4.0` + residual salts):** Attacks cotton; use polyester or nylon.
   - **Sweat & Saltwater (Chlorides + Lactic Acid):** Weakens silk and un-waxed linen over time; watch straps (`LG-5`) lined with Zermatt calf should use **bonded polyester (`Vinymo MBT #8`)** or **waxed polyester (`Ritza 0.6 mm`)** if worn daily in humid climates!
4. **UV Photodegradation:**
   - Ranking from worst to immortal: **Kevlar (uncoated) < Silk < Cotton < Nylon 6,6 < Linen < UV-Stabilized Polyester < ePTFE (*Tenara*)**.
5. **Seam Grinning & Thread Stretch:**
   - When thread elongation is too high or stitch tension is too loose under transverse pull, the seam opens ("grins"), exposing internal lock loops to knife/abrasion snags. Balanced mid-thickness lock tension + appropriate SPI eliminates grinning.

---

## 8. Exact Parametric Thread Consumption Equations (BOM Engine)

Generic "multiply seam by 3×" rules fail badly on leather because stack thickness $t$ ranges from `1.2 mm` (cardholder) to `18.0 mm` (lined holster + welt!). SJ Cad computes exact consumption from **3D stitch path geometry**.

Let:
- $L_{\text{seam}}$ = total arc length of stitch path (`mm`)
- $p$ = stitch pitch (`mm`, where $p = 25.4 / \text{SPI}$)
- $N = \lfloor L_{\text{seam}} / p \rfloor$ = total stitch intervals
- $t$ = total leather stack thickness along seam (`mm`)
- $d$ = effective thread diameter (`mm`)
- $\theta$ = hole slant angle (`rad`, e.g., `42°` French iron, `0°` straight)
- $s_{\text{slit}}$ = pricking slit length (`mm`)
- $n_{\text{back}}$ = total back-tack stitch intervals (start + end, typically `2.5 + 2.5 = 5` for hand or `3 + 3 = 6` for machine)
- $L_{\text{tail}}$ = needle-threading & hand-pulling tail allowance (`mm`, typically `120–180 mm` per needle end for hand stitching; `80–120 mm` start/stop waste per seam on machine)
- $W_{\text{waste}}$ = shop wastage factor (`1.10–1.15` for machine bobbin changes & trims; `1.05` for exact pre-cut hand strands)

### 8.1 Hand Saddle Stitch (*Point Sellier* — Two Needles, One Continuous Strand)

Both strands traverse the surface diagonal $\ell_{\text{surf}}$ AND pass completely through the stack thickness $t$ at every single hole, plus an internal figure-eight cast wrap ($\approx \pi d$):

$$\ell_{\text{surf}} = \sqrt{p^2 + (s_{\text{slit}} \sin\theta)^2}$$
$$L_{\text{saddle}} = \left[ (N + n_{\text{back}}) \cdot \left( 2 \cdot \ell_{\text{surf}} + 2 \cdot t + \pi \cdot d \right) + 2 \cdot L_{\text{tail}} \right] \times W_{\text{waste}}$$

*Sanity Check — Heavy 2-Ply Gun Belt (`L = 1000 mm`, `p = 5.0 mm`, `N = 200`, `t = 6.4 mm`, `d = 0.8 mm`, `s_slit = 2.0 mm`, `θ = 42°`, `n_back = 6`, `L_tail = 150 mm`, `W = 1.05`):*
- $\ell_{\text{surf}} = \sqrt{5.0^2 + (2.0 \cdot 0.669)^2} = 5.176\text{ mm}$
- Per interval: $2(5.176) + 2(6.4) + \pi(0.8) = 25.66\text{ mm}$ (**`5.13×`** seam length — notice how a naive `3.5×` rule would run `1.6 meters` short on a thick gun belt!)
- Total strand: `[206 × 25.66 + 300] × 1.05 = 5,865 mm` (`5.87 m` — triggers the **2-Meter / Arm-Span Hand-Stitching Splice Warning** in SJ Cad!).

### 8.2 Machine Lockstitch (ISO 4915 Class `301` — Cobra Class 4)

In balanced lockstitching, the top thread and bobbin thread meet at the mid-plane ($t/2$), so each strand penetrates $t/2$ down and $t/2$ back up (total vertical path $= t$ per stitch per strand, plus half-interlock wrap $\approx \pi d$):

$$L_{\text{top}} = \left[ (N + n_{\text{back}}) \cdot \left( p + t + \pi \cdot d_{\text{top}} \right) + L_{\text{tail,top}} \right] \times W_{\text{waste}}$$
$$L_{\text{bobbin}} = \left[ (N + n_{\text{back}}) \cdot \left( p + t + \pi \cdot d_{\text{bobbin}} \right) + L_{\text{tail,bob}} \right] \times W_{\text{waste}}$$
$$L_{\text{total,301}} = L_{\text{top}} + L_{\text{bobbin}}$$

*Sanity Check — Cobra Class 4 Dress Belt (`L = 1000 mm`, `6 SPI -> p = 4.233 mm`, `N = 236`, `t = 4.5 mm`, `#207` top `0.51 mm` / `#138` bobbin `0.41 mm`, `n_back = 6`, `L_tail = 100 mm`, `W = 1.15`):*
- $L_{\text{top}} = [242 \times (4.233 + 4.5 + 1.60) + 100] \times 1.15 = 2,991\text{ mm}$ (`~3.0×` seam length)
- $L_{\text{bobbin}} = [242 \times (4.233 + 4.5 + 1.29) + 100] \times 1.15 = 2,904\text{ mm}$ (`~2.9×` seam length)
- Total thread consumed: **`5.90 m`** (almost `2×` higher than thin-fabric `2.5×` textbook ratios because `4.5 mm` leather thickness dominates vertical loop depth!).

### 8.3 Machine Zigzag Lockstitch (ISO 4915 Class `304`, Swing Width $w_z$)

Replace straight advance $p$ with diagonal throw $\sqrt{p^2 + w_z^2}$:
$$L_{\text{top,304}} = \left[ (N + n_{\text{back}}) \cdot \left( \sqrt{p^2 + w_z^2} + t + \pi d_{\text{top}} \right) + L_{\text{tail}} \right] \times W_{\text{waste}}$$

### 8.4 Two-Thread Chainstitch (ISO 4915 Class `401`)

Needle thread supplies ~25–30% of loop (`p + 2t`) while looper thread forms the continuous under-chain (`~2.5p + 2t + 4πd`), yielding `~5.0×–6.5×` total thread on thin-to-medium leather.

---

*Next Volume:* [Volume 2 — Hand & Industrial Machine Sewing Techniques, ISO 4915 & Stitch Design](./02-hand-and-machine-sewing-techniques.md) · [Back to Master Index](./README.md)
