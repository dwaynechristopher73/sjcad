# SJ Cad — Physical Shop Measurement Kit

- **Created:** 2026-11-23 by `@researcher` (`docs/owner-inputs-intake`)
- **Purpose:** Standardized, repeatable shop-floor test protocols for every `measure`-class gap in `OWNER-INPUTS-GAPS.md` (#31–#34). Once completed, enter the measured values into `docs/architecture/OWNER-INPUTS.md` (`§3.1`, `§3.4`, `§3.5`) tagged `OWNER (<date>)`.
- **Canonical Units:** Record all linear measurements in **millimeters (`mm`)** (convert inches via `1 in = 25.4 mm`).

---

## Test 1 — Laser Kerf Coupon Test (`OWNER-INPUTS.md` §3.4)

### Goal
Determine the exact total kerf width `K` (and per-side offset `K / 2`) for each laser machine, leather/material, thickness, and power/speed recipe. Feeds the `OR-07` kerf library (`M3.2`, `X-08`).

### Specimen
- **Geometry:** One `50.00 × 50.00 mm` square outer cut (`part`) centered inside a `90.00 × 90.00 mm` scrap blank, producing both a `50.00 mm` nominal square plug (`P`) and a `50.00 mm` nominal square cutout window (`H`).
- **Export Settings:** **Zero kerf compensation (`0.00 mm`)**, 1:1 true scale (`mm`), closed path, single pass (or exact production pass count).
- **Orientation:** Mark `X` (gantry axis) and `Y` (bed axis) on the blank before cutting to catch beam ellipticity or belt backlash.
- **Replicates:** Cut `3` coupons per `(machine, material, thickness, power/speed)` recipe.

### Instrument & Required Resolution
- **Primary:** Digital caliper or micrometer, resolution `0.01 mm`, accuracy `±0.02 mm` (verify zero against a gage block or closed jaws before starting).
- **Leather Caution:** Apply light, repeatable jaw contact — do **not** compress soft/damp leather edges; measure at the mid-plane away from top-surface char bevel.

### Procedure
1. Focus the laser to the exact production stand-off height and run the `50.00 mm` square cut with `0.00 mm` kerf offset.
2. Brush away loose soot lightly with a dry cloth (do not sand or scrape the cut face).
3. On each of the `3` coupons, measure the **plug** width across `X` (`P_x`) and `Y` (`P_y`) at the center of opposite edges, and measure the **hole** opening across `X` (`H_x`) and `Y` (`H_y`) using the inside jaws.
4. Compute kerf per axis and mean kerf across the 3 coupons. If `|K_x - K_y| > 0.04 mm`, note beam asymmetry / belt calibration before trusting `K_avg`.

### Formula
```text
K_x = (H_x - P_x) / 2
K_y = (H_y - P_y) / 2
K_avg = mean(K_x, K_y) across 3 coupons
Per-side CAD offset = K_avg / 2
```
*(Sanity check: expected CO2 laser leather kerf is `~0.10–0.25 mm`, reference default `0.14 mm`.)*

### Owner Recording Table (Copy Results to `OWNER-INPUTS.md` §3.4)

| Machine | Material / Tannery & Thickness (oz / mm) | Power / Speed / Passes | `P_x` (mm) | `H_x` (mm) | `P_y` (mm) | `H_y` (mm) | `K_avg` (mm) | Date |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| | | | | | | | | |
| | | | | | | | | |
| | | | | | | | | |
| | | | | | | | | |

---

## Test 2 — Total Casting Scale Factor Test Bar (`OWNER-INPUTS.md` §3.5)

### Goal
Measure the **end-to-end linear scale factor** `S_total` from CAD model -> resin (DLP/MSLA) print -> UV cure -> investment flask burnout -> molten metal pour -> quench -> finish tumble/polish for each stocked alloy. Feeds `OR-03` STL/3MF export scaling (`M3.3`, `MG-4`, `HG-1`).

### Specimen
- **Geometry:** Stepped calibration test bar designed at **`1.0000×` unscaled CAD dimensions**:
  - Overall length `L_cad = 50.00 mm`, width `W_cad = 12.00 mm`, stepped thickness sections `T1 = 3.00 mm` (thin buckle/case wall) and `T2 = 6.00 mm` (thick frame/lug section).
  - One precision thru-bore `D_cad = 6.00 mm` (tests internal bore contraction vs external linear contraction) and `2°` external draft on vertical walls.
  - Embossed alloy code (`C836`, `C857`, `C954`, `C655`, `AG925`, `SS316`, `PEW`, `ZN`) on top face.
- **Replicates:** Print and cast `2` bars per alloy (one oriented along printer `X`, one along `Y` to catch resin printer XY anisotropy).

### Instrument & Required Resolution
- **Primary:** Digital caliper (`0.01 mm` resolution) or `0–25 mm` / `25–50 mm` outside micrometer (`0.001 mm` resolution) + pin gauges or inside bore micrometer for `D_cad`.

### Procedure
1. Export STL/3MF at `1.0000×` scale with chord tolerance `<= 0.005 mm` (per `REFERENCE-SPECS.md` §4.4).
2. Print in castable resin using the exact production layer height, exposure, wash, and post-cure schedule.
3. **Stage A (Resin):** Measure post-cured resin bar `L_resin`, `W_resin`, `T1_resin`, `D_resin`.
4. Sprue on one short end (avoiding measurement datum faces), invest in standard perforated flask (`2.5×4`, `3×5`, or `4×6 in`), run the alloy's exact burnout ramp, and cast.
5. Devest, cut sprue cleanly outside measurement faces, and perform the exact standard finish (pickle / magnetic tumble / polish).
6. **Stage B (Metal):** Measure finished metal bar `L_metal`, `W_metal`, `T1_metal`, `D_metal` at room temperature (`~20 °C`).
7. Compute resin factor, casting factor, and **total CAD scale factor `S_total`** (the single multiplier SJ Cad applies at STL/3MF export).

### Formula
```text
Resin shrinkage %        = ((L_cad - L_resin) / L_cad) × 100
Casting metal shrink %   = ((L_resin - L_metal) / L_resin) × 100
Total shrinkage %        = ((L_cad - L_metal) / L_cad) × 100
Total CAD scale factor   S_total = L_cad / L_metal
```
*(Sanity check defaults: copper alloys `~1.0156`, stainless `~1.0215`, sterling `~1.020–1.030`, pewter `~1.0045`, Zamak `~1.0115`.)*

### Owner Recording Table (Copy `S_total` to `OWNER-INPUTS.md` §3.5)

| Alloy | Resin / Printer & Layer (µm) | Flask & Burnout Profile | `L_cad` (mm) | `L_resin` (mm) | `L_metal` (mm) | `D_metal` (mm) | Total Shrink (%) | `S_total = L_cad / L_metal` | Date |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| C65500 Silicon Bronze | | | 50.00 | | | | | | |
| C83600 Red Brass | | | 50.00 | | | | | | |
| C85700 Casting Brass | | | 50.00 | | | | | | |
| C95400 Aluminum Bronze | | | 50.00 | | | | | | |
| Sterling Silver (925) | | | 50.00 | | | | | | |
| Pewter / Britannia | | | 50.00 | | | | | | |
| Zinc / Zamak | | | 50.00 | | | | | | |
| Stainless (316 / 17-4PH) | | | 50.00 | | | | | | |

---

## Test 3 — Leather Working-Load Stretch (Along vs Across Backbone) (`OWNER-INPUTS.md` §3.1)

### Goal
Quantify directional elastic + permanent elongation (`%`) of each stocked hide **along the backbone (`0°`, warp/spine)** and **across the backbone (`90°`, belly-to-spine)** under working tension. Calibrates SJ Cad's anisotropic material flatten presets (ADR 006, `M4.2`, `U-05`, `LG-1`, `LG-3`).

### Specimen
- **Geometry:** Rectangular test strips `25.0 mm` wide × `250.0 mm` total length, with two fine punched/scribed gauge marks spaced exactly **`G_0 = 150.00 mm`** apart centered along the strip (`50 mm` grip tab at each end).
- **Orientation:** Cut `2` strips **parallel to the backbone (`0°`)** and `2` strips **perpendicular to the backbone (`90°`)** from the bend/shoulder zone actually used for production (avoid flank/belly waste).
- **Condition:** Ambient shop humidity and temperature (dry, un-cased). Record thickness (`mm` / `oz`) at 3 points along the gauge length.

### Instrument & Required Resolution
- **Linear:** Steel precision rule (`0.5 mm` graduation) or `200 mm` digital caliper (`0.01 mm` resolution) spanning the gauge marks.
- **Load:** Calibrated hanging weight or digital luggage/crane scale (`0.1 kg` / `1 N` resolution) with flat leather clamps (padded jaw so leather does not slip or tear).
- **Standard Working Test Loads:**
  - Light leather (`2–4 oz`, wallets/straps): **`5.0 kg` (`~49 N`)**
  - Medium leather (`5–6 oz`, bags/medium belts): **`10.0 kg` (`~98 N`)**
  - Heavy leather (`7–10 oz`, heavy/gun belts, holsters): **`20.0 kg` (`~196 N`)**

### Procedure
1. Clamp one end vertically from a rigid hook/beam and measure resting gauge length `G_0` (`~150.0 mm`) with the strip hanging unloaded.
2. Attach the target working load smoothly (no shock drop) and hold for **`60 seconds`**.
3. While under load at `60 s`, measure stretched gauge length `G_load`.
4. Remove the load, lay the strip flat for **`5 minutes`**, and measure relaxed gauge length `G_set` (captures permanent plastic set vs elastic recovery).
5. Repeat for both `0°` (along backbone) and `90°` (across backbone) strips; average each pair.

### Formula
```text
Working stretch (%)  = ((G_load - G_0) / G_0) × 100
Permanent set (%)    = ((G_set  - G_0) / G_0) × 100
Anisotropy ratio     = Stretch_90 / Stretch_0
```

### Owner Recording Table (Copy Results to `OWNER-INPUTS.md` §3.1)

| Tannery & Leather (Tannage / Temper / Weight oz) | Thickness (mm) | Load (kg) | Axis (`0°` / `90°`) | `G_0` (mm) | `G_load` (mm) | `G_set` (mm) | Working Stretch (%) | Permanent Set (%) | Date |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| Horween — | | | `0°` | | | | | | |
| Horween — | | | `90°` | | | | | | |
| Wickett & Craig — | | | `0°` | | | | | | |
| Wickett & Craig — | | | `90°` | | | | | | |
| Tasman — | | | `0°` | | | | | | |
| Tasman — | | | `90°` | | | | | | |
| WYNY — | | | `0°` | | | | | | |
| WYNY — | | | `90°` | | | | | | |

---

## Test 4 — Wet-Molding Stretch Limit (`OWNER-INPUTS.md` §3.1)

### Goal
Determine the maximum safe biaxial/uniaxial wet-forming strain (`%`) a cased veg-tan hide can absorb over a 3D forming buck without grain cracking, excessive thinning, or tearing. Sets the red/amber strain-map threshold in SJ Cad's `Squish` double-curved flattening heatmap (`M4.2`, `U-04`, `LG-4`).

### Specimen
- **Geometry:** Square swatch `150.0 × 150.0 mm` cut from production veg-tan holster/molded-goods leather (e.g. `7–9 oz` veg-tan), marked on the grain side with a crisp **`10.00 × 10.00 mm` calibration grid** (100 squares inside a `100 × 100 mm` central zone) using a fine silver marking pen or laser light-engrave (`< 0.05 mm` depth so grain is not weakened). Mark backbone direction (`0°`) with an arrow.
- **Forming Buck:** Rigid dome/block buck with known step heights (`15 mm`, `25 mm`, `35 mm` — e.g. a `50 × 80 mm` rounded block with `R = 6 mm` top edges, representative of a holster slide/trigger-guard contour) and a matching perimeter hold-down frame.

### Instrument & Required Resolution
- **Linear:** Flexible dressmaker's/steel scale (`0.5 mm` resolution) or digital caliper (`0.01 mm` resolution) to measure deformed grid spacing along curved arcs.
- **Thickness:** Dial thickness gauge or digital caliper (`0.01 mm` resolution) to record wall thinning at peak strain zones.
- **Visual:** `5×` loupe or bright raking light to inspect grain micro-cracking / piping.

### Procedure
1. Measure dry starting thickness `t_0` at the center and 4 corners, and confirm unloaded grid spacing `d_0 = 10.00 mm`.
2. Case the leather using the owner's exact shop casing method (warm water soak/dip + rest until evenly tempered and cool to touch). Record water temperature and casing time.
3. Form the cased swatch over the buck using the shop's standard wet-molding method (hand boning, vacuum bag, or hydraulic/clicker press mold).
4. Dry completely on the buck (ambient or controlled low-heat drying — record drying conditions).
5. Remove from the buck and inspect the entire surface under raking light:
   - Identify the **highest-strain intact grid square** (no grain cracking, no tear) and measure its stretched edge lengths `d_max_0` (along backbone) and `d_max_90` (across backbone) plus local thickness `t_min`.
   - If any zone cracked or tore, record the grid dimensions `d_fail` adjacent to the crack onset as the **failure limit**.
6. Compute safe wet-molding stretch limit (`%`) and thickness reduction (`%`).

### Formula
```text
Safe stretch limit along backbone (%)  = ((d_max_0  - d_0) / d_0) × 100
Safe stretch limit across backbone (%) = ((d_max_90 - d_0) / d_0) × 100
Failure onset stretch (%)              = ((d_fail   - d_0) / d_0) × 100
Local wall thinning (%)                = ((t_0 - t_min) / t_0) × 100
```

### Owner Recording Table (Copy Safe Limit to `OWNER-INPUTS.md` §3.1)

| Tannery & Leather (Weight oz) | `t_0` (mm) | Casing & Pressing Method | `d_max_0` (mm) | `d_max_90` (mm) | Safe Stretch `0° / 90°` (%) | Failure Stretch (%) | Min Thickness `t_min` (mm) | Grain Notes | Date |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| | | | | | | | | | |
| | | | | | | | | | |
| | | | | | | | | | |
