# SJ Cad — Owner-Inputs Gap Register

- **Created:** 2026-11-23 by `@researcher` (`docs/owner-inputs-intake`)
- **Last Updated:** 2026-11-23 (post machine-probe, owner interview rounds 1–4, web research, and `MEASUREMENT-KIT.md`)
- **Sources Audited:** `docs/architecture/OWNER-INPUTS.md` (every `TODO-OWNER` field & §8 open item) and `docs/architecture/REFERENCE-SPECS.md` (every `TODO-OWNER`, `STANDARD`, `Unverified` item & §8 row)
- **Classification Legend:**
  - `machine` — Reported directly by the owner's desktop workstation (Step 1)
  - `interview` — Only the owner can supply (Step 3)
  - `research` — Public standards, vendor specs, or license sources can verify (Step 4)
  - `measure` — Requires a physical test in the owner's shop (Step 5 `MEASUREMENT-KIT.md`)

---

## Complete Gap List

| # | Field | Location | Class | Default in use | Status |
| :---: | :--- | :--- | :---: | :--- | :--- |
| 1 | Benchmark desktop CPU, RAM, GPU/VRAM, displays, OS, browser | `OWNER-INPUTS.md` §8; `REFERENCE-SPECS.md` §8 | `machine` | None | **closed** (`2026-11-23`, machine-reported: Ryzen 9 3950X 16C/32T, 31.24 GiB RAM, RTX 3060 12 GiB, 4K+1440p, Omarchy 4.5.0-3, Chromium 155.0.8059.84) |
| 2 | Benchmark desktop `chrome://gpu` Graphics Feature Status & GL renderer | `OWNER-INPUTS.md` §8 | `machine` | RTX 3060 / Chromium 155 confirmed | **open** (owner optional paste — webview blocked `chrome://gpu` via `ERR_DISALLOWED_URL`; no `glxinfo`/`vulkaninfo` installed) |
| 3 | Knee mill make / model, DRO status, work envelope | `OWNER-INPUTS.md` §2; `REFERENCE-SPECS.md` §8 | `interview` | Bridgeport Series I (`9 × 42 in`, `~30 × 12 × 16 in`), w/ DRO | **partially closed** (`2026-11-23`, `OWNER`: Bridgeport Series I envelope + 2/3-axis DRO; exact make/model `TODO-OWNER`, asked 2026-11-23) |
| 4 | Laser cutter make / model, controller/software, bed X × Y | `OWNER-INPUTS.md` §2; `REFERENCE-SPECS.md` §8 | `interview` | Trotec Speedy 400 (`1016 × 610 mm`) / LightBurn | **open** (`TODO-OWNER`, asked 2026-11-23; owner confirmed targeting Trotec Speedy 400 / LightBurn class default until purchase finalized) |
| 5 | Clicker press make / model, tonnage, bed size | `OWNER-INPUTS.md` §2; `REFERENCE-SPECS.md` §8 | `interview` | Tippmann 1500 / Atom 40-ton class | **partially closed** (`2026-11-23`, `OWNER`: owns **20-ton** unknown make + **Herman Schwabe 40-ton**; bed sizes `TODO-OWNER`, asked 2026-11-23) |
| 6 | Die maker, DXF version/layer rules, rule-length-to-tonnage factor | `OWNER-INPUTS.md` §2, §7 `OR-02`/`OR-11`; `REFERENCE-SPECS.md` §4.2, §8 | `interview` | Closed contours, zero kerf (`R12/AC1015`, `1:1`) | **partially closed** (`2026-11-23`, `OWNER` confirmed standard steel-rule die DXF rules; named die maker & tonnage factor `TODO-OWNER`, asked 2026-11-23) |
| 7 | CNC mill or router make / model, controller, X/Y/Z travel, axes, spindle rpm | `OWNER-INPUTS.md` §2; `REFERENCE-SPECS.md` §4.3, §8 | `interview` | Haas Mini Mill / Tormach 1100MX (`PathPilot`) | **open** (`TODO-OWNER`, asked 2026-11-23; owner confirmed targeting Haas Mini Mill / Tormach 1100MX class default until purchase finalized) |
| 8 | Resin (DLP/MSLA) 3D printer make / model, slicer, build volume, XY pixel, layer heights | `OWNER-INPUTS.md` §2; `REFERENCE-SPECS.md` §4.4, §8 | `interview` | Formlabs Form 4 (`50 µm`) / Saturn 4 Ultra (`19 µm`) | **open** (`TODO-OWNER`, asked 2026-11-23; owner confirmed targeting Form 4 / Saturn 4 Ultra class default until purchase finalized) |
| 9 | Leather sewing machine Cobra class / model | `OWNER-INPUTS.md` §2; `REFERENCE-SPECS.md` §8 | `interview` | Cobra Class 4 | **closed** (`2026-11-23`, `OWNER`: **Cobra Class 4**) |
| 10 | Casting flask sizes | `OWNER-INPUTS.md` §2 | `interview` | Perforated investment flasks | **closed** (`2026-11-23`, `OWNER`: `2.5 × 4 in`, `3 × 5 in`, `4 × 6 in`) |
| 11 | Belt hole count and pitch | `OWNER-INPUTS.md` §3.2, §8 #4; `REFERENCE-SPECS.md` §1.2 | `interview` | `5 @ 1 in` US / `2.5 cm` EU | **closed** (`2026-11-23`, `OWNER`: parameter-driven — both `5 @ 1 in / 2.5 cm` dress AND `7 @ 3/4 in` heavy/gun) |
| 12 | Belt hole diameter and shape | `OWNER-INPUTS.md` §3.2; `REFERENCE-SPECS.md` §1.2, §8 | `interview` | None | **closed** (`2026-11-23`, `OWNER`: all three — oval/teardrop, round `3/16 in`, round `5/32 in`) |
| 13 | Belt tip length past centre hole and tip shape | `OWNER-INPUTS.md` §3.2, §8 #4; `REFERENCE-SPECS.md` §1.2 | `interview` | `139.7 mm` US / `150 mm` EU | **closed** (`2026-11-23`, `OWNER`: `5.5 in` / `150 mm`; English point, round, trapezoid + custom upcoming tip profiles) |
| 14 | Belt buckle-fold allowance `F` per stocked buckle | `OWNER-INPUTS.md` §3.2; `REFERENCE-SPECS.md` §1.2, §8 | `interview` | `50.8 mm` US / `50 mm` EU | **partially closed** (`2026-11-23`, `OWNER`: `2.0 in` / `50 mm` default parameterized per buckle; SKU-specific table `TODO-OWNER`, asked 2026-11-23) |
| 15 | Belt keeper positions | `OWNER-INPUTS.md` §3.2; `REFERENCE-SPECS.md` §1.2, §8 | `interview` | None | **closed** (`2026-11-23`, `OWNER`: all three layouts — stitched-in-fold, between twin Chicago screws/rivets, floating-only + custom R&D) |
| 16 | Belt stitch-line edge margin | `OWNER-INPUTS.md` §3.2, §3.3, §8 #4; `REFERENCE-SPECS.md` §1.2, §8 | `interview` | None | **closed** (`2026-11-23`, `OWNER`: `3.0–3.5 mm` dress / `4.0–4.5 mm` heavy/gun, parameterized) |
| 17 | Machine stitches per inch (spi) per product | `OWNER-INPUTS.md` §3.3, §8 #4; `REFERENCE-SPECS.md` §2.1 | `interview` | `5–6` belts, `6–7` wallets, `8–9` straps | **closed** (`2026-11-23`, `OWNER`: both baseline & stepped ranges `4–10 spi` + custom per product style) |
| 18 | Leathers in use (tannage, temper, weight) | `OWNER-INPUTS.md` §3.1 | `interview` | Veg-tan `2–10 oz` | **closed** (`2026-11-23`, `OWNER`: Horween, Wickett & Craig, Tasman, WYNY; full & top grain only; mostly veg-tan + veg-retan; weight/temper per style) |
| 19 | Leather thickness tolerance accepted from supplier | `OWNER-INPUTS.md` §3.1 | `interview` | `±0.5 oz` (`±0.2 mm`) | **closed** (`2026-11-23`, `OWNER`: `±0.5 oz` / `±0.2 mm` split; `±1.0 oz` / `±0.4 mm` full-weight unsplit) |
| 20 | Wallet slot widths, pocket depths, turn allowances | `OWNER-INPUTS.md` §3.1a; `REFERENCE-SPECS.md` §3.1, §8 | `interview` | ID-1 card & US banknote | **closed** (`2026-11-23`, `OWNER`: all three — standard turned-edge bifold, minimalist slim raw-edge, custom parameterized) |
| 21 | Watch strap hole pitch, hole count, taper profile, padding height | `OWNER-INPUTS.md` §3.1a; `REFERENCE-SPECS.md` §3.2 | `interview` | `115/75 mm`, `20/18`–`20/16` | **closed** (`2026-11-23`, `OWNER`: both standard dress & heavy/tool strap profiles) |
| 22 | Golden projects confirmation / replacement (`LG-1`–`5`, `MG-1`–`5`, `HG-1`–`3`) | `OWNER-INPUTS.md` §5, §8 #5 | `interview` | 13 proposed golden projects | **closed** (`2026-11-23`, `OWNER`: all 13 confirmed as written) |
| 23 | Purchased standards inventory (which NIHS/AFNOR/ISO docs owner holds) | `OWNER-INPUTS.md` §4 | `interview` | None confirmed held | **closed** (`2026-11-23`, `OWNER`: none purchased yet; links & NIHS email draft prepared) |
| 24 | Owner's own DXF, SVG, STEP, STL file list for `X-11` import corpus | `OWNER-INPUTS.md` §6 | `interview` | None listed yet | **open** (`TODO-OWNER`, asked 2026-11-23; not cataloged yet — owner to supply local list later) |
| 25 | Patternmaker's shrinkage for C83600, C85700, C95400, C87300 (CDA) + stainless, sterling, pewter, zinc | `OWNER-INPUTS.md` §3.5; `REFERENCE-SPECS.md` §6 | `research` | Copper `×1.0156`; stainless `×1.0215`; sterling `×1.030`; pewter `×1.0045`; zinc `×1.0115` | **closed** (`2026-11-23`, `REFERENCE` rows added; `C87300` CDA page lacks casting row -> `Unverified — needs spike`) |
| 26 | NIHS 20-02 vs NIHSG 20-30 direct PDF verification (`fhs.swiss`) & email draft to `nihs@fhs.swiss` | `OWNER-INPUTS.md` §4, §8 #1 | `research` | `NIHSG 20-30` (2022, 5 pp., CHF 42 ex-VAT) | **partially closed** (`2026-11-23`: PDF URL returned HTTP 404; catalog details recorded, unsent email drafted in §4; NIHS 20-02 status stays `Unverified — needs spike` pending owner email) |
| 27 | Licences for openmovement OM10 and Marco Lang Zweigesicht-1 files | `OWNER-INPUTS.md` §6, §8 #7 | `research` | OM10 `CC BY-SA 3.0`; Marco Lang free download | **partially closed** (`2026-11-23`: OM10 confirmed `CC BY-SA 3.0`; Marco Lang freely downloadable w/ zero-warranty, exact SPDX clause `Unverified — needs spike`) |
| 28 | Confirm `STANDARD` values in `REFERENCE-SPECS.md` §3.1 (ISO/IEC 7810 ID-1 card & US banknote size) | `REFERENCE-SPECS.md` §3.1 | `research` | `85.60 × 53.98 × 0.76 mm`; `6.14 × 2.61 in` | **closed** (`2026-11-23`, verified with tolerances & citations) |
| 29 | Watch-class machine envelopes (jig-borer-accuracy mills, Swiss-type lathes) | `REFERENCE-SPECS.md` §4.3 | `research` | Kern, Willemin-Macodel, Fehlmann, Tornos, Citizen, Star, Schaublin | **closed** (`2026-11-23`, 7 reference machine lines added) |
| 30 | Published construction, dimensions & tolerances for wallets, gusseted bags, molded holsters | `REFERENCE-SPECS.md` §3.3–§3.5 | `research` | 13 respected makers cited | **closed** (`2026-11-23`, added to belt depth in `REFERENCE-SPECS.md` §3.3–§3.5) |
| 31 | Measured laser kerf table (per machine, material, thickness, power/speed) | `OWNER-INPUTS.md` §3.4, §8 #3; `REFERENCE-SPECS.md` §5, §8 | `measure` | `0.14 mm` CO2 laser leather default | **open** (owner shop test — protocol in `MEASUREMENT-KIT.md` Test 1) |
| 32 | Total casting scale factor per alloy (resin print -> investment -> finished metal) | `OWNER-INPUTS.md` §3.5, §8 #3; `REFERENCE-SPECS.md` §6, §8 | `measure` | Copper `×1.0156`; stainless `×1.0215`; sterling `×1.030`; pewter `×1.0045`; zinc `×1.0115` | **open** (owner shop test — protocol in `MEASUREMENT-KIT.md` Test 2) |
| 33 | Leather stretch along and across the backbone (% under working load) | `OWNER-INPUTS.md` §3.1 | `measure` | ADR 006 flatten presets | **open** (owner shop test — protocol in `MEASUREMENT-KIT.md` Test 3) |
| 34 | Wet-molding stretch limit for molded goods | `OWNER-INPUTS.md` §3.1 | `measure` | Unmeasured on owner hides | **open** (owner shop test — protocol in `MEASUREMENT-KIT.md` Test 4) |

---

## Summary Counts (2026-11-23)

| Class | Total | Closed | Partially Closed | Open |
| :--- | :---: | :---: | :---: | :---: |
| `machine` | 2 | 1 | 0 | 1 |
| `interview` | 22 | 14 | 4 | 4 |
| `research` | 6 | 4 | 2 | 0 |
| `measure` | 4 | 0 | 0 | 4 |
| **Total** | **34** | **19** | **6** | **9** |
