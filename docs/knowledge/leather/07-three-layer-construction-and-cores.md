# Volume 7 — 3-Layer Construction: Engineered Cores, Stiffeners, Raised *Bombé* Padding & Bag Liners

> **Part of:** [SJ Cad Leather Knowledge Base](./README.md)
> **Scope:** Complete engineering of 3-layer (and 4-layer composite) leather constructions (`Face + Engineered Middle Core + Liner`): rigid anti-sag steel/polymer belt & briefcase cores, sculpted raised *bombé* / *mori-age* dress belts & watch straps (exact transverse crown drape-expansion equations $\Delta W_{\text{crown}}$ & longitudinal ramps), zero-stretch anti-elongation interlinings (`Velodon`, `Talyn`, `Salpa`, `Bontex`), floating (drop-in) vs. fully glued (*doublé-collé*) bag liners with exact negative-ease formulas, hardware backer patches, CO₂ laser toxic-fume bans, and SJ Cad parametric 3D/2D CAD/CAM specifications.
> **SJ Cad Integration:** Feeds `@sjcad/leather` (`laminated-layers.ts`, `belt-template.ts`, `watch-strap-template.ts`, `gusset-builder.ts`, `skiving-and-hardware.ts`, `hide-library.ts`), `@sjcad/interchange` (`OR-02`, `OR-06`, `OR-07`), and `OWNER-INPUTS.md` §2–§3.

---

## Table of Contents

