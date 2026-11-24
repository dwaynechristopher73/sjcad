# SJ Cad — Reference Specifications from Leading Manufacturers

> Companion to `OWNER-INPUTS.md`. It fills the owner's blanks with **published** figures from respected makers so the build has concrete numbers to design against now. Every value here is a default: an `OWNER` value in `OWNER-INPUTS.md` always wins.

- **Prepared:** 2026-11-23 by Claude (Anthropic) as an outside reviewer, from public sources (§9).
- **Design-envelope rule:** SJ Cad must be able to model the hardest published product in each class below, in every listed size, from one parametric document.

| Tag | Meaning |
| :--- | :--- |
| `REFERENCE` | Published by the named maker or source (§9). Default until the owner overrides it. |
| `STANDARD` | From a formal standard, quoted from general knowledge and not re-checked today. Confirm before freezing. |
| `DERIVED` | Calculated here from `REFERENCE` values. The formula is shown. |
| `PROPOSED` | Reviewer's assumption where no published figure was found. Owner confirms. |
| `TODO-OWNER` | No public source can answer this. |

---

## 1. Belts

### 1.1 Published specifications (`REFERENCE`)

| Maker and product | Class | Width | Construction | Thickness | Holes | Other published detail |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Hanks "The Gunner" | Gun / work, single ply | — | One piece full-grain steer hide, about 14 oz | 0.21–0.23 in (5.3–5.8 mm) | 8 at 1 in | Interchangeable buckle on 3/8 in Chicago screws |
| Hanks "Steel Core" | Gun, tri-layer | 1.25 in and 1.5 in | Two 10 oz harness-leather layers with a spring-steel core | about 0.37 in (9.4 mm), about 20 oz | 6 at 1 in (1.25 in model) | Sizes 32–60 |
| Alien Gear steel-core gun belt | Gun, tri-layer | — | Two 7 oz English bridle layers with a spring-steel core | about 1/4 in (6.4 mm) | — | Tex 270 thread |
| CrossBreed Executive | Dress / carry, two-ply | 1.25 in and 1.5 in | 7 oz face glued cross-grain to a 7 oz liner; bevelled, burnished, recessed stitch | about 1/4 in (6.4 mm) | — | Size 277 thread |
| Hidden Hybrid heavy-duty | Gun / work, single ply | 1.5 in | 12/13 oz full grain | 1/4 in (6.4 mm) | 7 at 3/4 in | — |
| Bullhide bison "max thickness" | Gun, dual layer | — | Bison face on leather backing, steel-core option | — | 9 at 3/4 in | Heavy nylon thread, stainless roller buckle |
| Loewe | Luxury dress | — | — | — | Holes at 2.5 cm intervals | Size in cm, buckle to middle hole |
| Louis Vuitton 35 mm lines | Luxury dress | 35 mm | Leather strap | — | — | Sizes 85, 90, 95, 100, 110 cm |
| Meermin | Dress | 35 mm | Vegetable-tanned calf, solid brass buckle | — | — | Sizes 70–130 cm in 5 cm steps; measured middle hole to end of buckle |
| Berluti | Luxury dress | — | — | — | — | Sizes 80–120 cm in 5 cm steps (32–48 in); measured end of buckle to central notch |
| Dalgado | Dress | — | — | — | Pin sits in the middle hole | Middle hole to tip is 15 cm, so total length = size + 15 cm |
| US retail convention | General | — | — | — | 5 holes, fit at the middle hole | Size = buckle heel to middle hole; middle hole to tip 5 1/2 in |

Width classes seen across these makers: 1.25 in and 1.5 in for carry and work belts, 35 mm for European dress belts. The owner's own range (30, 35, 40 mm; 1, 1.25, 1.5 in) covers all of them.

### 1.2 Parametric rules for the belt family (`DERIVED`)

| Symbol | Meaning | Default | Tag |
| :---: | :--- | :--- | :--- |
| `S` | Size: buckle fold to centre hole | by size table | `REFERENCE` (shared by every maker above) |
| `n`, `p` | Hole count and pitch | 5 at 1 in (US); 5 at 2.5 cm (EU) | `REFERENCE` |
| `T` | Centre hole to tip | 5.5 in = 139.7 mm (US); 150 mm (EU) | `REFERENCE` |
| `F` | Buckle fold allowance | 2 in = 50.8 mm (US); 50 mm (EU) | `PROPOSED` (one US how-to source uses 2 in; depends on the buckle) |
| `L` | Cut length | `L = F + S + T` | `DERIVED` |
| `A` | Adjustment span | `A = (n − 1) × p` | `DERIVED` |

Hole options published by the makers above:

