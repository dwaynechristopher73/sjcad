# Volume 8 — Special-Purpose & Technical Liners + World-Class Leather CAD System Architecture

> **Part of:** [SJ Cad Leather Knowledge Base](./README.md)
> **Scope:** Comprehensive material & bench-engineering encyclopedia across **10 functional domains of special-purpose liners** (hypoallergenic/sweat-proof skin-contact, RFID/NFC/EMI Faraday shielding, ballistic/cut/abrasion protection, waterproof/breathable seam physics, non-marring optical/horological/anti-tarnish & steel-corrosion laws, Poron XRD/EVA impact shock, thermal/FR/acoustic, friction-engineered grip vs. quick-draw, antimicrobial/medical, and luxury woven heritage textiles), a **Master Product Construction Decision Matrix**, and the **Complete World-Class Multi-Layer Leather CAD Engine & 12-Rule Automated DFM Architecture** for SJ Cad.
> **SJ Cad Integration:** Master architectural specification bridging `@sjcad/leather`, `@sjcad/interchange`, `@sjcad/horology` (`HG-1 <-> LG-5`), `@sjcad/app` (Leather Studio & 3D Viewport), and physical shop machines (`OWNER-INPUTS.md` §2–§5).

---

## Table of Contents

1. [Domain 1 — Skin-Contact, Hypoallergenic & Sweat-Resistant Liners](#1-domain-1--skin-contact-hypoallergenic--sweat-resistant-liners)
2. [Domain 2 — Electromagnetic Shielding (RFID / NFC / EMI Faraday Liners)](#2-domain-2--electromagnetic-shielding-rfid--nfc--emi-faraday-liners)
3. [Domain 3 — Ballistic, Cut-, Puncture- & Extreme-Abrasion Liners](#3-domain-3--ballistic-cut--puncture--extreme-abrasion-liners)
4. [Domain 4 — Waterproof, Breathable & Weather-Sealed Liners](#4-domain-4--waterproof-breathable--weather-sealed-liners)
5. [Domain 5 — Non-Marring, Optical, Horological, Anti-Tarnish & Corrosion-Safe Liners](#5-domain-5--non-marring-optical-horological-anti-tarnish--corrosion-safe-liners)
6. [Domain 6 — Impact-Absorbing, Shock-Damping & Ergonomic Cushion Liners](#6-domain-6--impact-absorbing-shock-damping--ergonomic-cushion-liners)
7. [Domain 7 — Thermal, Fire-Retardant & Acoustic Liners](#7-domain-7--thermal-fire-retardant--acoustic-liners)
8. [Domain 8 — Friction-Engineered Liners (High-Grip Anti-Slip vs. Zero-Drag Quick-Draw)](#8-domain-8--friction-engineered-liners-high-grip-anti-slip-vs-zero-drag-quick-draw)
9. [Domain 9 — Antimicrobial, Odor-Control & Medical/Orthotic Liners](#9-domain-9--antimicrobial-odor-control--medicalorthotic-liners)
10. [Domain 10 — Luxury Heritage Woven Textile Liners & Adhesive Strike-Through Control](#10-domain-10--luxury-heritage-woven-textile-liners--adhesive-strike-through-control)
11. [Master Decision Matrix: Selecting Construction & Liner by Product Family](#11-master-decision-matrix-selecting-construction--liner-by-product-family)
12. [World-Class Leather CAD System Architecture for SJ Cad (The Full Blueprint)](#12-world-class-leather-cad-system-architecture-for-sj-cad-the-full-blueprint)

---

## 1. Domain 1 — Skin-Contact, Hypoallergenic & Sweat-Resistant Liners

Direct human skin contact exposes liners to **saline perspiration (`pH 4.5–6.5`), sebum oils, body heat (`37 °C`), UV, and repeated flexure** — conditions that rapidly rot ordinary veg-tan splits or trigger nickel/chromium contact dermatitis.

| Liner Material | Composition & Tannage | Typical Thickness | Key Engineering Advantages | Craft & CAD Integration Rules |
| :--- | :--- | :---: | :--- | :--- |
| **Zermatt Calfskin** *(Tanneries Haas, France)* | Specialized hypoallergenic treated full-grain French calfskin | `0.8–1.2 mm` (`2–3 oz`) | **Global gold standard for watch straps (`LG-5`).** Resists sweat saturation, salt cracking, discoloration, and allergic irritation; silky matte hand. | **Cannot water-burnish** -> pair with multi-coat heat-ironed edge paint or *rembordé*; always glue over `R = 30–35 mm` curved mandrel! |
| **Alran Chèvre Sully** *(Tarn, France)* | Full-grain French goatskin (veg-retan / chrome-retan variants) | `0.6–1.1 mm` (`1.5–2.75 oz`) | Tight, naturally hydrophobic fine pebble grain, extraordinary tear-strength-to-weight ratio, vibrant non-crocking dyes. | Ideal for luxury wallet interiors (`LG-2`), slim watch straps, and high-wear bag interiors; skives cleanly down to `0.35 mm`. |
| **FKM Fluoroelastomer / Vulcanized Caoutchouc Hybrid** *(Hirsch Performance style)* | Molded ribbed fluoroelastomer rubber backing bonded to leather face | `1.5–2.5 mm` (ribbed channels) | **100% waterproof, zero-sweat retention**, molded airflow ridges keep wrist dry during athletic/tropical wear; `3×–5×` longer strap lifespan. | Requires **primer/halogenation + PU adhesive** (standard neoprene cement peels off FKM!) + mechanical lockstitching strictly along flat perimeter channels; **no laser cutting on FKM (releases toxic HF gas!)**. |
| **Aldehyde-/Chrome-Free Organic Calf (FOC / Zeolite-Tanned)** | Metal-free wet-white / pure veg calfskin | `0.8–1.4 mm` | Certified zero-chromium contact safety for sensitive skin, medical braces, and heirloom veg-burnishable straps. | Absorbs moisture more readily than Zermatt -> seal lightly with neutral beeswax/carnauba balm. |

---

## 2. Domain 2 — Electromagnetic Shielding (RFID / NFC / EMI Faraday Liners)

Contactless payment cards (`ISO/IEC 14443` @ **`13.56 MHz` HF/NFC**), legacy building access badges (**`125 kHz` LF inductive**), e-passports, and automotive key fobs (**`315 / 433.92 MHz` UHF**) demand radically different shielding physics:

| Shielding Material | Active Mechanism | Frequency Attenuation Coverage | Thickness | Craft & CAD Rules |
| :--- | :--- | :--- | :---: | :--- |
| **Cryptalloy** *(Kryptonic Technologies)* | Proprietary ferromagnetic + conductive composite foil (high magnetic permeability $\mu_r$ + conductivity $\sigma$) | **Broadband certified:** `125 kHz` LF (magnetic induction!), `13.56 MHz` HF/NFC, `860–960 MHz` UHF, up to `4+ GHz` | `~0.10–0.20 mm` | **Gold standard for RFID wallets (`LG-2`) & passport folios.** Soft, tear-resistant, silent (no loud crinkle), sew-through with tight lockstitch tension. |
| **Shieldex / Nickel-Copper Ripstop Taffeta** | Silver-, copper-, or nickel-plated woven nylon/polyester textile | Strong `13.56 MHz` HF through `10 GHz` EMI/RF (`60–90 dB`); weaker at `125 kHz` LF magnetic field unless multi-layered | `0.08–0.12 mm` | Ultra-supple, feels like thin silk lining, ideal for full Faraday key-fob pouches and executive laptop/phone sleeves. **Avoid exposing raw conductive fabric directly to skin/moisture** (copper/nickel oxidizes and stains). |
| **Aluminum / Mylar Laminate Foil** | Conductive reflection only | `13.56 MHz` HF only (**fails `125 kHz` LF!**) | `0.05–0.10 mm` | Crinkles loudly and fatigues/cracks along wallet fold creases within months -> **avoid in heirloom leathercraft**. |

### 2.1 Faraday-Cage Geometry Rules for Leather CAD (Eliminating RF Leakage!)

```mermaid
flowchart LR
    CARD["ISO ID-1 Card (85.60 × 53.98 mm)"] --> SHADOW["Cryptalloy Shielding Layer MUST extend >= 8-10 mm past ALL 4 card edges (continuous over wallet spine fold!)"]
    SHADOW --> SEAM["Seam & Flap Overlap: For full Faraday pouches (key fobs), folded flap MUST overlap conductive mouth by >= 15-20 mm with ZERO unshielded side gusset slits!"]
    SEAM --> STITCH["Stitching: Sew through with fine needle (#18-#22 / 3.0-3.38 mm iron); tight thread closes micro-punctures (< λ/1000 — zero RF aperture leak)."]
```

- **Wallet Card-Shadow Rule:** Never cut Cryptalloy with a gap at the bifold center spine! Wrap one continuous piece across the exterior shell (sandwiched between outer leather and inner base) so every card sits inside a full double-sided electromagnetic shadow when closed.
- **Selective "Tap-to-Pay" Pocket Option:** World-class modern wallets intentionally leave **one exterior quick-access transit pocket OUTSIDE the shielding plane** while isolating all inner credit/ID slots behind Cryptalloy — an explicit per-pocket boolean (`rfidShielded: true | false`) in SJ Cad's wallet builder!

---

## 3. Domain 3 — Ballistic, Cut-, Puncture- & Extreme-Abrasion Liners

Used in concealed-carry holsters (`LG-4`), heavy knife sheaths, motorcycle apparel/panniers, anti-theft travel bags (`LG-3`), and work-grade straps:

| Liner Material | Primary Hazard Mitigated | Thickness / Weight | Critical Workshop & CAD Rules |
| :--- | :--- | :---: | :--- |
| **Kevlar / Twaron** *(Para-Aramid Woven/Felt)* | Slash, cut, high-tensile rip, abrasion, high heat (`~425 °C` decomposition) | `0.30–0.80 mm` (`200–450 gsm`) | **Standard steel shears & regular clicker blades dull instantly!** Cut with **micro-serrated aramid shears** or dedicated hardened forged dies; keep UV-shielded (UV degrades aramid strength); raw edges fray wildly -> seal with `5–8 mm` adhesive margin or folded seam! |
| **Dyneema / Spectra** *(UHMWPE Composite / Woven)* | Extreme slash/cut & highest strength-to-weight tensile fiber (`15×` steel by weight) | `0.25–0.60 mm` | Ultra-slick low surface energy — **ordinary contact cement does NOT bond to pure UHMWPE!** Use TPU/polyester-laminated Dyneema composite (`DCF` / hybrid) or rely on mechanical perimeter lockstitching. Low melting point (`~145 °C`) -> **no hot fileteuse near edges!** |
| **Cordura 500D / 1000D** *(Air-Textured Nylon 6,6)* | Heavy internal cargo abrasion (tools, camera lenses, metal buckles) | `0.50–0.85 mm` | DWR/PU-backed sides bond cleanly with PU cement; seal cut edges via hot-knife or **CO₂ laser** (clean fused edge!) or bind with grosgrain/French binding inside drop-in bag liners. |
| **Stingray (*Galuchat*) / Sharkskin / Kangaroo Leather** | Natural biological puncture, scrape & extreme tear-strength leather liners | `0.6–1.4 mm` | **Kangaroo** is the strongest natural leather per millimeter (ideal `0.6–0.8 mm` ultra-slim indestructible wallet liner!); **Stingray** calcium-pearl denticles destroy sewing needles -> pre-drill or grind stitch channel flat! |
| **Sacrificial Veg-Tan Blade Welt** | Razor knife edge severing sheath stitching (`LG-4`) | `3.2–4.8 mm` (`8–12 oz`) | Mandatory 3rd middle strip (`10–15 mm` wide) running along the entire cutting-edge perimeter of every knife sheath, stitched strictly through `[Face + Welt + Back]`. |

---

## 4. Domain 4 — Waterproof, Breathable & Weather-Sealed Liners

### 4.1 The Stitch-Hole Penetration Law (Why Sewing Ruins Waterproof Membranes!)

> [!IMPORTANT]
> **Every single needle hole punched through a waterproof membrane (`Gore-Tex`, `ePTFE`, `TPU`, `X-Pac`) becomes a capillary water leak under hydrostatic head!** Simply laminating Gore-Tex between leather plies and sewing it on a Cobra Class 4 creates a perforated sieve.

#### Three Engineered Waterproof Construction Patterns
1. **Independent Seam-Taped Floating Sub-Liner (Gold Standard for Bags & Panniers):** Construct the waterproof `TPU-coated Ripstop`, `X-Pac`, or `3-Layer ePTFE` liner as an **independent floating drop-in bag** (Vol. 7 §6.2 negative ease), heat-seal every internal seam with **`18–22 mm` hot-melt waterproof seam tape** (`Melco` / `3-layer tricot tape`), and attach it ONLY above the waterline (roll-top collar or weather-flapped zipper rim).
2. **RF / Ultrasonic Welded Drop-In Bladder:** Zero stitch holes anywhere in the waterproof compartment — welded `TPU` liner hangs inside a full-grain bridle leather outer shell.
3. **Waxed Cotton Canvas (`10–18 oz` Halley Stevensons / Martexin):** Water-resistant (not submersible), breathable, self-healing cotton fibers swell slightly when wet to tighten around stitches, bonds easily with rubber/PU cement, and ages alongside full-grain bridle leather!

---

## 5. Domain 5 — Non-Marring, Optical, Horological, Anti-Tarnish & Corrosion-Safe Liners

**Critical for SJ Cad's Horology (`HG-1`, `HG-3`), Foundry Brass (`MG-4`), and Firearm Holster (`LG-4`) verticals!**

### 5.1 THE CHROME-TAN STEEL CORROSION LAW (MANDATORY SAFETY RULE!)

> [!CAUTION]
> **NEVER line blued/carbon steel firearm holsters, high-carbon knife sheaths, or long-term mechanical watch storage rolls with standard chrome-tanned leather in direct contact with bare metal!**
> Residual trivalent chromium salts, chlorides, and acid-processing residues in chrome-tanned leather act as hygroscopic electrolytes — absorbing atmospheric humidity and driving rapid **galvanic pitting and red rust** directly onto gun bluing, polished watch cases, and carbon blades!
> - **Safe Holster / Sheath Interiors:** Pure **100% vegetable-tanned full-grain leather** (proper buffered `pH 3.5–4.5`, smooth glazed grain facing inward — e.g., Wickett & Craig / Hermann Oak), **smooth Kydex**, or **Alcantara / Ultrasuede** (for non-carry display cases).

### 5.2 Luxury Non-Marring & Horological Liner Matrix

| Liner Material | Fiber / Surface Physics | Thickness | Best Applications | Special Handling Notes |
| :--- | :--- | :---: | :--- | :--- |
| **Alcantara / Ultrasuede** | Ultra-fine non-woven polyester (`68%`) + polyurethane (`32%`) micro-suede | `0.6–1.2 mm` | **Watch rolls (`HG-1`), horology presentation boxes, eyewear/camera cases, supercar interiors.** | Zero lint shedding, non-abrasive on mirror-polished `316L` watch bezels & AR-coated sapphire crystals, stain-resistant, cuts cleanly on CO₂ laser without fraying! |
| **Pacific Silvercloth (Anti-Tarnish Flannel)** | Brushed 100% cotton flannel embedded with microscopic pure metallic silver particles | `0.6–0.9 mm` | **Sterling silver watch cases, solid cast brass buckles (`MG-4`), jewelry & horology travel rolls.** | Embedded silver scavenges airborne sulfur ($\text{H}_2\text{S}$) before it reaches your watch/buckle, keeping silver & brass mirror-bright for years! Never wash (washes out active silver); glue with dry-film/double-sided transfer tape so liquid glue never seals off active flannel fibers! |
| **Natural Pigskin / Lambskin Suede** *(Veg-Tanned!)* | Ultra-soft velvety split or full-grain sueded skin | `0.6–1.0 mm` | Traditional jewelry trays, soft optical pouches, lightweight dress bags. | Specify **veg-tanned or chrome-free** suede for metal/watch storage; brush loose nap dust thoroughly before assembly. |
| **Oil-Tanned Chamois (Cod-Oil Sheepskin)** | Ultra-supple open-pore cod-oil-tanned flesh split | `0.8–1.2 mm` | Precision lens cases, antique pocket-watch pouches. | Naturally lint-free and non-scratching; delicate tensile strength -> always fully laminated onto a rigid leather/Salpa exterior! |

---

## 6. Domain 6 — Impact-Absorbing, Shock-Damping & Ergonomic Cushion Liners

| Cushion Liner | Energy-Absorption Physics | Typical Thickness | Compression Set Resistance | Best Applications & Bench Rules |
| :--- | :--- | :---: | :---: | :--- |
| **Poron XRD** *(Rogers Corp.)* | Strain-rate-sensitive open-cell microcellular urethane (soft at low strain rate, transiently stiffens on high-speed impact, absorbing up to `90%` impact energy) | `1.5, 2.0, 3.0, 4.0 mm` | **Exceptional (`< 5%` permanent set)** | **Gold standard for watch travel pods, camera bags, laptop sleeves, padded shoulder straps.** Cut with knife/clicker die (avoid laser); always encapsulate behind a smooth face/liner (Alcantara, Chèvre, or Cordura). |
| **Closed-Cell EVA / XLPE Foam** | Resilient cross-linked closed-cell foam (waterproof, buoyant) | `2.0–6.0 mm` | Good (`10–15%`) | Lightweight structured laptop sleeves, padded bag dividers, molded camera inserts; bevel outer edges `45°` (`inset >= 4 mm` inside stitch line!) so seams stay slim! |
| **Natural Latex Foam** | High-rebound plush elastic rubber foam | `1.5–4.0 mm` | Very Good | Plush dress watch straps, padded leather armrests, soft luxury clutch walls. |
| **3D Air-Spacer Mesh** | Knitted monofilament vertical-pillar breathable polyester mesh | `2.5–4.0 mm` | Good | Ergonomic backpack backs, heavy camera/guitar shoulder pads, hot-climate carry rigs — promotes continuous evaporative airflow where leather traps sweat. |

---

## 7. Domain 7 — Thermal, Fire-Retardant & Acoustic Liners

| Functional Domain | Liner Material | Thickness | Performance Envelope | Craft & CAD Integration |
| :--- | :--- | :---: | :--- | :--- |
| **Cold-Weather Thermal & Acoustic** | **100% Merino Wool Felt** (`SAE F-1 / F-3` dense or soft) | `1.5–5.0 mm` | High thermal insulation (`R`-value), natural moisture buffering (`30%` weight without feeling wet), zero-fray cut edges, acoustic damping. | Cuts razor-clean on CO₂ laser or clicker die; ideal for winter instrument cases, laptop sleeves, watch-case cushions, and Scandinavian-style minimalist sleeves. |
| **Shearling (Wool-On Sheepskin)** | Full-grain lambskin with `8–18 mm` dense fleece intact | `10–20 mm` | Ultimate cushioned warmth & gun-case shock protection. | Trim wool pile flush (`3–4 mm`) strictly along all seam allowances (`10 mm` border) using clippers before sewing so Cobra Class 4 feed doesn't jam! |
| **Active Thermal Regulation** | **Outlast PCM** *(Phase-Change Material)* / **Thinsulate** | `1.5–4.0 mm` | Absorbs/releases latent heat across target temperature band; ultra-thin high-clo thermal barrier. | Always install as a floating/quilted middle layer between leather and breathable fabric liner. |
| **Radiant Thermal Barrier** | **Aluminized Mylar / Silica Aerogel Blanket** | `0.5–3.0 mm` | Reflects radiant heat (`> 90%`) in insulated leather flask wraps, tool rolls, and hot-exhaust motorcycle saddlebags. | Place facing heat source behind leather or behind fire-resistant aramid outer liner; never puncture unnecessarily. |
| **Fire-Retardant / Foundry & Welding** | **Nomex (Meta-Aramid)** / **FR Proban Cotton** | `0.4–0.9 mm` | Self-extinguishing, does not melt or drip (`> 370 °C` char) — mandatory for foundry casting aprons (`MG-4` brass/bronze pouring!), welding gloves, and hot-slag shields. | **MUST stitch with Nomex or Kevlar FR thread** — standard polyester/nylon thread melts at `220–260 °C` and drops the seam apart under sparks! |

---

## 8. Domain 8 — Friction-Engineered Liners (High-Grip Anti-Slip vs. Zero-Drag Quick-Draw)

Friction coefficient ($\mu$) between the liner and whatever touches it is a deliberate design variable:

| Friction Objective | Ideal Liner Materials | Typical $\mu$ | Engineering Application |
| :--- | :--- | :---: | :--- |
| **Ultra-Low Friction (Effortless Glide / Quick-Draw)** | **Glazed Horsehide / Veg-Tan Grain-In**, **Alran Chèvre Sully**, **Silk Moiré / Satin Taffeta**, **PTFE-Coated Glass Cloth**, **Smooth Thermoformed Kydex** | `0.15–0.30` | **Wallet card slots** (cards slide in/out smoothly without gripping!), **OWB/IWB holster interiors** (snag-free draw with zero suede lint trapping grit!), **pocket-watch sleeves**. |
| **High Friction (Anti-Slip Retention)** | **Roughout Full-Grain Suede**, **Silicone-Dot / Micro-Grip Neoprene**, **Textured Rubberized Microfiber**, **Velvet-Napped Pigskin** | `0.65–1.10` | **Underside of heavy camera/guitar/messenger shoulder pads** (stays locked on shoulder!), **IWB holster body-side backing** (stops shifting inside waistband), **desk-mat undersides**. |

> [!TIP]
> **The Suede Holster Grit Warning:** While soft suede feels luxurious inside a gun holster, open fibrous nap traps microscopic quartz dust and sand grains, turning the liner into fine sandpaper that wears firearm bluing faster than **smooth, hard-glazed grain-side veg-tan**! For daily-carry leather holsters (`LG-4`), orient **smooth glazed veg-tan grain inward** against the firearm!

---

## 9. Domain 9 — Antimicrobial, Odor-Control & Medical/Orthotic Liners

For prosthetic leather cuffs, orthotic braces, equestrian girth pads, and heavy-sweat wearable straps:
- **Silver-Ion (`Ag+`) / Copper-Ion Treated Microfiber & Technical Knits:** Permanently inhibit bacterial growth (*Staphylococcus* / odor-causing microbes) without leaching toxic biocides.
- **Perforated / Micro-Skived Breathable Lining:** Adding deterministic CAD micro-perforation arrays (`Ø1.0–1.5 mm` holes on `5–8 mm` staggered hex pitch, keeping `>= 8 mm` clear of stitch lines and structural holes!) reduces trapped humidity by `> 60%` in watch straps, cuffs, and shoulder pads.
- **Medical-Grade Chrome-Free / Zeolite-Tanned Calf (`ISO 17075` Cr(VI)-Free):** Eliminates hexavalent chromium sensitization risk on prolonged open-pore skin contact.

---

## 10. Domain 10 — Luxury Heritage Woven Textile Liners & Adhesive Strike-Through Control

Bespoke English trunks, French attaché cases, and heritage wallets routinely line interiors with **Irish Linen**, **Heavy Cotton Herringbone / Drill (`8–12 oz`)**, **Silk Moiré / Satin Taffeta**, **Liberty Tana Lawn**, **Scottish Wool Tartan**, or **Japanese Sashiko / Selvedge Canvas**.

### 10.1 The #1 Textile-to-Leather Failure: Adhesive Strike-Through ("Glue Bleed")
Applying liquid contact cement directly to the back of silk, linen, or cotton fabric immediately soaks through the weave pores, creating permanent dark, crunchy, ruined stains on the visible textile face!

#### The 3 Proven Master Bonding Methods for Textile Liners
1. **Paper-Backed Dry Transfer Adhesive Film (*HeatnBond* / `3M 9485PC` / `Renia` Dry-Film Adhesive):** Iron or roll a solvent-free solid pressure-sensitive / heat-activated adhesive film onto the textile back first -> zero liquid penetration!
2. **Pre-Backed Textile-to-Paper / Fusible Interfacing (*Contrecollage*):** Professionally laminate thin silk or Liberty cotton onto a `0.15 mm` non-woven **fusible backing (*Vlieseline* / *Velodon*)** or thin kraft tissue *before* applying water-based contact cement to the sealed back!
3. **Floating Drop-In Textile Bag (Zero Wall Glue):** Sew the woven linen/herringbone/tartan interior as an independent **drop-in liner** with exact negative ease (Vol. 7 §6.2) and finish all raw fabric edges with **French seams, overlock, or `12 mm` seam allowance + pinking/fray-seal** so woven yarns NEVER unravel!

---

## 11. Master Decision Matrix: Selecting Construction & Liner by Product Family

| Product Family (`OWNER-INPUTS.md`) | Recommended Layer Architecture | Face -> Core -> Liner Stack | Edge Finish | Key CAD / Bench Rule |
| :--- | :--- | :--- | :--- | :--- |
| **Heritage Everyday Belt (`LG-1`)** | **2-Layer FG + FG** (Vol. 5) | `5–6 oz` W&C Bridle / Horween CXL -> *(none)* -> `4–5 oz` Bridle / Horsebutt | Burnished (`#2` bevel) | `0°/0°` opposing-belly flip; pre-curved `R = 200 mm`; deglaze CXL before solvent glue! |
| **Heavy CCW Gun Belt (`LG-1`, `OR-06`)** | **3-Layer Rigid Core** (Vol. 7) | `5–6 oz` FG Bridle -> **`0.51 mm` `301` Stainless Core** -> `5–6 oz` FG Bridle | Burnished (`#3` bevel) | `C_needle >= 2.0 mm`, `R >= 3 mm` steel corners, stop `>= 25 mm` past buckle fold; Cobra `#277/#346` (`4–5 SPI`). |
| **Luxury Dress Belt (`LG-1` Dress)** | **3-Layer *Bombé* or 2-Layer Hybrid** (Vol. 6–7) | `3.5 oz` Box/Epsom/Buttero -> `1.5 mm` Skived *Âme* + `0.2 mm` Velodon -> `3 oz` Zermatt / WYNY TG | Multi-coat heat-ironed Edge Paint | Expand face width by $\Delta W_{\text{dome}}$; bone-folder mold shoulders; `6–7 SPI` `#207`. |
| **Bifold / Card Wallet (`LG-2`)** | **2-Layer FG+FG or 3-Layer RFID/Salpa** (Vol. 5, 7, 8) | `3 oz` Buttero/Shell -> `0.3 mm` Salpa + **`Cryptalloy` RFID** + `0.2 mm` Velodon lips -> `1.5 oz` Chèvre Sully | Burnished, Painted, or *Rembordé* | Outer shell `+8–12 mm` wider across spine fold; skive T-slot feet to `0.4 mm`; Cryptalloy covers `+10 mm` past ID-1 cards! |
| **Structured Tote / Briefcase (`LG-3`)** | **3-Layer *Doublé-Collé* or Floating Liner** (Vol. 7) | `5 oz` FG Bridle/Barénia -> `0.8–1.2 mm` Salpa/Bontex (inset `1.5 mm` inside stitch!) -> `2.5 oz` Chèvre / Alcantara / Waxed Canvas | *Sellier* Paint/Burnish or *Retourné* | Cross-ply `0°/90°`; beveled `1.0 mm` hardware backer discs; apply exact negative ease on drop-in liners! |
| **Molded Gun Holster / Knife Sheath (`LG-4`)** | **2-Layer Veg FG+FG** (+ Blade Welt for Sheaths) | `6–7 oz` Unfinished Veg-Tan Bend -> *(Welt `8–10 oz` on sheaths)* -> `4–5 oz` Smooth Glazed Veg-Tan Grain-In | Burnished & Beeswax-Sealed | **ZERO Chrome-Tan** (rust ban!); smooth glazed grain inward (no suede grit!); wet-mold together! |
| **Bespoke Watch Strap (`LG-5 <-> HG-1`)** | **3–4 Layer *Bombé* + Velodon + Zermatt** (Vol. 7–8) | `1.0 mm` Shell/Alligator/Calf -> `0.2 mm` Velodon + Tapered `2.0->0 mm` *Âme* -> `1.0 mm` **Zermatt Haas** | Multi-coat heat-ironed Edge Paint | Mandatory curved mandrel (`R = 30–35 mm`); expand face by $\Delta W_{\text{trap}}$; lug fold `<= 2.6 mm` to clear `HG-1` case! |
| **Horology Watch Roll / Buckle Case (`HG-1`, `MG-4`)** | **3-Layer Shock + Anti-Tarnish / Non-Marring** (Vol. 7–8) | `3.5 oz` FG Veg Calf -> `2.0 mm` **Poron XRD** + `0.6 mm` Salpa -> **Alcantara** or **Pacific Silvercloth** | *Rembordé* or Edge Paint | **ZERO Chrome-Tan**; dry-film adhesive on Silvercloth; Poron inset `4 mm` inside stitch lines! |

---

## 12. World-Class Leather CAD System Architecture for SJ Cad (The Full Blueprint)

Most CAD tools (SolidWorks, Fusion 360, Rhino) treat leather as **isotropic sheet metal** or **zero-thickness surfaces**. Even dedicated 2D leather pattern apps treat a product as a single flat outline.

By encoding Volumes 1–8 directly into `@sjcad/leather`, `@sjcad/interchange`, and `@sjcad/app`, **SJ Cad becomes the first physics-aware, multi-layer parametric 3D-to-2D Leather CAD/CAM system in the world**:

```mermaid
flowchart TD
    subgraph KB["1. Material & Physics Registry (@sjcad/leather/materials)"]
        M1["HideLibrary (FG / TG / Split, Tannage, Modulus E, Min Skive, Burnishable, Wax/Oil Flag, Chrome-Corrosion Flag)"]
        M2["Core & Technical Liner Catalog (301 Steel, Kydex, Velodon, Salpa, Bontex, Cryptalloy, Poron, Zermatt, Alcantara — incl. Laser-Safety & Stitch-Class)"]
    end

    subgraph STACK["2. Parametric Multi-Ply Stack Graph (LeatherLayerStackV2)"]
        S1["Ordered Z-Stack: Face -> Interlining(s) -> Core(s) -> Hardware Backers -> Liner"]
        S2["Per-Ply Grain Orientation (0°/0°, 0°/90°, Opposing-Belly) & Attachment Mode (Full-Glue, Curved-Mandrel, Dry-Hinge, Floating Drop-In)"]
    end

    subgraph SOLVERS["3. Physics & Geometric CAD Solvers"]
        G1["Dissimilar-Modulus Neutral-Axis & Curved-Lamination Solver (k_eff, ΔL, Buckle Risk)"]
        G2["3D Bombé Lofting + Analytical 2D Crown Drape-Expansion Solver (ΔW_dome / ΔW_trap)"]
        G3["Drop-In Floating Liner Negative-Ease Solver (Width/Height/Gusset Perimeter Reduction)"]
        G4["Skiving, Rembordé Corner-Notch & Hardware Backer Generator"]
        G5["12-Rule Automated Leather DFM Validator (Zero-Guess Shop Safety Gate)"]
    end

    subgraph OUTPUT["4. Dual 3D Viewport + Shop-Ready Multi-Ply CAM Pack"]
        O1["3D Sculpted OCCT B-Rep & PBR Preview (True Multi-Layer Cross-Section, Domed Bombé, Cast Buckles, Watch Pairing)"]
        O2["Per-Ply 1:1 SVG/DXF Layers (cut, overcut, net, stitch, skive, crease, core-placement, dry-hinge, backer)"]
        O3["Per-Ply Grain-Locked Hide Nesting (L-04) + Clicker Tonnage (OR-11) + Automated Bench Traveller Sheet"]
    end

    KB --> STACK --> SOLVERS --> OUTPUT
```

### 12.1 The 12 Automated Leather DFM Validation Rules (Built Directly Into `@sjcad/leather`)

Every time a designer modifies a layer thickness, material, core, bend radius, or export target, SJ Cad's headless DFM engine runs these **12 deterministic checks** in `< 2 ms`:

| Rule ID | Check Name | Mathematical / Material Trigger | Severity | Automated Action / Remedy |
| :---: | :--- | :--- | :---: | :--- |
| **`DFM-L01`** | **Core-to-Stitch Needle Clearance** | `coreInsetMm - stitchEdgeMarginMm < minCoreStitchClearanceMm` (`1.5–2.0 mm` for rigid cores) | **HARD ERROR** | Blocks Cobra Class 4 needle strike; auto-suggests safe `W_core` max. |
| **`DFM-L02`** | **Rigid Core Corner-Radius Guard** | Any vertex radius `< 3.0 mm` on metal/Kydex/G10 core | **HARD ERROR** | Auto-fillets core corners to `R = 3.0 mm` to prevent internal leather slicing. |
| **`DFM-L03`** | **Core Fold & Hole Clearance** | Rigid core enters buckle/lug fold zone (`< F + 25 mm`) or cuts un-enlarged holes (`< +0.5 mm` radial) | **HARD ERROR** | Truncates core cleanly or auto-enlarges concentric core hole cutouts. |
| **`DFM-L04`** | **CO₂ Laser Toxic-Fume Interlock** | Any ply with `laserCutSafe === false` (`Kydex`, `PVC`, `Neoprene`, `FKM`, `G10`) routed to Laser SVG | **HARD BLOCK** | Refuses Laser SVG output for banned ply; redirects to Clicker Die DXF / Knife / CNC. |
| **`DFM-L05`** | **Edge-Finish vs. Tannage Validator** | `edgeStrategy === 'raw-burnish'` when ANY ply is `chrome-tan`, `nubuck`, or `synthetic` | **WARNING** | Recommends `edge-paint-multi-coat`, `remborde-turned`, or `recessed-step-liner`. |
| **`DFM-L06`** | **Curved-Lamination Buckle Risk** | Flat-glued inner compressive strain $\|\varepsilon_{\text{comp}}\| > 1.8\%$ using exact $k_{\text{eff}}$ | **WARNING** | Auto-computes $\Delta L$, mandrel radius $R_{\text{form}}$, or `dry-hinge` mask zone! |
| **`DFM-L07`** | **Top-Grain Minimum Skive Floor** | `targetEdgeThicknessMm < minSafeSkiveThicknessMm` (`0.45–0.55 mm` on coated/embossed TG) | **WARNING** | Clamps skive depth or warns of pigment crack / stitch tear-out risk. |
| **`DFM-L08`** | **Metal Corrosion / Galvanic Guard** | `chrome-tan` liner on `holster`, `sheath`, or `watch-roll` touching carbon/blued steel or watch case | **HARD WARNING** | Flags rust/pitting hazard; recommends pure veg-tan, Alcantara, or Pacific Silvercloth. |
| **`DFM-L09`** | **RFID Faraday Shadow & Overlap Check** | `rfidShielded === true` pocket extends `< 8 mm` past ISO ID-1 card (`85.6 × 53.98 mm`) or splits across spine | **WARNING** | Expands Cryptalloy contour to continuous full-shadow envelope. |
| **`DFM-L10`** | **Adhesive Bleed & Wax-Migration Guard** | Woven textile without dry-film/backing OR hot-stuffed waxy FG (`CXL`/`Bridle`) against light thin liner | **WARNING** | Injects dry-film / Velodon barrier / acetone-deglaze step into Shop Traveller. |
| **`DFM-L11`** | **Total Stack vs. Machine & Hardware Fit** | `T_WC_max > 22.2 mm` (Cobra Class 4 ceiling), OR folded chape `> buckleSlotMm`, OR watch lug `> caseLugClearanceMm` | **HARD ERROR** | Computes required chape/lug skive depth to guarantee 1:1 physical hardware fit! |
| **`DFM-L12`** | **Clicker Press 20T / 40T Tonnage Gate** | Sum of cutting rule length $\times F_{\text{shear}} \times K_{\text{rubber}} / 2000 > \text{Press Capacity}$ (`OR-11`) | **WARNING** | Flags 20-ton overload and assigns strike to the **40-ton Herman Schwabe** or two-hit sequence! |

### 12.2 Standardized Multi-Ply Production Export Layers (`@sjcad/interchange`)

Extending `DEFAULT_LEATHER_LAYER_MAPPING` (`pattern-schema.ts`) to support full multi-layer production without losing backward compatibility:

| Export Layer Name | Visual Color Code (LightBurn / DXF) | Purpose on the Bench / Machine |
| :--- | :---: | :--- |
| `cut` | Black / Red | Final net perimeter & through-holes (0-kerf for Clicker Dies; kerf-compensated for Laser). |
| `overcut` | Magenta (dashed) | Rough-cut trim-after-glue perimeter (`+2.5–4.0 mm` + $\Delta W_{\text{crown}}$) for curved & *bombé* lamination! |
| `stitch` | Blue | Hand pricking-iron marks or Cobra Class 4 SPI stitch line (`OR-01`). |
| `skive` (`score`/`pen`) | Green | Inward skiving ramp boundaries annotated with `[start mm -> target mm]` taper profile. |
| `crease` | Orange | Fold lines (`rembordé`, buckle fold `F`, lug fold, accordion gusset pleats). |
| `core-placement` (`engrave`) | Cyan | Light surface-etched alignment outline on liner flesh side for instant steel / *âme* core registration. |
| `dry-hinge` (`construction`) | Yellow (hatched) | Masking zone showing exact `6–10 mm` unglued fold hinge or rough-sanded pigment strip. |
| `hardware-backer` (`cut` sub-pack) | Purple | Nested beveled `Salpa`/`Bontex` reinforcement discs for every snap, turn-lock, and stud. |

---

*Previous Volume:* [Volume 7 — 3-Layer Construction, Cores, Stiffeners & Padding](./07-three-layer-construction-and-cores.md) · [Back to Master Index](./README.md)