1. [The 4 Canonical 3-Layer Leather Architectures](#1-the-4-canonical-3-layer-leather-architectures)
2. [Master Engineering Encyclopedia of Core, Stiffener & Padding Materials](#2-master-engineering-encyclopedia-of-core-stiffener--padding-materials)
3. [Rigid Anti-Sag Cores: Spring Steel, Kydex & Webbing (Gun Belts, Holsters & Briefcases)](#3-rigid-anti-sag-cores-spring-steel-kydex--webbing-gun-belts-holsters--briefcases)
4. [Sculpted Raised (*Bombé* / *Mori-Age*) Padding & Crown Drape-Expansion Math](#4-sculpted-raised-bombé--mori-age-padding--crown-drape-expansion-math)
5. [Zero-Stretch & Multi-Zone Composite Interlinings (*Haute Maroquinerie* 3–4 Ply)](#5-zero-stretch--multi-zone-composite-interlinings-haute-maroquinerie-34-ply)
6. [3-Layer Bag Lining Architecture: Full-Glued (*Doublé-Collé*) vs. Floating Drop-In Liners](#6-3-layer-bag-lining-architecture-full-glued-doublé-collé-vs-floating-drop-in-liners)
7. [Hardware Backer Patches & Anti-Telegraphing Reinforcement](#7-hardware-backer-patches--anti-telegraphing-reinforcement)
8. [3-Layer Assembly Sequencing, Pressure Consolidation & Stitch-Line Locking](#8-3-layer-assembly-sequencing-pressure-consolidation--stitch-line-locking)
9. [Failure-Mode Diagnostics & Laser Safety Bans](#9-failure-mode-diagnostics--laser-safety-bans)
10. [SJ Cad Parametric 3-Layer CAD/CAM Architecture Blueprint](#10-sj-cad-parametric-3-layer-cadcam-architecture-blueprint)

---

## 1. The 4 Canonical 3-Layer Leather Architectures

Adding a dedicated **middle layer** between the exterior **Face** and interior **Liner** decouples **surface aesthetics**, **internal mechanics**, and **ergonomic skin/cargo contact** into three independently engineered strata:

```mermaid
flowchart TD
    THREE["3-Layer Leather Construction (Face + Core/Interlining + Liner)"]
    THREE --> A["1. Rigid Anti-Sag Core<br/>301 Stainless / 1095 Steel / Kydex / Bontex<br/>(Needle-Clear Inset Pocket; Gun Belts, Briefcases)"]
    THREE --> B["2. Sculpted Raised / Bombé Core (Âme)<br/>Skived Veg-Tan / Salpa / Cork / Poron / Foam<br/>(Domed 3D Crown; Dress Belts, Watch Straps, Handles)"]
    THREE --> C["3. Zero-Stretch Interlining<br/>Velodon (0.2 mm) / Talyn (0.3-0.5 mm) / Kevlar Tape<br/>(Sew-Through Barrier; Watch Straps, Wallet Slots, Straps)"]
    THREE --> D["4. Structural Bag Wall + Floating/Glued Liner<br/>Outer Leather + Salpa/Bontex/Foam Core + Drop-In/Glued Liner<br/>(Negative-Ease Interior; Structured Totes, Satchels, Cases)"]
```

### Key Geometric Distinction: **Sew-Through** vs. **Needle-Clear Inset** Cores

Every middle layer falls into one of two strict manufacturing classes that govern 2D pattern offsets and stitch-line generation:
- **Class I — Sew-Through Interlinings (`edgeOffsetMm` from `-1.0 mm` to `0.0 mm`):** Soft/fibrous sheets that sewing needles and pricking irons pierce effortlessly (`Velodon`, `Talyn`, thin `Salpa <= 0.8 mm`, thin veg-tan filler, `Poron`, felt, cotton webbing). Usually inset **`0.5–1.5 mm`** inside raw burnished edges (so synthetic fiber never peeks out of a burnished seam!) OR cut flush when edge-painted / *rembordé*.
- **Class II — Needle-Clear Non-Stitchable Cores (`edgeOffsetMm <= -(stitchMargin + 1.5 mm)`):** Metal, thermoset, or hard structural sheets that **break Cobra Class 4 needles, shatter pricking irons, or ruin edge bevelers** (`301` stainless spring steel, `1095` steel, `Kydex`/`Boltaron`, `G10`/carbon fiber, thick `> 1.5 mm` `Bontex`/HDPE, sculpted *bombé* domes). MUST sit strictly inside an inset safety pocket!

---

## 2. Master Engineering Encyclopedia of Core, Stiffener & Padding Materials

| Core / Interlining Material | Composition | Standard Thickness (`mm`) | Stitch Class | Skivable? | Laser-Safe (`CO₂`)? | Primary Mechanical Role & Best Applications |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **301 Stainless Spring Steel** *(Full-Hard / Half-Hard)* | Austenitic Cr-Ni cold-rolled stainless strip | `0.38–0.81 mm` (`0.015"–0.032"`) | **Needle-Clear Inset** | No | No (Fiber laser / shear / waterjet) | **Gold standard CCW gun-belt core (`OR-06`):** zero vertical holster sag, spring-back memory, sweat/corrosion resistant. |
| **1095 Blue-Tempered Spring Steel** | High-carbon tempered spring steel | `0.51–0.81 mm` (`0.020"–0.032"`) | **Needle-Clear Inset** | No | No (Shear / waterjet) | High spring stiffness; **requires anti-corrosion primer/barrier** (rusts under sweat + veg-tan acids!). |
| **Kydex / Boltaron** *(Acrylic-PVC Alloy)* | Thermoplastic rigid sheet | `1.52 mm` (`0.060"`) / `2.03 mm` (`0.080"`) | **Needle-Clear Inset** | No (Bevel grind) | **STRICTLY BANNED! (Releases toxic HCl + dioxins!)** | Non-metallic TSA-friendly gun-belt stiffener, holster mouth reinforcement, rigid bag inserts. |
| **HDPE / ABS / Polypropylene Sheet** | Thermoplastic polymer sheet | `0.8–2.0 mm` | **Needle-Clear** (`<= 1.0 mm` drill/stitch) | No | Caution (melts/flares; mechanical die/CNC preferred) | Waterproof bag bottoms, saddle-bag stiffeners, lightweight gun-belt polymer cores. |
| **Scuba Nylon Webbing / Biothane** | Resin-stiffened high-tenacity nylon or TPU-coated webbing | `1.5–2.5 mm` | **Sew-Through** (Heavy `#277`+ / `#25`+ needle) | No (Heat-seal ends) | Nylon: Yes (fumes); **PVC-Biothane: BANNED** | Heavy-duty work belts, non-metallic tactical belts, horse tack — zero stretch, high flexibility. |
| **Velodon** *(Freudenberg / Vildona)* | High-density micro-filament non-woven polyester | **`0.15–0.20 mm`** | **Sew-Through** | No (Too thin) | Yes (low power) | **Luxury gold standard anti-stretch:** watch strap lug folds & bodies (`LG-5`), wallet card slots (`LG-2`), bag straps, oil-migration barrier! |
| **Talyn** *(Soft / Medium Interfacing)* | Resilient non-woven thermoplastic fiber composite | `0.30, 0.50, 0.80 mm` | **Sew-Through** | Partial | Verify halogen-free SDS | Springy bounce-back memory for wallet shells, flexible luxury bag panels, crease recovery. |
| **Salpa (Salamander / Leatherboard)** | Milled veg-tan leather fibers + natural latex binder | `0.3, 0.4, 0.6, 0.8, 1.0, 1.4 mm` | **Sew-Through** (`<= 1.0 mm`) | **YES (Excellent!)** | Yes (mild organic char) | **Most versatile maroquinerie stiffener:** skivable leather-like feel for bag walls, gussets, wallet shells, and *bombé* cores (`âme`). |
| **Bontex / Texon** *(Cellulose Board)* | Latex/resin-impregnated cellulose fiberboard | `0.4, 0.6, 0.8, 1.0, 1.5, 2.0 mm` | `<= 0.8 mm` Sew-Through; `>= 1.0 mm` Inset | Partial (Bevel) | Yes (paper char) | Architectural dead-flat rigidity: structured briefcases, briefcase bases, rigid watch-box lids, snap backers. |
| **Skived Veg-Tan Leather Core (*Âme*)** | Solid full-grain or belly veg-tan strip | `1.0–3.5 mm` sculpted | **Inset** (Stitch hugs toe) | **YES (Best!)** | Yes | **Heirloom Hermès-grade raised *bombé*** dress belts & watch straps; molds cleanly, ages identically to outer leather. |
| **Natural Agglomerated Cork** | Fine-grain rubberized or pure bark cork sheet | `1.0–3.0 mm` | **Inset** | Sand / bevel | Yes | Lightweight, breathable, water-resistant *bombé* watch-strap & footbed padding; zero compression set. |
| **Poron XRD / Microcellular Urethane** | Open-cell strain-rate-sensitive PU foam | `1.5–4.0 mm` | **Inset** (or light stitch) | Bevel-cut | Caution (isocyanate fumes -> die/knife cut!) | Premium shock-absorbing camera bags, watch travel pods, plush padded straps & ergonomic handles. |
| **Closed-Cell EVA / Neoprene Foam** | Cross-linked foam sheet | `1.5–5.0 mm` | **Inset** | Bevel-cut | EVA: Yes; **Neoprene (Chloroprene): BANNED!** | Cushioned laptop sleeves, soft quilted panels, lightweight bag padding (`Decovil` / fusible foam). |
| **Dense Merino Wool Felt / Cotton Cord** | Pressed natural wool felt or braided filler cord | `1.5–4.0 mm` | **Inset** | Bevel-cut | Yes | Traditional padded watch straps, piped seams (*passepoil* `Ø2.0–3.5 mm` cord), saddle/handle cores. |

---

## 3. Rigid Anti-Sag Cores: Spring Steel, Kydex & Webbing (Gun Belts, Holsters & Briefcases)

### 3.1 Exact Steel-Core Gun Belt Geometry (`OR-06`, `laminated-layers.ts`)

A steel-core gun belt (`LG-1` heavy variant) places a thin **301 Stainless Spring Steel** strip (`0.38–0.81 mm` thick; **`0.50–0.64 mm` / `0.020"–0.025"`** is the sweet spot for `1.5"` belts balancing vertical rigidity with hip comfort) inside a `5–6 oz` face + `5–6 oz` liner full-grain stack (total thickness `~5.0–6.2 mm` / `13–15 oz`):

```mermaid
flowchart TD
    subgraph SECTION["Steel-Core Gun Belt Cross-Section (W = 38.1 mm / 1.50 in)"]
        direction TB
        FACE["Face Full-Grain Leather (5-6 oz / 2.2 mm)"]
        subgraph MID["Core Pocket Plane (Total Width = 38.1 mm)"]
            direction LR
            L_EDGE["Left Margin 4.25 mm | Stitch | 2.0 mm Clearance"]
            STEEL["301 Stainless Core (W_core = 25.4 mm / 1.00 in, t = 0.51 mm, R >= 3 mm ends)"]
            R_EDGE["2.0 mm Clearance | Stitch | Right Margin 4.25 mm"]
        end
        LINER["Liner Full-Grain Leather (5-6 oz / 2.2 mm)"]
    end
    FACE --- MID --- LINER
```

#### Non-Negotiable Geometric Invariants for Steel / Polymer Belt Cores

| Geometric Dimension | Exact Engineering Formula / Standard | Why Violation Causes Catastrophic Failure |
| :--- | :--- | :--- |
| **Core Width ($W_{\text{core}}$)** | $W_{\text{core}} \le W_{\text{belt}} - 2(M_{\text{stitch}} + C_{\text{needle}})$<br/>Example (`38.1 mm` belt, `M = 4.25 mm`, `C >= 2.0 mm`): **$W_{\text{core}} \le 25.4\text{ mm}$ (`1.00"`)** | If $C_{\text{needle}} < 1.5\text{ mm}$, slight Cobra Class 4 needle deflection strikes steel, shattering a `#26` needle at high speed (safety hazard + ruined belt)! |
| **Buckle-End Termination ($X_{\text{start}}$)** | Stop core **`25–40 mm` PAST the buckle fold (`x >= F + 25 mm`)** and cleanly past all Chicago screws / copper rivets (`>= 10 mm` beyond innermost fastener edge) | Steel CANNOT bend `180°` around a buckle bar, and fasteners must never pinch steel edges. |
| **Tip-End & Sizing-Hole Clearance** | **Option A (No-Hole Core — Easiest & Strongest):** Terminate core **`15–20 mm` BEFORE the first sizing hole** (covers `~80%` of waist including full `3`–`9` o'clock holster arc!).<br/>**Option B (Full-Length Pre-Punched Core):** Laser/waterjet-cut sizing holes in the steel **`+1.0 to +1.5 mm` LARGER in diameter** than the leather holes (e.g., `Ø6.5 mm` steel holes aligned concentrically over `Ø4.8 mm` leather holes)! | Prevents hand/die punches from hitting steel and prevents raw steel hole rims from sawing through the brass buckle prong or slicing thread! *(See `laminated-layers.ts:267` core-hole enlargement!)* |
| **Corner Rounding Radius ($R_{\text{corner}}$)** | **Mandatory $R \ge 3.0\text{–}5.0\text{ mm}$** (full rounded ends or large radius fillets on all 4 corners) + deburred chamfered steel edges | Sharp `90°` `0.5 mm` stainless corners act like razor blades under daily hip flexing and slice straight out through the face or liner leather within months! |
| **Recessed Channel ("Nesting Trench") Option** | On thick `7 oz + 7 oz` stacks, skive/channel a `0.4–0.5 mm` shallow flat trough down the flesh center of one ply (`W_core + 1 mm` wide) | Lets the steel sit flush with zero external edge ridge, producing an ultra-sleek uniform cross-section. |

### 3.2 Steel Surface Preparation & Corrosion Isolation
Even `301` stainless can suffer crevice corrosion or adhesive debonding against moist vegetable-tanned leather:
1. Degrease thoroughly with **acetone or isopropyl alcohol** (remove mill rolling oil).
2. Abrade both metal faces with `80–120 grit` aluminum oxide or Scotch-Brite until dull matte.
3. Optional: Wrap the steel core in thin adhesive-backed reinforcement cloth or apply a thin coat of **metal-compatible polychloroprene/PU primer**, cement all three layers, roll tightly, and **lock-stitch strictly outside the clearance channel** so the steel is captive inside a tight leather sleeve even if glue flexes over decades.

---

## 4. Sculpted Raised (*Bombé* / *Mori-Age*) Padding & Crown Drape-Expansion Math

This is the signature sculptural technique of **Hermès, Camille Fournet, Jean Rousseau, Hirsch, and Luca Faloni** — turning a flat strap into a 3D contoured jewel with crisp shadow lines along both stitch rows.

```mermaid
flowchart TD
    subgraph BOMBE["Raised / Bombé 3-Layer Cross-Section (Watch Strap or Luxury Dress Belt)"]
        direction TB
        TOP["Face Leather (0.8-1.4 mm Calf/Alligator — Draped & Boned Tightly Over Core Shoulders)"]
        subgraph CORE_ROW["Core Plane (Width W)"]
            direction LR
            SL["Left Edge Margin + Stitch Row (Hugs Core Toe within 0.5-1.0 mm!)"]
            AME["Sculpted Âme Core (Beveled Veg-Tan / Salpa / Cork / Foam, height h, shoulder run w_s)"]
            SR["Right Edge Margin + Stitch Row"]
        end
        LIN["Liner Leather (0.8-1.2 mm Zermatt / Chèvre — Remains Flat Against Wrist/Waist)"]
    end
    TOP --- CORE_ROW --- LIN
```

### 4.1 Exact Transverse Crown Drape-Expansion Equations (Critical CAD Math!)

When flat face leather drapes up and over a raised central core (*âme*) of height $h$ before dropping back down to bond to the flat liner along the stitch flats, the face leather **travels a longer transverse path than the flat liner**!

#### Case 1 — Trapezoidal / Beveled *Âme* Core (Square-Padded Dress Belt & Watch Strap)
Let the core have crown height $h$ (`mm`), flat top plateau width $w_t$, and symmetrical skived shoulder ramps of horizontal run $w_s$ (bevel angle $\alpha = \arctan(h / w_s)$). The extra face width consumed by climbing both ramps is:

$$\Delta W_{\text{trap}} = 2 \left(\sqrt{w_s^2 + h^2} - w_s\right)$$

#### Case 2 — Smooth Circular-Arc Domed *Bombé* Core (Rounded Dress Belt & Domed Watch Strap)
For a circular-arc dome spanning chord width $c$ (`mm`) with central crown rise $h$ (`mm`, $0 < h \le c/2$), the dome radius is $R_d = \frac{c^2 + 4h^2}{8h}$, and the exact arc-length expansion over the flat chord $c$ is:

$$\Delta W_{\text{dome}} = 2 R_d \arcsin\!\left(\frac{c}{2 R_d}\right) - c = \frac{c^2 + 4h^2}{4h} \arcsin\!\left(\frac{4ch}{c^2 + 4h^2}\right) - c$$

*(Fast second-order Taylor check for CAD preview: $\Delta W_{\text{dome}} \approx \frac{8 h^2}{3 c}$.)*

#### Worked Quantitative Examples (Proving Why Naive Flat CAD Fails!)

| Product Example | Finished Width $W$ | Core Width $c$ | Crown Rise $h$ | Ramp $w_s$ | Exact Face Expansion $\Delta W$ | What Happens If You Ignore $\Delta W$? |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Luxury Dress Belt (Circular Dome)** | `32.0 mm` | `20.0 mm` | `2.0 mm` | — | **`+0.53 mm`** (+ `2.0 mm` glue trim allowance) | Tight fit; minimal pull, but stitch crease drifts `0.3 mm` off-register. |
| **Heavy Padded Watch Strap (`20 mm` Lug, Trapezoid)** | `20.0 mm` | `12.0 mm` | `2.5 mm` | `2.0 mm` | **`+2.40 mm`** (`12%` of total strap width!!) | **DISASTER:** Face edges pull `1.2 mm` inward on each side, exposing bare liner outside the stitch line! |
| **High-Dome Panerai / Pilot Strap (`22 mm` Lug)** | `22.0 mm` | `13.0 mm` | `3.0 mm` | `2.0 mm` | **`+3.21 mm`** (`14.6%` of total strap width!!) | Face cannot even reach the edge without tearing or distorting crocodile scales! |
| **Piped / Corded Round Handle (`Ø8 mm` Cord)** | `26 mm` wrap | `Ø8 mm` | `8.0 mm` | — | **Full circumference $\pi D = 25.13\text{ mm}$** + `2 × seam allowance` | Un-compensated strip fails to close around core! |

### 4.2 Longitudinal Taper & Termination Profile (Watch Straps `LG-5` & Tapered Belts)

A world-class padded watch strap does **NOT** carry full `4.5–5.0 mm` thickness all the way to the buckle tip (otherwise it cannot slide through the keeper or buckle tang!). Instead, the *âme* core follows a sculpted **3-zone longitudinal thickness profile $h(x)$**:
1. **Lug-End Spring-Bar Clearance (`x = 0` to `x = 8–10 mm` from lug fold):** Core starts cleanly **`2–3 mm` behind the spring-bar pocket** (never inside the lug fold!) with a crisp `30°–45°` ramp up to maximum lug thickness (`h_max = 1.5–2.5 mm`, giving total lug thickness `4.0–5.0 mm`).
2. **Main Sculpted Taper Zone (`x = 10 mm` to `x = 55–75 mm`):** Smoothly skived linear or S-curve longitudinal ramp tapering down to `h = 0.0–0.4 mm` right before the first sizing hole!
3. **Sizing-Hole & Tip Zone (`x > 65–75 mm` to tip):** Flat `2.0–2.5 mm` (face + Velodon + liner only, zero bulky core) so every buckle tang hole punches cleanly through solid leather and the strap tail flexes comfortably through the keepers and tang buckle!

### 4.3 The Bone-Folder Molding (*Moulage au Plioir*) Bench Sequence
1. **Pre-Skive Core & Face:** Bevel the *âme* edges cleanly to `0.2–0.3 mm` toes; skive the face leather's perimeter flats (`3–4 mm` wide) if using thick face leather so it hugs the core sharply.
2. **Adhere Core to Liner (or Velodon-Backed Liner):** Center the sculpted *âme* using an alignment jig or laser-etched placement lines on the liner flesh side (`core-placement-engrave` layer!).
3. **Drape Oversized Face (`+ΔW + 3 mm` Overcut):** Lay the cemented face leather onto the top crown centerline first, then **press down and outward firmly along both core shoulders using a polished bone folder or Teflon folder (*plioir*)** to eliminate any air tunnel ("bridge gap") at the core toe!
4. **Curve on Mandrel (Watch Straps):** Perform Step 3 *over a `R = 30–35 mm` curved mandrel* so the padded strap locks permanently into wrist ergonomics with zero liner ripples.
5. **Lock-Stitch Right Against the Core Toe:** Set the stitch line **`0.5–1.0 mm` outside the core toe** (`stitchEdgeMarginMm` matched to core inset) — tensioning the saddle or machine stitch cinches the face tight against the liner and creates the crisp *haute maroquinerie* shadow valley!

---

## 5. Zero-Stretch & Multi-Zone Composite Interlinings (*Haute Maroquinerie* 3–4 Ply)

Luxury leather ateliers routinely build **3-layer and 4-layer hybrid stacks** even on "flat" slim wallets and watch straps by inserting a razor-thin (`0.15–0.50 mm`) technical interlining:

### 5.1 The Hermès / Camille Fournet 4-Ply Watch Strap Stack (`LG-5` Pinnacle)
1. **Layer 1 (Exterior Face):** `0.8–1.0 mm` Alligator, Box Calf, Barénia, or Shell Cordovan (skived to `0.5 mm` at lug/buckle folds).
2. **Layer 2 (Zero-Stretch Barrier):** **`0.20 mm` Velodon** full-length continuous strip (wrapping right *around* the spring-bar lug fold and buckle fold so lug holes NEVER elongate or tear out!).
3. **Layer 3 (Sculpted *Âme* Core):** `0.0 -> 2.0 mm` tapered skived veg-tan or Salpa dome (inset `3.5 mm` from strap edges, terminating before sizing holes).
4. **Layer 4 (Skin-Contact Liner):** `0.8–1.0 mm` **Tanneries Haas Zermatt** sweat-proof hypoallergenic calfskin (glued on a `R = 32 mm` curved mandrel).
- **Result:** Ultra-supple `0.8 mm` luxury skins perform with the tensile longevity of a `4 mm` bridle strap, zero stretch, zero sweat rot, zero wrist wrinkles, and razor-sharp painted edges!

### 5.2 Multi-Zone Reinforced Wallet & Bag Strap Stacks (`LG-2`, `LG-3`)
- **Wallet Outer Shell (`3-Layer`):** `1.0 mm` Fine Exterior Leather + **`0.30–0.40 mm` Salpa or `0.30 mm` Talyn** (inset `1.5 mm` from raw edges OR flush to fold line on *rembordé* turned edges) + `0.6 mm` Chèvre Sully interior lining -> gives a slim `2.0 mm` shell that feels crisp, substantial, and never goes floppy.
- **Anti-Stretch Bag Shoulder Strap (`3-Layer`):** `1.8 mm` Soft Supple Calf Face + **`0.20 mm` Velodon or `0.8 mm` Non-Stretch Woven Cotton/Nylon Tape** (inset `2.0 mm` from edges) + `1.4 mm` Calf Liner -> allows ultra-soft luxury hides to carry `10+ kg` briefcases without elongating `50 mm` over a year!
- **Card-Slot T-Pocket Reinforcement:** Strip of `0.15–0.20 mm` Velodon (`8 mm` tall) bonded strictly along the **top mouth lip** of each wallet card slot stops card insertion from stretching the pocket mouth into a loose wave!

---

## 6. 3-Layer Bag Lining Architecture: Full-Glued (*Doublé-Collé*) vs. Floating Drop-In Liners

In bags, totes, satchels, and dopp kits (`LG-3`), 3-layer construction (`Outer Leather + Structural Stiffener Core + Interior Liner`) splits into **two fundamentally different pattern-engineering philosophies**:

```mermaid
flowchart LR
    subgraph GLUED["Full-Glued (Doublé-Collé) — Structured Architectural Bags"]
        G1["Outer Leather (Net)"] --- G2["Salpa / Bontex Core (Inset 4-6 mm inside Seam Allowance!)"] --- G3["Glued Leather/Microfiber Liner (Overcut -> Trimmed Flush)"]
    end
    subgraph FLOATING["Floating / Drop-In Lining (Doublure Flottante) — Soft & Technical Bags"]
        F1["Outer Shell + Bonded Core (Built Complete)"]
        F2["Independent Inner Liner Bag (Drafted with NEGATIVE EASE, Attached Only at Top Rim / Zipper Facing!)"]
        F1 -. "Air Gap / Free Hang (Zero Full-Wall Glue)" .-> F2
    end
```

### 6.1 Full-Glued (*Doublé-Collé*) Stiffener Inset Rule (Critical!)
When laminating a structural stiffener (`0.8–1.2 mm` Salpa or `0.8–1.5 mm` Bontex) between outer leather and glued lining on a structured bag (`Sellier` or `Piqué Retourné`):
- **NEVER run thick stiffener all the way into the seam allowance!** If `1.2 mm` Bontex extends to the cut edge on a turned bag (*piqué retourné*), turning the bag right-side out crushes/creases the board permanently and creates bulky distorted corners!
- **Standard Maroquinerie Stiffener Inset:** Inset rigid stiffener boards **`1.5–2.0 mm` INSIDE the stitch line** (i.e., `edgeInset = seamAllowance + 1.5 mm`) on turned bags, OR stop flush with the stitch line on raw-edge *Sellier* bags (only skived `Salpa` may run to the edge on raw *Sellier* panels, and only when edge-painted!).

### 6.2 Floating (Drop-In) Liner Negative-Ease Pattern Mathematics

A **floating / drop-in liner** (used in soft slouchy totes, zippered dopp kits, waterproof Gore-Tex lined bags, and fabric-lined satchels) is sewn as a separate inner bag and joined to the outer shell only along the top collar, zipper tape, or leather facing band.

Because the inner liner occupies a strictly smaller 3D cavity bounded by the wall thickness $t_{\text{wall}} = t_{\text{outer}} + t_{\text{core}} + t_{\text{liner}}$ plus turned seam allowances, **cutting the drop-in liner to the exact same 2D pattern as the exterior shell causes severe interior sagging, corner bunching, and "puffy" loose floors!**

#### Exact CAD Negative-Ease Reduction Equations
For an exterior bag shell of interior target width $W_{\text{ext}}$, height $H_{\text{ext}}$, and gusset depth $D_{\text{ext}}$ built from total wall thickness $t_{\text{wall}}$:

1. **Panel Width Reduction (Per Vertical Seam Edge):**
   $$W_{\text{liner}} = W_{\text{ext}} - 2 \cdot t_{\text{wall}} - E_w \qquad (E_w \approx 2.0\text{–}4.0\text{ mm total width ease})$$
2. **Panel Height / Depth Suspension Reduction (Prevents Floor Sag):**
   $$H_{\text{liner}} = H_{\text{ext}} - t_{\text{wall}} - E_h \qquad (E_h \approx 2.5\text{–}5.0\text{ mm vertical suspension ease})$$
   *(Suspending the lining floor `3–5 mm` slightly taut keeps it hovering crisply against the outer base instead of pooling in wrinkles!)*
3. **Continuous Gusset Perimeter Reduction (Curved Bottom Corners):**
   Around a U-shaped gusset turning two `90°` bottom corners (total bend $\pi$ rad) or a full `360°` cylinder/oval base ($2\pi$ rad), the inner cavity perimeter shrinks strictly by:
   $$\Delta P_{\text{liner}} = \theta_{\text{total}} \cdot t_{\text{wall}} \qquad (\text{e.g., } \pi \cdot t_{\text{wall}} \text{ for U-gusset; } 2\pi \cdot t_{\text{wall}} \text{ for closed oval})$$
   **Example:** On a `3.2 mm` wall dopp kit (`LG-3`) with a `180°` U-shaped bottom gusset, $\Delta P = \pi \times 3.2 = 10.05\text{ mm}$ -> shorten the drop-in liner gusset length by **`~8–10 mm`** (`4–5 mm` per side) and narrow the liner gusset width by **`3–4 mm`**!
4. **Top Collar Blending:** Because the liner MUST mate 1:1 to the outer shell at the top rim/zipper opening, taper the side seams of the drop-in liner smoothly from **`0 mm` reduction at the top rim** down to full negative ease at the lower body/base (or match top circumference via a dedicated leather top-facing collar strip!).

---

## 7. Hardware Backer Patches & Anti-Telegraphing Reinforcement

Whenever metallic hardware with rear prongs, washers, or screws (**magnetic snaps**, **turn-locks**, **bag feet/studs**, **D-ring anchor tabs**, **Sam Browne studs**) passes through a 3-layer wall:
1. **Prong Telegraphing Hazard:** Tightly bent rear metal prongs press directly into soft interior lining leather and eventually punch right through or create sharp bumps visible from the outside!
2. **Mandatory Sandwich Placement:** Always mount the hardware prongs through `[Outer Face + Core Stiffener + Dedicated Hardware Backer Patch]` **BEFORE** attaching the interior lining!
3. **Standard Backer Patch Geometry:**
   - Material: `0.8–1.2 mm` **Bontex**, `1.0 mm` **Salpa**, or `1.2–1.6 mm` firm **Veg-Tan Leather** (never soft foam!).
   - Shape & Size: Circular or rounded-rectangle disc extending **`>= 6–8 mm` radially beyond the metal washer perimeter** (e.g., `Ø28–32 mm` backer for an `Ø18 mm` magnetic snap) with **feathered/beveled outer edges (`0.3 mm`)** so the disc edge itself never telegraphs through the outer face!
   - Optional Cushion Cap: Add a `0.4 mm` thin `Salpa` or `Velodon` cover patch *over* the bent metal prongs before cementing the final interior lining so the lining glides over a completely smooth contour.

---

## 8. 3-Layer Assembly Sequencing, Pressure Consolidation & Stitch-Line Locking

| Stage | Rigid Steel/Polymer Core Belt | Raised *Bombé* Strap / Dress Belt | 3-Layer Structured Bag (`Doublé-Collé`) |
| :---: | :--- | :--- | :--- |
| **1. Prep & Skive** | Degrease/scuff steel; round corners `R >= 3 mm`; skive leather chape fold (`F`). | Skive face perimeter & folds; sculpt & bevel *âme* core ramps (`h(x)`). | Skive outer seam allowances; cut `Salpa`/`Bontex` inset `1.5–2 mm` inside stitch line. |
| **2. Core Placement** | Center steel strictly inside `core-placement` guide marks; verify `>= 1.5–2.0 mm` needle clearance. | Bond *Velodon* (if 4-ply) + *âme* core onto liner/face using alignment pins or laser-etched outline. | Bond stiffener to outer leather flesh side; mount all hardware + beveled backer patches! |
| **3. Lamination & Molding** | Bond face + liner over steel (pre-curved on `R ≈ 200 mm` form); heavy roller press around steel flanks. | Drape overcut face over *âme* on curved mandrel (`R = 30–35 mm`); bone-folder mold shoulders tightly! | Glue overcut lining completely flat (or curve over flap mandrel); roll center-out to expel air pockets. |
| **4. Flush Trim & Groove** | Trim overcut flush; groove stitch channels `4.25 mm` from edges (verify ZERO overlap with steel!). | Trim overcut flush; hot-crease edges; prick/scribe stitch line `0.5–1.0 mm` outside core toe. | Trim lining flush to outer net contour; apply alignment notches (`AlignmentNotch`). |
| **5. Stitch & Finish** | Cobra Class 4 `#277/#346` (`4–5 SPI`, `#26` needle) outside steel pocket; burnish/paint; punch holes! | Hand *point sellier* (`2.7–3.85 mm`) or `#69–#138` machine stitch; multi-coat edge paint or burnish. | Assemble gussets/panels; turn (*retourné*) or paint/burnish (*sellier*); attach top collar/zipper. |

---

## 9. Failure-Mode Diagnostics & Laser Safety Bans

### 9.1 Critical CO₂ Laser Material Safety Interlocks (Hard Shop Bans!)

> [!CAUTION]
> **LETHAL / MACHINE-DESTROYING LASER BANS (`OR-07`):** NEVER cut any chlorine-containing core or liner material on a CO₂ laser cutter! Thermal pyrolysis releases **hydrogen chloride ($\text{HCl}$) gas** (which destroys lung tissue AND immediately forms hydrochloric acid that corrodes linear rails, optics, and electronics inside your laser) plus toxic dioxins!
> - **STRICTLY BANNED ON CO₂ LASER:** **Kydex**, **Boltaron**, **PVC / Vinyl / Artificial Leather**, **PVC-coated Biothane**, **Neoprene (Polychloroprene foam)**, **Fiberglass / G10 (epoxy resin)**, **Carbon Fiber (epoxy + conductive dust shorts electronics)**.
> - **APPROVED CUTTING METHOD FOR BANNED MATERIALS:** **20T / 40T Clicker Press die**, **CNC router / waterjet**, or **hand knife / shear**.

### 9.2 3-Layer Structural Failure Diagnostics

| Failure Symptom | Root Physical Cause | Engineering Fix |
| :--- | :--- | :--- |
| **Broken sewing needle / metallic crunch on gun belt** | Steel core drifted laterally or $C_{\text{needle}} < 1.5\text{ mm}$. | Enforce `coreStitchClearanceMm >= 2.0 mm` in CAD + adhesive-tack steel inside laser-etched guide box! |
| **Steel core pokes out through belt leather after 6 months** | Un-rounded `90°` sheared steel corners or core ran too close to buckle fold/holes. | Mandatory `R >= 3.0–5.0 mm` corner radii + `>= 25 mm` fold clearance + deburred edges. |
| **Air bubble / hollow tunnel along raised *bombé* shoulder** | Face leather bridged straight from core top to outer edge instead of draping down the bevel. | Add $\Delta W_{\text{crown}}$ face overcut, mold firmly along core toe with bone folder, and stitch `0.5–1.0 mm` outside toe! |
| **Watch strap too thick to pass between watch case & spring bar** | *Âme* core ran too close to lug fold or unskived lug wrap exceeded `2.6 mm`. | Terminate *âme* `2–3 mm` behind spring bar; skive lug turn-tab to `0.6–0.8 mm` + `0.2 mm` Velodon only. |
| **Drop-in bag lining puddles loosely at bottom of tote** | Liner cut to identical dimensions as outer shell (zero negative ease). | Apply exact negative ease (`-2t - 3 mm` width, `-t - 4 mm` height, `-θ·t` gusset perimeter). |
| **Magnetic snap prongs visibly dent exterior bag wall** | Hardware mounted through thin leather without rigid beveled backer patch. | Sandwich `1.0 mm` beveled `Bontex`/`Salpa` backer (`+7 mm` radial margin) between core and liner. |

---

## 10. SJ Cad Parametric 3-Layer CAD/CAM Architecture Blueprint

### 10.1 Current `@sjcad/leather` Baseline & Immediate Gaps

`packages/leather/src/patterns/laminated-layers.ts::buildLaminatedPatternStack` already implements the **foundational core-inset engine (`OR-06`)**:
- Accepts `face`, `core` (`'spring-steel' | 'stainless-steel' | 'reinforcement-tape' | 'salpa-bontex'`), and `liner`.
- Enforces `minCoreStitchClearanceMm` (default `1.5 mm`), throwing `CORE_STITCH_CLEARANCE_VIOLATION` if `coreInsetMm - stitchMargin < minClearance` or if the inset polygon collapses.
- Automatically enlarges interior `cutHoles` by `+0.5 mm` radially inside the core polygon so punches clear metal!

### 10.2 Next-Generation 3-Layer CAD Primitives to Elevate SJ Cad to World-Class

```typescript
/** Extended 3-layer core specification supporting rigid steel, sculpted bombé, and multi-zone tapers. */
export type CoreGeometryMode =
  | 'flat-sew-through'      // Velodon, Talyn, thin Salpa (inset 0-1.5 mm)
  | 'rigid-needle-clear'    // 301 Stainless, Kydex, Bontex >= 1mm (strict needle clearance + R >= 3 mm corners)
  | 'sculpted-bombe-dome'   // Circular-arc dome (exact ΔW_dome face drape expansion + 3D lofted B-Rep!)
  | 'sculpted-bombe-trap';  // Trapezoidal raised core (exact ΔW_trap face drape expansion + 3D lofted B-Rep!)

export interface BombeCrossSectionSpec {
  readonly mode: 'sculpted-bombe-dome' | 'sculpted-bombe-trap';
  readonly coreWidthMm: number;
  readonly maxCrownHeightMm: number;
  /** Bevel shoulder horizontal run w_s in mm (for trapezoidal profile). */
  readonly shoulderRunMm?: number;
  /** Longitudinal station profile [stationXMm, heightMm] driving lug-to-tip ramps (e.g., watch straps). */
  readonly longitudinalTaperProfile: readonly (readonly [xMm: number, heightMm: number])[];
}

export interface DropInLinerEaseSpec {
  readonly outerWallThicknessMm: number;
  readonly widthEaseMm: number;      // default 3.0 mm
  readonly heightEaseMm: number;     // default 4.0 mm
  readonly bendTotalAngleRad: number; // e.g., Math.PI for U-gusset
  readonly topCollarBlendMm: number; // smoothly tapers ease to 0 at top rim
}
```

#### World-Class Automated Capabilities Unlocked in SJ Cad
1. **True 3D *Bombé* B-Rep Lofting + Analytical 2D Face Drape Expansion:** Given `BombeCrossSectionSpec`, SJ Cad simultaneously builds the **true 3D domed belt or watch strap** in `@sjcad/leather` (`belt-3d-builder.ts` / watch-strap 3D builder) AND automatically widens the exported 2D face cutting pattern by $\Delta W(x)$ at every longitudinal station $x$!
2. **Core Corner-Radius Enforcement & Placement Etch Layer:** Automatically fillets all `rigid-needle-clear` core corners to `R >= 3.0 mm` AND emits a dashed core placement outline on the liner's `engrave`/`pen` layer (`core-placement-engrave`) for instant foolproof bench registration!
3. **Hard CO₂ Laser Safety Gate:** Every core/interlining material carries `laserCutSafe: boolean`; exporting a `Kydex`, `Neoprene`, or `PVC-Biothane` layer to a Laser SVG profile triggers a **hard safety block** and automatically routes that ply exclusively to `Clicker Die DXF` or `CNC / Knife Plotter`!
4. **One-Click Drop-In Bag Liner Generator:** Given any `GussetBuildSpec` (`gusset-builder.ts`) and parent bag panel, SJ Cad computes the exact negative-ease floating lining panels + top-collar blend automatically!

---

*Previous Volume:* [Volume 6 — 2-Layer Hybrid Construction (Full-Grain + Top-Grain)](./06-two-layer-top-and-full-grain-construction.md) · *Next Volume:* [Volume 8 — Special-Purpose Liners & World-Class Leather CAD Architecture](./08-special-purpose-liners-and-cad-architecture.md) · [Back to Master Index](./README.md)