| Option | Pitch (mm) | Adjustment span `A` (mm) |
| :--- | :---: | :---: |
| 5 at 1 in | 25.40 | 101.6 |
| 5 at 3/4 in | 19.05 | 76.2 |
| 5 at 2.5 cm | 25.00 | 100.0 |
| 6 at 1 in | 25.40 | 127.0 |
| 7 at 3/4 in | 19.05 | 114.3 |
| 8 at 1 in | 25.40 | 177.8 |
| 9 at 3/4 in | 19.05 | 152.4 |

US sizes (5 holes at 1 in, `T` = 139.7 mm, `F` = 50.8 mm):

| Size (in) | `S` (mm) | Hole range from fold (mm) | Cut length `L` (mm) | `L` (in) |
| :---: | :---: | :---: | :---: | :---: |
| 26 | 660.4 | 609.6 – 711.2 | 850.9 | 33.5 |
| 28 | 711.2 | 660.4 – 762.0 | 901.7 | 35.5 |
| 30 | 762.0 | 711.2 – 812.8 | 952.5 | 37.5 |
| 32 | 812.8 | 762.0 – 863.6 | 1003.3 | 39.5 |
| 34 | 863.6 | 812.8 – 914.4 | 1054.1 | 41.5 |
| 36 | 914.4 | 863.6 – 965.2 | 1104.9 | 43.5 |
| 38 | 965.2 | 914.4 – 1016.0 | 1155.7 | 45.5 |
| 40 | 1016.0 | 965.2 – 1066.8 | 1206.5 | 47.5 |
| 42 | 1066.8 | 1016.0 – 1117.6 | 1257.3 | 49.5 |
| 44 | 1117.6 | 1066.8 – 1168.4 | 1308.1 | 51.5 |
| 46 | 1168.4 | 1117.6 – 1219.2 | 1358.9 | 53.5 |
| 48 | 1219.2 | 1168.4 – 1270.0 | 1409.7 | 55.5 |
| 50 | 1270.0 | 1219.2 – 1320.8 | 1460.5 | 57.5 |
| 52 | 1320.8 | 1270.0 – 1371.6 | 1511.3 | 59.5 |
| 54 | 1371.6 | 1320.8 – 1422.4 | 1562.1 | 61.5 |
| 56 | 1422.4 | 1371.6 – 1473.2 | 1612.9 | 63.5 |
| 58 | 1473.2 | 1422.4 – 1524.0 | 1663.7 | 65.5 |
| 60 | 1524.0 | 1473.2 – 1574.8 | 1714.5 | 67.5 |

European sizes (5 holes at 2.5 cm, `T` = 150 mm, `F` = 50 mm):

| Size (cm) | Inch label | `S` (mm) | Hole range from fold (mm) | Cut length `L` (mm) |
| :---: | :---: | :---: | :---: | :---: |
| 70 | 28 | 700 | 650 – 750 | 900 |
| 75 | 30 | 750 | 700 – 800 | 950 |
| 80 | 32 | 800 | 750 – 850 | 1000 |
| 85 | 34 | 850 | 800 – 900 | 1050 |
| 90 | 36 | 900 | 850 – 950 | 1100 |
| 95 | 38 | 950 | 900 – 1000 | 1150 |
| 100 | 40 | 1000 | 950 – 1050 | 1200 |
| 105 | 42 | 1050 | 1000 – 1100 | 1250 |
| 110 | 44 | 1100 | 1050 – 1150 | 1300 |
| 115 | 46 | 1150 | 1100 – 1200 | 1350 |
| 120 | 48 | 1200 | 1150 – 1250 | 1400 |
| 125 | 50 | 1250 | 1200 – 1300 | 1450 |
| 130 | 52 | 1300 | 1250 – 1350 | 1500 |

Still `TODO-OWNER` for belts: hole diameter and shape, keeper positions, edge margin of the stitch line, tip shape, and `F` for each buckle the owner stocks.

### 1.3 Leather weight to thickness (`DERIVED` from 1 oz = 1/64 in)

| Weight (oz) | Thickness (in) | Thickness (mm) |
| :---: | :---: | :---: |
| 2 | 0.031 | 0.79 |
| 3 | 0.047 | 1.19 |
| 4 | 0.062 | 1.59 |
| 5 | 0.078 | 1.98 |
| 6 | 0.094 | 2.38 |
| 7 | 0.109 | 2.78 |
| 8 | 0.125 | 3.17 |
| 9 | 0.141 | 3.57 |
| 10 | 0.156 | 3.97 |
| 12 | 0.188 | 4.76 |
| 14 | 0.219 | 5.56 |
| 20 | 0.312 | 7.94 |

---

## 2. Stitching and thread

### 2.1 Machine stitch density by product (`REFERENCE`: experienced machine-sewing practitioners)

| Product | Stitches per inch | Thread size |
| :--- | :---: | :--- |
| Thick belts | 4 | #346 |
| Belts, straps, holsters | 5–6 | #207 or #277 |
| Thin wallets | 6–7 | — |
| Shoes, watch bands | 8–9 | #69 |
| Holsters up to 1/2 in thick | — | #277 top and bobbin, #25 leather-point needle |

### 2.2 Bonded thread data (`REFERENCE`)

| Size | Breaking strength (lb) | Diameter (mm) |
| :---: | :---: | :---: |
| 138 | 22 | 0.414 |
| 207 | 32 | 0.508 |
| 277 | 45 | 0.587 |
| 346 | 50 | 0.633 |

### 2.3 Hand-stitch density for fine goods (`REFERENCE`: stitching-chisel maker's guide)

| Leather | Typical goods | Stitches per inch |
| :--- | :--- | :---: |
| Very fine, lambskin or nappa | Gloves, small pouches | about 9 |
| Fine veg-tan calf, 0.8–1.0 mm | Watch straps, fine wallets | about 8 |
| Lightweight calf, 0.9–1.1 mm | Watch straps, wallets, card cases | about 7 |

### 2.4 Pitch conversion (`DERIVED`: pitch = 25.4 / spi)

| Stitches per inch | Pitch (mm) |
| :---: | :---: |
| 4 | 6.350 |
| 5 | 5.080 |
| 6 | 4.233 |
| 7 | 3.629 |
| 8 | 3.175 |
| 9 | 2.822 |
| 10 | 2.540 |
| 12 | 2.117 |

---

## 3. Small leather goods and watch straps

### 3.1 Objects a wallet must fit (`STANDARD` / `REFERENCE`, verified 2026-11-23)

| Object | Published nominal size | Published tolerance / detail | Source |
| :--- | :--- | :--- | :--- |
| Payment / ID card (ISO/IEC 7810 ID-1 / CR-80) | `85.60 × 53.98 mm` (`3.370 × 2.125 in`), `0.76 mm` thick | Length `±0.13 mm`, height `±0.05 mm`, thickness `±0.08 mm`, corner radius `3.18 ± 0.30 mm` (`REFERENCE`) | ISO/IEC 7810 (§9) |
| US banknote (Federal Reserve note, all modern denominations) | `6.14 × 2.61 in` (`155.96 × 66.29 mm`) | Thickness `0.0043 in` (`0.11 mm`), mass `~1 g` (75% cotton / 25% linen) (`REFERENCE`) | U.S. Currency Education Program / BEP (§9) |

Slot widths, pocket depths and turn allowances are the maker's own design (see `OWNER-INPUTS.md` §3.1a for owner's parameterized presets across standard bifold, minimalist slim, and custom styles).

### 3.2 Watch straps (`REFERENCE`)

| Parameter | Published values |
| :--- | :--- |
| Lug widths in common use | 18, 20, 22, 24 mm |
| Full stocked range (one specialist maker) | 16, 17, 18, 19, 20, 21, 22, 24, 26 mm |
| Width notation | Lug width – buckle width, for example 20-16 or 20/18 |
| Length notation | Tail piece / buckle piece, buckle excluded |
| Standard length | about 115 / 75 mm; 120 / 80 mm is also common |
| Short length | about 105 / 65 mm |
| Example heavy strap | 22 mm wide, 4 mm thick, 115 / 75 mm |
| Spring bar | 1.5 mm diameter is the standard |
| Strap width to case diameter | About half: 36 -> 18, 38 -> 19, 40 -> 20, 44 -> 22, 48 -> 24 mm |

Hole pitch, hole count, taper profile and padding height: see `OWNER-INPUTS.md` §3.1a (`OWNER`, 2026-11-23).

### 3.3 Wallets — Published specifications (`REFERENCE`, retrieved 2026-11-23)

| Maker and product | Class | Closed dimensions (W × H × T) | Open dimensions | Leather weight | Construction & edge finish |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Saddleback Leather Medium Bifold | Heavy rugged bifold | `4.25 × 3.5 in` (`108 × 89 mm`) | — | Full-grain `~4–5+ oz` exterior + full pigskin lining | Marine-grade polyester thread, reinforced stress points, raw/natural edges, zero plastic/fabric |
| Ashland Leather "Johnny the Fox" | Heritage Horween bifold (6 slots + 2 hidden) | `4.25 × 3.5 × 0.5 in` (`108 × 89 × 13 mm`) | `8.625 × 3.5 × 0.25 in` (`219 × 89 × 6 mm`) | `3–4 oz` Horween (Dublin / Chromexcel / Shell Cordovan) | Unlined or natural-backed panels, tight machine stitch, burnished/painted edges |
| Ettinger Sterling / Bridle Hide Billfold 6CC | Luxury dress bifold | `112 × 93 × 15 mm` (`4.4 × 3.6 × 0.6 in`) | — | `2–3 oz` skived calf / English bridle + veg-tan interior | Jacquard fabric pocket linings, finely turned/creased edges |
| Bellroy Slim Sleeve | Minimalist slim wallet | `95 × 80 × 10 mm` (`3.7 × 3.1 × 0.4 in`) | — | `2.0–2.5 oz` skived full-grain | Pull-tab card pocket, painted raw edges to minimize stack bulk |

Parametric envelope (`DERIVED` from §3.1 & §3.3): closed bifold exteriors span `95–112 mm` wide × `80–93 mm` tall (`200–225 mm` unfolded bill pocket to clear `155.96 mm` US banknotes plus fold allowance and stitch margins); card T-slots clear `85.60 mm` ID-1 cards plus `6–16 mm` total clearance/seam margin (`92–102 mm` slot width).

### 3.4 Gusseted bags & dopp kits — Published specifications (`REFERENCE`, retrieved 2026-11-23)

| Maker and product | Class | Published dimensions (W × H × D) | Gusset / depth | Weight & leather | Construction & hardware |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Frank Clegg Lawyer's / Double Gusset Briefcase | Luxury structured briefcase | `17–19 × 12–13 × 5–6 in` (`432–483 × 305–330 × 127–152 mm`) | `5–6 in` (`127–152 mm`) single/double gusset | `~5.5 lb`; veg-tan harness / belting leather | Hand-buffed/painted edges, Swiss RiRi zippers or solid brass flap locks |
| Saddleback Leather Classic / Thin / Front-Pocket Briefcase | Heavy rugged briefcase | `~16 × 12 in` (`406 × 305 mm`), depths `2–4 in` (slim) to `7–9 in` (classic) | `3–9 in` (`76–229 mm`) | `5.5–7+ lb`; heavy full-grain hide + pigskin lining | Zero zippers/snaps on classic models; 316 marine stainless hardware, hidden structural support bar |
| Bleu de Chauffe Zeppo / Business Bag | Supple workwear briefcase | `15–15.7 × 11.4–11.8 × 4.7 in` (`381–399 × 290–300 × 119 mm`, `~14 L`) | `4.7 in` (`119 mm`) | `~2.5–4 lb`; supple veg-tan (mimosa/chestnut/acacia) | Unlined or partial lining, YKK zippers, Tuc metal clasps |
| Cravar Field / Messenger Series (13" & 15") | Modular veg-tan messenger | Scaled to `13 in` / `15 in` laptop envelopes | `3–5+ in` (`76–127+ mm`) | Full-grain veg-tan + cotton/acrylic lining | Solid brass buckles/hardware, flap-and-lock closure |
| Filson Original Briefcase (256) | Canvas + bridle hybrid | `16 × 12 × 4 in` (`406 × 305 × 102 mm`) | `4 in` (`102 mm`) fixed base gusset | `~3.5–4 lb`; `14–22 oz` Rugged Twill + heavy bridle leather | Solid brass YKK zipper with storm flap, bridle gusset reinforcements |
| Dopp kits (Frank Clegg / Saddleback) | Structured toiletry bag | Framed or zip-top rectangular gusseted body | `4–5 in` (`102–127 mm`) typical base | Tumbled harness or full-grain leather | Extended top zipper or stay-open hinged metal frame |

Parametric consequence (`DERIVED`): gusset builders (`LG-3`, `M4.3`) must match full U-perimeter (bottom + two sides + corner bend radii) to front/back panels with `<= 0.05 mm` perimeter mismatch (`L-05`) and exact 1:1 stitch-hole count across gusset depths from `75 mm` (`3 in`) to `230 mm` (`9 in`).

### 3.5 Molded leather holsters — Published specifications (`REFERENCE`, retrieved 2026-11-23)

| Maker / style | Construction class | Leather stock & weight | Thread & stitch density | Structural & molding detail |
| :--- | :--- | :--- | :--- | :--- |
| Wright Leather Works Classic / traditional pancake OWB | Single-layer unlined | `8–9 oz` (`3.2–3.6 mm`) Hermann Oak veg-tan steer hide | `#207–#277` UV-resistant polyester / bonded nylon, `6–8 spi` | Wet-formed over aluminum / Delrin dummy blank; grooved stitch channel; bevelled/burnished/sealed edges |
| Milt Sparks (Summer Special / 55BN) & Mitch Rosen / Wright Master | Dual-layer lined IWB/OWB | Two laminated `4–5 oz` layers (`8–10 oz`, `3.2–4.0 mm` total), smooth grain inside & out | Marine-grade UV polyester (`#207–#277` main, `#135` trim), `6–8 spi`, grooved | Integrated steel band or folded multi-layer reinforced mouth (prevents collapse for one-handed re-holster) |
| Kramer Leather horsehide holsters | Tight-grain horsehide | `5–7 oz` (`2.0–2.8 mm`) horsehide | Heavy synthetic bonded thread, `6–8 spi` | Higher stiffness-to-thickness & moisture resistance than cowhide; wet-formed for passive trigger-guard retention |

Parametric consequence (`DERIVED`): molded holster flattening (`LG-4`, `M4.2`) must handle `2.0–4.0 mm` thick leather wrapped over high-curvature double-curved blanks with local stretch bias, stitch-groove offset lines (`6–8 spi`), and rigid mouth-reinforcement bands.

---

## 4. Reference machines (class envelopes)

Until the owner names his own machines, SJ Cad targets these published envelopes. A part or sheet that fits the smaller machine in a class fits most shops.

### 4.1 Laser cutters (`REFERENCE`)

| Machine | Working area | Source and power | Published accuracy |
| :--- | :--- | :--- | :--- |
| Trotec Speedy 400 | 1016 × 610 mm (40 × 24 in); workpiece height to 305 mm | CO2 60–120 W; "flexx" adds fiber 20–50 W | ±0.015 mm over the whole working area; 5 µm addressable |
| Trotec Speedy series, smallest | 457 × 305 mm (18 × 12 in) | CO2 | — |
| Epilog Fusion Pro 48 | 1219 × 914 mm (48 × 36 in) | CO2, fiber or dual | — |
| Epilog Fusion Pro 36 | 914 × 610 mm (36 × 24 in) | CO2, fiber or dual | — |

Consequence (`DERIVED` from §1.2): belt blanks from size 34 up are longer than the 1016 mm bed, and from size 42 up longer than the 1219 mm bed; a size 60 blank is about 1714 mm. Long straps need pass-through, tiling with registration, or laser-cut ends on a strap-cut body (`PROPOSED`; SJ Cad should support split-and-register output).

### 4.2 Clicker presses (`REFERENCE`)

| Machine | Force | Cutting area | Die height | Other |
| :--- | :---: | :--- | :--- | :--- |
| Tippmann Clicker 700 | 7 ton | 12 × 12 in | 0.937 in and 1.25 in | Air, 80–110 psi |
| Tippmann Clicker 1500 | 15 ton | 12 × 24 in | 1.25 in recommended | Deck clearance 2.0 in; deck travel adjustable to 1.0 in; air, 80–110 psi |
| Weaver Mighty Wonder, 8 ton | 8 ton, hand operated | 12 × 24 in bed | — | Swivel head |
| Atom SE-25 swing arm | 25 ton | 1000 × 500 mm | — | 500 mm beam |
| Atom SP588/40 travelling head | 40 ton | 63 × 26 in | — | 26 × 26 in head |

Consequence: die outlines must fit the bed with margin, and SJ Cad should report the cutting-rule length of each die so press tonnage can be checked (`PROPOSED`). The rule-length-to-tonnage factor is `TODO-OWNER` from the die maker.

### 4.3 CNC mills (`REFERENCE`)

| Machine | Travel X × Y × Z | Spindle | Control |
| :--- | :--- | :--- | :--- |
| Haas Mini Mill (current) | 406 × 356 × 381 mm (16 × 14 × 15 in) | 8,000 rpm | Haas |
| Haas Mini Mill (earlier generation) | 406 × 305 × 254 mm (16 × 12 × 10 in) | 6,000 rpm, CAT-40 | Haas |
| Tormach 1100MX | 457 × 279 × 413 mm (18 × 11 × 16.25 in) | 10,000 rpm, BT30, 2 hp | PathPilot (LinuxCNC-derived) |
| Tormach 1500MX | 500 × 351 × 356 mm (19.7 × 13.8 × 14 in) | 10,000 rpm, BT30 | PathPilot |

Consequence (`PROPOSED`): the first two post-processors to finish are Haas and LinuxCNC/PathPilot, because they cover the most likely purchases.

#### Watch-class precision mills & Swiss-type lathes (`REFERENCE`, retrieved 2026-11-23)

| Machine | Class | Work envelope / capacity | Accuracy / resolution & spindle | Primary horology use |
| :--- | :--- | :--- | :--- | :--- |
| Kern Micro Vario / Micro HD | 3–5 axis ultra-precision micro-mill | `350 × 220 × 250 mm` (X × Y × Z) | `P < 1.5 µm`, repeatability `Ps < 1.0 µm` (VDI/DGQ 3441) | Watch cases, bezels, hard-milled movement components |
| Willemin-Macodel 401S2 / 408PA / 508PA | Watchmaking micro-machining / mill-turn | `250 × 200 × 310 mm` (`401S2`) to `400 × 200 × 385 mm` (`408PA`/`508PA`) | `0.0125 µm` linear encoder resolution; `42,000–80,000 rpm` spindles | Mainplates & bridges from bar/strip in one hit |
| Fehlmann Picomax 21-M / 56 | Coordinate jig-boring / precision mill | `450 × 260 mm` X × Y table (`21-M`) | Direct glass-scale feedback, thermally stabilized | Prototyping, precision boring, small-lot watch tooling |
| Tornos SwissNano 4 / 7 / 10 | Swiss-type sliding-head lathe | Max bar `Ø4 / Ø7 / Ø10 mm`; max length `28 / 50 / 100 mm` | `15,000–16,000 rpm` main & back spindles; `10,000 rpm` live tools | Watch pinions, arbors, balance staffs, screws |
| Citizen Cincom L12 | Swiss-type sliding-head lathe | Max bar `Ø12 mm` (`Ø16 mm` opt.); length `135 mm` (GB) / `30 mm` (NGB) | `15,000 rpm` main (GB), `10,000–12,000 rpm` back, `10,000 rpm` live | Pinions, winding stems, micro-fasteners |
| Star SR-10J Type C | 7-axis Swiss-type lathe | Max bar `Ø10 mm` (`Ø12 mm` opt.); length `135 mm` (stationary GB) / `105 mm` (revolving GB) | `15,000 rpm` main, `10,000 rpm` sub & cross live, `8,000 rpm` rear | High-precision watch & medical turned components |
| Schaublin 70 / 102N / 102 CNC | Classic watchmaker & CNC toolroom lathe | `Ø8 mm` (W12, `275 mm` b.c.) / `Ø14.5–19 mm` (W20/W25, `450–470 mm` b.c.) / `Ø42–48 mm` CNC | `100–5,000 rpm` (`70`), `40–3,000 rpm` (`102`), up to `8,000 rpm` CNC | Independent watchmaker prototyping & case turning |

Consequence (`DERIVED`): watch-class machines work inside `Ø4–12 mm` bar envelopes for turned arbors/pinions and `250–450 mm` X-travel micron-accurate mills (`< 1.5 µm` positioning), aligning directly with `horology` profile `1e-4 mm` kernel / `1 µm` manufacturing tolerance (`NORTH-STAR.md` §2) and ADR 011 `H-07` (Tier-1 STEP AP242 + setup sheet handoff for turning).

### 4.4 Resin printers for casting patterns (`REFERENCE`)

| Machine | Build volume | XY pixel |
| :--- | :--- | :--- |
| Formlabs Form 4 | 200 × 125 × 210 mm | 50 µm |
| Asiga Ultra 50 | 189 × 106 × 130 mm | — |
| RapidShape Pro 20 | 133 × 75 × 115 mm | — |
| Elegoo Saturn 4 Ultra | about 218 × 122 × 220 mm | 19 µm |

Consequence: STL / 3MF export tolerance should default to no coarser than one quarter of the printer's XY pixel (`PROPOSED`: 0.005–0.012 mm chord error for these machines).

---

## 5. Kerf (`REFERENCE`, to be replaced by the owner's coupon measurements)

| Process | Material | Conditions | Reported kerf |
| :--- | :--- | :--- | :---: |
| CO2 laser | Buffalo leather, 1.4 mm | 20–30 W, 10–30 m/min, stand-off 1.5–1.9 mm | 0.139 mm average |
| Ultrasonic knife | Same leather | — | 0.290 mm average |
| Fiber laser | Thin steel sheet, 0.5–3 mm | — | 0.10–0.25 mm |
| Laser, sheet metal in general | — | — | 0.1–0.2 mm |

Default for leather until measured: **0.14 mm** (`REFERENCE`), with a test sweep from 0.10 to 0.25 mm (`PROPOSED`).

---

## 6. Casting shrink (`REFERENCE`, to be replaced by the owner's test-bar measurements)

| Source | Metal | Allowance | As a percentage / scale factor |
| :--- | :--- | :---: | :--- |
| Copper Development Association (`alloys.copper.org/alloy/C83600`) | **C83600** leaded red brass (ounce metal) | `3/16 in/ft` | `1.56%` (scale pattern `× 1.0156`); solidification shrinkage: Medium |
| Copper Development Association (`alloys.copper.org/alloy/C83800`) | **C83800** leaded red brass (sister alloy) | `3/16 in/ft` | `1.56%` (scale pattern `× 1.0156`) |
| Copper Development Association (`alloys.copper.org/alloy/C85700`) | **C85700** leaded yellow casting brass | `3/16 in/ft` | `1.56%` (scale pattern `× 1.0156`) |
| Copper Development Association (`alloys.copper.org/alloy/C95400`) | **C95400** aluminum bronze | `3/16 in/ft` | `1.56%` (scale pattern `× 1.0156`) |
| Copper Development Association (`alloys.copper.org/alloy/C87300`) | **C87300** silicon bronze | `Unverified — needs spike` (CDA alloy page publishes no casting shrinkage row) | General silicon-bronze foundry practice `~3/16 in/ft` (`~1.5–2.0%`; verify by shop test bar) |
| Investment casting foundry references (§9) | **Stainless steel 316 / 316L & 17-4PH** | `~1/4 in/ft` | `2.0%–2.3%` (scale pattern `× 1.020–1.023`) |
| Investment / jewelry casting references (§9) | **Sterling silver (925)** | `~3/16 in/ft` solidification | `1.5%–2.0%` metal contraction; `2%–3%` total resin-to-polished (`× 1.020–1.030`, small rings up to `× 1.05`) |
| Patternmaker & tin-alloy references (§9) | **Pewter / Britannia metal (92–95% Sn)** | `1/32–1/16 in/ft` | `0.3%–0.6%` (scale pattern `× 1.003–1.006`) |
| Die-casting & patternmaker references (§9) | **Zinc alloys (Zamak 2, 3, 5)** | `~1/8 in/ft` | `0.6%–1.3%` (centered `1.1%–1.2%`, `× 1.006–1.013`; minor post-cast aging change on Zamak 3/5) |
| Traditional patternmaker's table | Heavy brass, cast iron | `1/8 in/ft` | `1.04%` (scale pattern `× 1.0104`) |
| Traditional patternmaker's table | Thin brass, carbon steel | `3/16 in/ft` | `1.56%` (scale pattern `× 1.0156`) |
| Traditional patternmaker's table | Aluminum | `7/32 in/ft` | `1.82%` (scale pattern `× 1.0182`) |
| Foundry reference | Brass (general range) | — | `1.30–1.55%` |
| Foundry reference | Bronze (general range) | — | `1.05–2.10%` |

Defaults until measured via `MEASUREMENT-KIT.md` (`PROPOSED`): copper alloys (`C83600`, `C85700`, `C95400`, `C65500`/`C87300`) `× 1.0156`; stainless (`316`/`17-4PH`) `× 1.0215`; sterling silver `× 1.030`; pewter/britannia `× 1.0045`; zinc/Zamak `× 1.0115`.

---

## 7. Horology reference envelopes (`REFERENCE`)

| Item | Value |
| :--- | :--- |
| Case-design movement, 11½ lignes (ETA 2824-2) | Diameter 25.60 mm, height 4.60 mm, 25 jewels, 28,800 vibrations per hour |
| Teaching movement, 16½ lignes (ETA 6497-1) | Diameter 36.60 mm, height 4.50 mm, 17 jewels, 18,000 A/h |
| Friction-jewel fit | Hole reamed 0.01 mm under the jewel's outside diameter |
| Jewel sizes stocked (one supplier's range) | Holes from 0.14 mm in 0.01 mm steps; outside diameters 2.60 and 3.00 mm among others |
| Strap interface | §3.2 |

---

## 8. What no public source can supply

| Item | Why |
| :--- | :--- |
| Benchmark desktop specification | Only the machine itself can report it (`fastfetch`) |
| The owner's actual machine models | Purchases not yet named |
| Measured kerf and shrink on the owner's machines and alloys | Process-specific |
| Belt hole diameter, keeper positions, edge margins, buckle fold per buckle | House design decisions |
| Wallet slot and pocket dimensions | House design decisions |
| Die maker's DXF rules and tonnage factor | Supplier-specific |

---

## 9. Sources (retrieved 2026-11-23)

| Topic | Source |
| :--- | :--- |
| Hanks belt specification sheets | https://cdn.shopify.com/s/files/1/1171/6948/files/Gunner_Stitched_Belt_Brochure.pdf ; https://cdn.shopify.com/s/files/1/1171/6948/files/Steel_Core_1.25_Belt_Brochure.pdf ; https://cdn.shopify.com/s/files/1/1171/6948/files/Steel_Core_1.5_Belt_Brochure.pdf |
| Alien Gear gun belt | https://aliengearholsters.com/gun-belt-features |
| CrossBreed Executive belt | https://www.sportsmans.com/shooting-gear-gun-supplies/gun-parts-accessories/gun-holsters-belts/holster-belts-ammo-pouches-cartridge-holders/crossbreed-executive-gun-belts/p/p56700 |
| Hidden Hybrid, Bullhide belts | https://hiddenhybridholsters.com/collections/belts/products/1-5-heavy-duty-leather-gun-belt ; https://www.bullhidebelts.com/products/black-american-bison-max-thickness-gun-belt |
| European belt sizing | https://www.berluti.com/en-it/beltSizeGuide.html ; https://meermin.com/pages/size-guide-belt ; https://dalgado.de/en/pages/size-guide-gurtel ; https://www.loewe.com/eur/it/uomo/accessori/cinture/cintura-double-roller-curve-in-pelle-scamosciata-pressata/E619Z20X80-8845.html ; https://eu.louisvuitton.com/eng-e1/products/tailor-pin-35mm-belt-nvprod5880128v/M8837T |
| US belt conventions | https://www.walmart.com/ip/440596352 ; https://www.artofmanliness.com/skills/craftsmanship/how-to-make-a-leather-belt/ |
| Machine stitch density and needles | https://leatherworker.net/forum/topic/55351-ideal-stitch-length-for-specific-thread-size ; https://leatherworker.net/forum/topic/72534-new-to-industrial-sewing-machines-juki-lu-562/page/4 |
| Thread strength and diameter | https://www.weaverleathersupply.com/pages/frequently-asked-questions |
| Hand-stitch chisel guide | https://cdn.shopify.com/s/files/1/0577/8253/4343/files/Hand_Sttiching_Chisel_Needle_Guide.pdf |
| Watch strap sizing | https://cnswatchbands.com/blog/watch-strap-sizing-guide-lug-width-length-buckle-size/ ; https://delugs.com/pages/does-your-strap-fit-my-watch ; https://www.strapcode.com/blogs/watch-bands-classroom/watch-bands-what-is-the-standard-watch-band-width ; https://www.watchgecko.com/en-ca/collections/20mm-watch-straps ; https://www.carlfriedrik.com/magazine/watch-band-sizes |
| Trotec and Epilog lasers | https://www.troteclaser.com/static/pdf/speedy-400/datasheet-speedy400X-8086-flexx-en.pdf ; https://troteclaser.com/en-gb/laser-machines/laser-engravers-speedy-series ; https://www.epiloglaser.com/laser-machines/product-line/ |
| Clicker presses | https://makehaven.org/system/files/manuals/Clicker-Manual.pdf ; https://www.crossco.com/products/tft/fabric-garment-testing/king-model-1500-pneumatic-clicker-press/ ; https://www.weaverleathersupply.com/pages/choosing-the-right-clicker-press-for-your-leather-projects-4-ton-vs-8-ton ; https://surplusrecord.com/listing/40-ton-atom-sp588-40-traveling-head-hydraulic-die-cutting-clicker-press-6-stroke-2015-1104309/ |
| Haas and Tormach mills | https://www.haascnc.com/Vertical-Mills/MiniMill/ ; https://tormach.com/support/mill/1100mx-technical-specifications ; https://www.machinetools.com/en/for-sale/764817-tormach-1500mx-vertical-machining-centers |
| Resin printers | https://formlabs.com/global/3d-printers/resin/tech-specs ; https://all3dp.com/2/3d-printer-for-jewelry-how-they-work-which-to-choose/ |
| Leather kerf study | https://pmc.ncbi.nlm.nih.gov/articles/PMC12219600 |
| Metal kerf ranges | https://www.durmapress.com/laser-cutting-kerf/ ; https://www.rapiddirect.com/blog/what-is-laser-cutting/ |
| Shrink allowances | https://alloys.copper.org/alloy/C83600 ; https://alloys.copper.org/alloy/C83800 ; https://alloys.copper.org/alloy/C85700 ; https://alloys.copper.org/alloy/C95400 ; https://alloys.copper.org/alloy/C87300 ; https://chestofbooks.com/crafts/mechanics/Mechanical-Processes/237-Shrinkage-Allowance.html ; https://casting-china.org/?p=7271 ; https://forum.formlabs.com/t/casting-shrinking-printing-shrinkage/9452 ; https://juizemachinery.com ; https://bluecast.info ; https://belmontmetals.com ; https://kastdiecast.com |
| ISO/IEC 7810 ID-1 & US banknote standards | https://www.iso.org/standard/70483.html ; https://www.uscurrency.gov/life-cycle/data/circulation ; https://www.bep.gov |
| Published wallets | https://saddlebackleather.com ; https://ashlandleather.com ; https://www.ettinger.co.uk ; https://bellroy.com |
| Published gusseted bags & dopp kits | https://frankcleggleatherworks.com ; https://saddlebackleather.com ; https://www.bleu-de-chauffe.com ; https://www.cravar.com ; https://www.filson.com |
| Published molded holsters | https://www.miltsparks.com ; https://www.wrightleatherworks.com ; https://www.kramerleather.com ; https://www.mitchrosen.com |
| Watch-class mills & Swiss-type lathes | https://www.kern-microtechnik.com ; https://www.willemin-macodel.com ; https://www.fehlmann.com ; https://www.tornos.com ; https://www.marucit.com ; https://www.starcnc.com ; https://www.lathes.co.uk |
| ETA movement envelopes | https://www.eta.ch/sites/default/files/downloads-items/ETA_Catalogue_Mecaline_2016_0.pdf ; https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/1631 |
| Jewel fit and sizes | https://boley.de/en/shop/1685.reamers/609525.reamers ; https://www.hswalsh.com/watch-parts-straps-batteries/jewel-holes-endstones-roller-pins-pallet-stones/jewel-holes/cat-8 |
