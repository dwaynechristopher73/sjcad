# SJ Cad — Owner Inputs, Golden Projects & Reference Specimens

> Facts about the owner's shop, products and priorities that no agent can derive. `@planner` reads this with `NORTH-STAR.md` before sequencing work. `NORTH-STAR.md` stays the charter; where this file exposes a conflict with it, the conflict is listed in §8 for the owner to decide.

- **Prepared:** 2026-11-23 by Claude (Anthropic) as an outside reviewer, from the owner's answers and public sources (§9). Companion to `docs/research/R6-competitive-benchmarks-and-parity-targets.md`.
- **Maintained by:** the owner. Agents may propose edits in a PR; they do not fill `TODO-OWNER` fields with guesses.
- **Defaults:** where a field below is `TODO-OWNER`, `REFERENCE-SPECS.md` gives a published figure from a leading manufacturer to design against until the owner supplies the real value. An `OWNER` value always wins.

| Tag | Meaning |
| :--- | :--- |
| `OWNER` | Stated by the owner. Authoritative. |
| `WEB` | Taken from a public source listed in §9. |
| `PROPOSED` | Reviewer's proposal. Owner confirms or edits. |
| `TODO-OWNER` | Blank only the owner can fill. Until filled, treat as unknown. |

---

## 1. Vertical ranking (`OWNER`, 2026-11-23)

| Rank | Vertical | Why this order | Planning consequence |
| :---: | :--- | :--- | :--- |
| 1 | Leather | SolidWorks and Fusion have no native leather tools (R6 §2.2), so SJ Cad can lead here soonest | Leather golden projects (§5.1) are the first end-to-end acceptance tests. Sketch gaps `G-01` and parameters `G-02` (R6 §2.3) block them and move up. |
| 2 | Industrial machinery | Direct SolidWorks comparison | Follows leather |
| 3 | Horology | Hardest precision target | Starts with a case and one gear pair (§5.3), not a full movement |

---

## 2. Shop and machine inventory

"Own or buying within about 6 months" is the owner's answer for four machine classes; exact models are still needed because posts, envelopes and export dialects depend on them. Until a model is named, SJ Cad targets the class envelopes in `REFERENCE-SPECS.md` §4.

| Machine | Status | Make / model | Controller / software | Work envelope | What SJ Cad must output for it |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Knee mill, Bridgeport-type, mist coolant | `OWNER`: in use, manual | `TODO-OWNER` (asked 2026-11-23; Bridgeport Series I class) | `OWNER` (2026-11-23): Manual **with 2- or 3-axis DRO** | `OWNER` (2026-11-23): Bridgeport Series I class (`9 × 42 in` table, `~30 × 12 × 16 in` X/Y/Z travel) | Operation sheet with a hole-coordinate table from a chosen datum (§7 `OR-04`). No G-code. |
| Laser cutter | `OWNER`: own or buying | `TODO-OWNER` (asked 2026-11-23; target Trotec Speedy 400 class until finalized) | `TODO-OWNER` (asked 2026-11-23; target LightBurn default) | `TODO-OWNER` (asked 2026-11-23; target `1016 × 610 mm` class default) | 1:1 SVG and DXF with operation layers and measured kerf (§3.4) |
| Clicker press and dies | `OWNER` (2026-11-23): in use | `OWNER` (2026-11-23): **20-ton** (unknown make) and **Herman Schwabe 40-ton** | Die maker: `TODO-OWNER` (asked 2026-11-23); `OWNER` (2026-11-23) target standard steel-rule die DXF (`R12/AC1015`, closed polylines/arcs, `0` kerf, `1:1`) | Bed sizes `TODO-OWNER` (asked 2026-11-23) | Die-maker DXF: closed contours, zero kerf (§7 `OR-02`) |
| CNC mill or router | `OWNER`: own or buying | `TODO-OWNER` (asked 2026-11-23; target Haas Mini Mill / Tormach 1100MX class until finalized) | `TODO-OWNER` (asked 2026-11-23; target Haas / PathPilot LinuxCNC defaults) | `TODO-OWNER` (asked 2026-11-23; target `406 × 356 × 381 mm` / `457 × 279 × 413 mm` class) | G-code for that one controller first |
| Resin (DLP) 3D printer | `OWNER`: own or buying; resin patterns are used for casting | `TODO-OWNER` (asked 2026-11-23; target Formlabs Form 4 / Elegoo Saturn 4 Ultra class until finalized) | `TODO-OWNER` (asked 2026-11-23; target PreForm / Chitubox / Lychee defaults) | `TODO-OWNER` (asked 2026-11-23; target `200 × 125 × 210 mm`, `19–50 µm` XY class) | STL / 3MF with shrink scale (§7 `OR-03`) |
| Leather sewing machine | `OWNER`: Cobra, belts are machine stitched | `OWNER` (2026-11-23): **Cobra Class 4** (cylinder arm) | — | See note (`3–22 spi`, up to `7/8 in` leather) | Stitch lines by stitches per inch (§7 `OR-01`) |
| Casting | `OWNER`: in-house, brass and stainless hardware first | — | — | `OWNER` (2026-11-23): Perforated investment flasks (`2.5 × 4 in`, `3 × 5 in`, `4 × 6 in`) | Pattern models with draft and shrink (§7 `OR-03`) |

Note `WEB`: if the sewing machine is a Cobra Class 4, the published range is 3 to 22 stitches per inch on leather from 6 oz up to 7/8 in (2.4 to 22.2 mm).

---

## 3. Materials

### 3.1 Leather thickness (`WEB`)

Rule: 1 oz = 1/64 in, about 0.4 mm. Hides vary across their area, so suppliers quote a range.

| Weight (oz) | Thickness (mm) | Typical use |
| :--- | :--- | :--- |
| 2–3 | 0.8–1.2 | Wallet interiors, watch straps |
| 3–4 | 1.2–1.6 | Wallet exteriors, small bags |
| 5–6 | 2.0–2.4 | Medium belts |
| 7–8 | 2.8–3.2 | Heavy belts, holsters |
| 8–9 | 3.2–3.6 | Sheaths, saddlery |
| 9–10 | 3.6–4.0 | Heavy straps |

| Per-leather field | Value |
| :--- | :--- |
| Leathers in use (tannage, temper, weight) | `OWNER` (2026-11-23): **Horween Leathers, Wickett & Craig, Tasman, WYNY** — full grain and top grain only; primarily **vegetable-tanned (veg-tan)** plus **veg-retan**; weight and temper determined per belt/product style |
| Thickness tolerance accepted from supplier | `OWNER` (2026-11-23): `±0.5 oz` (`±0.2 mm`) for skived/split panels; `±1.0 oz` (`±0.4 mm`) for full-weight unsplit hides |
| Stretch along and across the backbone, % under working load | `TODO-OWNER` (measure via `MEASUREMENT-KIT.md`; feeds flatten presets, ADR 006) |
| Wet-molding stretch limit for molded goods | `TODO-OWNER` (measure via `MEASUREMENT-KIT.md`) |

### 3.1a Small Leather Goods & Watch Straps (`OWNER`, 2026-11-23)

| Product family | Owner standard (`OWNER`, 2026-11-23) |
| :--- | :--- |
| Wallets (slots, pockets, turn allowances) | Parameterized across **three styles**: (1) standard bifold around ISO/IEC 7810 ID-1 card & US banknote (`~98–102 mm` slot width w/ stitch margin, `45–50 mm` T-slot reveal, `3–4 mm` seam allowance, `5–6 mm` turned-edge allowance), (2) minimalist slim raw-edge (`~92–95 mm` outer width, burnished edges, no turned edges), and (3) custom maker-defined slot/pocket/turn parameters |
| Watch straps (holes, taper, padding) | Parameterized across **both styles**: (1) standard (`115/75 mm`, `20/18` or `20/16` taper, `6–7` holes at `6.0–7.0 mm` pitch, `2.0 mm` round or `2 × 3 mm` oval, flat `2.5–3.0 mm` or padded `4.0–4.5 mm` tapering to `2.2–2.5 mm`), and (2) heavy/tool (`4.0 mm` unpadded or `5.0 mm` padded, `7` holes at `6.5 mm` pitch, `22/20` or `20/20` taper) |

### 3.2 Belt line (`OWNER`) and sizing convention (`WEB`)

| Item | Value |
| :--- | :--- |
| Widths | 30, 35, 40 mm and 1 in, 1.25 in, 1.5 in (25.4, 31.75, 38.1 mm) |
| Construction | Machine stitched; double-layer full grain; option with thin stainless core |
| Size definition (common convention) | Length from the buckle fold to the centre hole |
| Hole count and pitch | `OWNER` (2026-11-23): Parameter-driven — **5 holes at 1 in (25.4 mm) US / 2.5 cm (25.0 mm) EU** (dress) **AND 7 holes at 3/4 in (19.05 mm)** (heavy/gun) |
| Hole diameter and shape | `OWNER` (2026-11-23): All three stocked & selectable — oval/teardrop (`5 × 3.5 mm` or `3/16 × 1/4 in`), round `3/16 in` (`~4.8 mm`), and round `5/32 in` (`~4.0 mm`) |
| Tip length past the centre hole; tip shape | `OWNER` (2026-11-23): `5.5 in` (`139.7 mm`) US / `150 mm` EU; **all three shapes** (English point, round/half-circle, trapezoid/blunt-tapered) **plus custom/extensible tip profiles** for upcoming styles |
| Buckle-fold allowance `F` | `OWNER` (2026-11-23): `2.0 in` (`50.8 mm`) US / `50 mm` EU default, parameterized per stocked buckle (rivet / Chicago screw / stitched tab); SKU-specific buckle fold table `TODO-OWNER` (asked 2026-11-23) |
| Keeper positions | `OWNER` (2026-11-23): All three styles supported & parameterized — fixed keeper stitched inside fold (`~15–20 mm`), fixed keeper between twin Chicago screws/rivets (`~25–30 mm`), floating-only, plus custom R&D positions |
| Stitch-line edge margin | `OWNER` (2026-11-23): Parameterized — `3.0–3.5 mm` (`~1/8 in`) for dress belts, `4.0–4.5 mm` (`~5/32–3/16 in`) for heavy/gun belts |
| Full size run | US 26–60 in and EU 70–130 cm, tabulated in `REFERENCE-SPECS.md` §1.2 |

### 3.3 Stitching

| Machine stitch (spi) | Pitch (mm) = 25.4 / spi |
| :---: | :---: |
| 5 | 5.080 |
| 6 | 4.233 |
| 7 | 3.629 |
| 8 | 3.175 |
| 9 | 2.822 |
| 10 | 2.540 |

Hand pricking-iron pitches already locked in ADR 006: 2.7, 3.0, 3.38, 3.85, 4.0, 5.0 mm. Owner's standard machine spi per product (`OWNER`, 2026-11-23): supports both `REFERENCE-SPECS.md` §2.1 baseline (`5–6 spi` belts/straps/holsters `#207/#277`, `6–7 spi` thin wallets, `8–9 spi` watch straps `#69`) **and** stepped range (`4–5 spi` heavy belts/holsters `#277/#346`, `6–7 spi` dress belts, `7–8 spi` wallets, `9–10 spi` watch straps), plus custom SPI per product style. Belt edge margin: `3.0–3.5 mm` (dress) / `4.0–4.5 mm` (heavy/gun) (`OWNER`, 2026-11-23).

### 3.4 Kerf (`TODO-OWNER` measured; ranges `WEB`)

Published ranges are for metal: about 0.1 to 0.2 mm on sheet metal generally, and about 0.10 to 0.25 mm for fiber lasers on thin sheet. For leather, one published study reports about 0.14 mm with a CO2 laser on 1.4 mm hide (`REFERENCE-SPECS.md` §5). Use that as the default and replace it with a measurement.

Coupon method: cut one 50.00 mm square and one 50.00 mm square hole with zero compensation. Kerf = (hole size − part size) / 2. Repeat per material and thickness.

| Machine | Material and thickness | Power / speed | Measured kerf (mm) | Date |
| :--- | :--- | :--- | :--- | :--- |
| `TODO-OWNER` | | | | |

### 3.5 Metals

Casting alloys (`OWNER`): silicon bronze C65500, leaded red brass C83600, casting brass C85700, aluminum bronze C95400, sterling silver, pewter / britannia, zinc alloys, with stainless hardware planned.

| Shrinkage reference (`WEB`) | Value |
| :--- | :--- |
| Pattern contraction allowance, all metals | Typically 0.6% to 2.5% |
| Brass | About 1.30% to 1.55% |
| Bronze | About 1.05% to 2.10%, alloy-dependent |
| Total scale factor per alloy for the owner's process (resin print -> investment -> metal) | `TODO-OWNER` (measure on a test bar; this is the number SJ Cad applies). Defaults: `REFERENCE-SPECS.md` §6 |

Watch-movement materials (`WEB`): plates, bridges and wheels are traditionally brass or nickel silver; nickel silver is a copper-nickel-zinc alloy (roughly 60–65% Cu, 10–20% Ni, 15–25% Zn), and watch-industry stock grades include CuNi12Zn24 (CW403J) and CuNi18Zn20 (CW409J). Brass wheels run against steel pinions. Densities already recorded in R3 stay the source for mass properties.

### 3.6 Jewels (`WEB`)

Friction-jewel practice: the hole is reamed 0.01 mm smaller than the jewel's outside diameter. Use this as the default press-fit interference until a per-diameter table is obtained (R3 spike 4).

---

## 4. Standards status

| Standard | Needed for | What was found (2026-11-23) | Action |
| :--- | :--- | :--- | :--- |
| **NIHS 20-02** (cited in `NORTH-STAR.md`, R3, ADR 007, roadmap `M6.1`) | Watch wheel and pinion profiles | Checked 2026-11-23: `https://www.fhs.swiss/file/34/normes_disponibles.pdf` returned **HTTP 404** (`Page introuvable`), so the PDF could not be read directly by eye. Indexed FH catalog (`fhs.swiss`) lists **NIHSG 20-30** (`NIHSG_20-30_fr`, *Engrenages – Dimensions des dentures à profils ogivaux*, 2022, 5 pp., CHF 42.00 ex-VAT), while SNV/Switec cross-lists `SNG 282030` (ogival gear dimensions) and `SNG 282231` (escape pinion terminology). Exact withdrawn/superseded status of **NIHS 20-02** (`SN 282 002`) remains `Unverified — needs spike`. | Owner sends draft email below to `nihs@fhs.swiss` (NOT sent by agent) and acquires `NIHSG 20-30` / confirmed successor before `M6.1`. `@planner` re-points the R3 spike if superseded. See §8. |
| NF S80-525, S80-526, S80-541 (AFNOR, 1995, current) | Corrected cycloidal toothing for horology | Listed as current by AFNOR | Alternative normative source if NIHS cannot supply |
| NF S80-566, S80-501, S80-505 (AFNOR) | Involute toothing, preferred modules, toothing for gear trains | Listed as current | Optional |
| NIHS 94-10 (= ISO 1112) | Functional and non-functional jewels | 4 pages; definitions, not press-fit values | Use §3.6 for fits |
| NIHS 04-01, 04-03, 04-04 | ISO tolerances and fits; radial and axial fits | In FH list (04-04 is 2 pages) | Buy 04-04 for endshake and sideshake |
| NIHS 06-10 | Miniature threads S NIHS, profile and tolerances | In FH list, 17 pages | Buy before modeling watch screws |
| NIHS 07-02 | Watch-industry technical drawing | In FH list, 56 pages | Later |
| ISO 286-1 / -2, ISO 53, ISO 10791-7:2020 | Fits, involute rack, 5-axis test pieces | Sold by ISO and national bodies | Buy when `M6.2` / `M7.2` start |

Price guide `WEB`: the Swiss standards shop lists small NIHS documents at about CHF 35 to 42 each (e.g., `NIHSG 20-30` CHF 42.00 ex-VAT).

Rule: licensed standard text and tables are never committed. Commit only parameters the licence allows, each with its citation. Ownership of each purchased standard (`OWNER`, 2026-11-23): **none purchased yet** (purchase links: `https://connect.snv.ch/en/ics/horology`, `https://www.boutique.afnor.org`, `https://www.iso.org`).

#### Draft Email to FH Standardization (`nihs@fhs.swiss`) — *DRAFT ONLY, NOT SENT*

```text
To: nihs@fhs.swiss
Subject: Status of NIHS 20-02 (watch wheel and pinion tooth profiles) & current NIHS catalog

Dear FH Standardization Team,

I am preparing to purchase the current Swiss watchmaking gear-tooth profile standards for mechanical horology CAD development.

1. Could you confirm whether NIHS 20-02 (watch wheel and pinion tooth profiles / SN 282 002) has been withdrawn or superseded, and if so, which current NIHS / NIHSG / SNG document(s) replace it (for example NIHSG 20-30 / SNG 282030)?
2. Could you share the current URL for the full list of available NIHS standards (the previous link fhs.swiss/file/34/normes_disponibles.pdf currently returns 404) and the ordering link for the active gear-tooth profile standard(s)?

Thank you very much for your assistance.

Best regards,
[Owner Name]
```

---

## 5. Golden projects (`OWNER`, confirmed 2026-11-23)

A golden project is a real product designed in SJ Cad from a blank document to shop files, then made and measured. A vertical is not "world-class" until its golden projects pass. All 13 golden projects below (`LG-1`–`5`, `MG-1`–`5`, `HG-1`–`3`) were confirmed as written by the owner on 2026-11-23 (`OWNER`).

### 5.1 Leather (flagship)

| ID | Product | What it proves | Blocks on | R6 metrics |
| :--- | :--- | :--- | :--- | :--- |
| `LG-1` | Belt family (`OWNER` widths, §3.2): one parametric model drives every width and size | Parameters, stitch line by spi, hole pattern, laser and die output, strip nesting along the backbone | `G-01`, `G-02` | `L-01`, `L-03`, `X-06`, `X-07`, `X-08` |
| `LG-2` | Bifold or card wallet, 4–6 panels | Multi-panel pattern, seam allowance, stitch-hole pairing between panels | `G-01` | `L-01`, `L-02`, `L-05` |
| `LG-3` | Gusseted bag or dopp kit | Gusset builder, 3D-to-2D unroll, hardware placement | `M4.1`–`M4.3` | `U-03`, `L-05` |
| `LG-4` | Molded holster or sheath over a blank | Double-curved flatten with stretch bias; the hardest leather case | `M4.2` | `U-04`, `U-05`, `U-06` |
| `LG-5` | Watch strap, 20 / 22 mm lug | Small radii, skive zones; links to §5.3 | `M4.3` | `L-01`, `L-02` |

### 5.2 Industrial machinery

| ID | Product | What it proves | Blocks on | R6 metrics |
| :--- | :--- | :--- | :--- | :--- |
| `MG-1` | Sheet-metal hopper: four trapezoid walls, flanges, bolt pattern | Sheet-metal flat patterns, bend allowance, DXF for cutting | `M5.3` | `U-07`, `X-06` |
| `MG-2` | Two-stage gear reducer with shafts, keys, bearings, fasteners | Mates, fits (H7/g6), BOM, interference, vendor STEP import | `M5.1`–`M5.2`, `G-05`, `G-07` | `A-01`, `A-05`, `A-07`, `H-05` |
| `MG-3` | Fixture plate for the knee mill | Hole/thread features and the manual-mill operation sheet (§7 `OR-04`) | `G-03` | `F-01` |
| `MG-4` | Cast hardware: a belt buckle from model to pattern | Draft, shrink scale, STL for the resin printer; ties leather to the foundry | `G-03`, `G-05` | `X-10` |
| `MG-5` | Import benchmark: Voron 2.4 printer assembly (§6) | Large-assembly import, frame rate, memory at the 500-part target | `M5.1` | `A-03`, `P-10`, `P-12`, `X-05` |

### 5.3 Horology (`OWNER`: case and gear pair first)

| ID | Product | What it proves | Blocks on | R6 metrics |
| :--- | :--- | :--- | :--- | :--- |
| `HG-1` | Watch case: middle, bezel, caseback, lugs | Revolve, patterns, threads, cast-pattern output | `G-03`, `G-05` | `K-01`, `X-10` |
| `HG-2` | One wheel-and-pinion pair with arbors and jewel seats | Gear generators, micro-scale validity, interference over a mesh cycle | `M6.1` | `H-01`, `H-03`, `H-06` |
| `HG-3` (later) | Full hand-wound movement in the 6497 class | Whole-movement assembly and kinematics | `M6.1`–`M6.3` | `A-08`, `H-04` |

Reference envelope for `HG-3` (`WEB`, ETA 6497-1): 16½ lignes, diameter 36.60 mm, height 4.50 mm, 17 jewels, 18,000 A/h, 46 h running time. It is the movement most used for teaching in watchmaking schools, which makes it the best-documented layout. It is a proprietary ETA design: use the published envelope and part list as a yardstick, and do not copy its drawings.

---

## 6. Reference specimens and test files

Third-party files are downloaded at test time by pinned version and are never committed.

| Specimen | What it is | Terms | SJ Cad use |
| :--- | :--- | :--- | :--- |
| openmovement OM10 | Mechanical watch movement published as open source by a Swiss non-profit; STEP files downloadable free after sign-up | **`CC BY-SA 3.0`** (`Creative Commons Attribution-ShareAlike 3.0 Unported`) per `https://openmovement.org/general-conditions/` (retrieved 2026-11-23); mandatory *ébauche* marking rules (engrave OM calibre number in balance area + manufacturer's own name/stamp), zero warranty; certain 2D/3D data may carry separate commercial purchase terms | STEP import, movement assembly, interference; closest thing to a public `HG-3` (download locally via owner account; never commit) |
| Marco Lang Zweigesicht-1 | Independent watchmaker's movement (`Caliber ML01`) and constructions released as editable `*.stp`, `*.stl`, `*.par`, `*.asm` | Freely downloadable on `https://www.marcolangwatches.com/cad/` (retrieved 2026-11-23) with zero-warranty disclaimer for education/serviceability; **no explicit SPDX/Creative Commons license text verified on page** (`Unverified — needs spike` for redistribution/CI automation; safe for manual local owner test) | Second movement import case (never commit) |
| ETA 6497-1 technical communication | Public PDF: dimensions and parts list | Proprietary; reference only | Envelope and part-count yardstick |
| Voron 2.4 | Complete CoreXY 3D-printer design: CAD, bill of materials, manuals, on GitHub | GPLv3 | `MG-5`. Record the part count on first import |
| NIST CTC / FTC / STC | STEP conformance models | See R6 §5.1 | `X-03` |
| Fusion 360 Gallery, ABC | Modeling sequences; B-Rep corpus | See R6 §5.1 | `F-02`, `X-05` |
| Owner's own files | Belt and wallet DXF/SVG patterns, die-maker DXFs, vendor STEP (buckles, snaps, bearings), STLs used for casting | Owner's | Import corpus for `X-11`. List: `TODO-OWNER` (asked 2026-11-23; not cataloged yet — owner will supply local list later, never committed to Git) |

---

## 7. Requirements these inputs add (for `@planner` to schedule or declare as gaps)

| ID | Requirement | Source | Not yet in | Suggested home |
| :--- | :--- | :--- | :--- | :--- |
| `OR-01` | Stitch lines defined by stitches per inch for machine sewing, alongside pricking-iron pitches | §2, §3.3 | ADR 006 lists hand pitches only | `M4.3` |
| `OR-02` | Clicker-die DXF: closed contours, zero kerf, die-maker's DXF version and layer rules | §2 | ADR 008 | `M3.2` / `M4.4`. Spec `Unverified — needs spike` with the owner's die maker |
| `OR-03` | STL / 3MF export with per-alloy shrink scale, plus draft analysis, for cast patterns | §2, §3.5 | Roadmap (R6 `G-05`) | `M3.3` extension |
| `OR-04` | Manual-mill operation sheet: hole table from a chosen datum, depths, tool list | §2 | ADR 008 setup sheet assumes CNC | `M3.3` / `M5.3` |
| `OR-05` | Parameter-driven product families (one belt model, all sizes) | §3.2 | Roadmap (R6 `G-02`) | Before `M4.3` |
| `OR-06` | Laminated construction: two leather layers and a core with per-layer offsets | §3.2 | ADR 006 | `M4.3` |
| `OR-07` | Kerf library keyed by machine + material + thickness, fed by §3.4 | §3.4 | ADR 008 has a single kerf value per export | `M3.2` |
| `OR-08` | First CNC post = the owner's actual controller; other dialects after | §2 | Roadmap `M7.3` lists eight at once | `M7.3` ordering |
| `OR-09` | Configurable belt feature library: dual dress (`5 @ 1 in / 2.5 cm`, `3.0–3.5 mm` margin) & heavy/gun (`7 @ 3/4 in`, `4.0–4.5 mm` margin) presets, 3 hole shapes (oval/teardrop, `3/16 in`, `5/32 in`), 3 tip shapes (English point, round, trapezoid) + custom tip profile, 3 keeper layouts + custom R&D positions | §3.2, §3.3 (`OWNER`, 2026-11-23) | ADR 006 / `M4.3` spec | `M4.3` (`LG-1`) |
| `OR-10` | Belt split-and-register / pass-through tiled SVG/DXF export for straps exceeding laser bed length (`> 1016 mm`, sizes `34–60` up to `1714.5 mm`) | §2, `REFERENCE-SPECS.md` §4.1 | ADR 008 | `M3.2` / `M4.3` |
| `OR-11` | Clicker-die DXF cutting-rule total length report (`mm`/`in`) + press-tonnage check against owner's `20-ton` and `40-ton` Herman Schwabe presses | §2 (`OWNER`, 2026-11-23), `REFERENCE-SPECS.md` §4.2 | ADR 008 | `M3.2` / `M4.4` |
| `OR-12` | Multi-style parameterized wallet (turned-edge bifold, minimalist raw-edge slim, custom) and watch-strap (standard dress `115/75 mm` & heavy/tool `4–5 mm`) templates | §3.1a (`OWNER`, 2026-11-23) | `M4.3` spec | `M4.3` (`LG-2`, `LG-5`) |
| `OR-13` | Hide material & tannage library (Horween, Wickett & Craig, Tasman, WYNY; veg-tan & veg-retan; `±0.2 mm` split / `±0.4 mm` unsplit tolerance bands) feeding flatten presets & gusset/seam clearances | §3.1 (`OWNER`, 2026-11-23) | ADR 006 | `M4.2` / `M4.3` |
| `OR-14` | Toggleable Universal Hover-Help system (`ON`/`OFF` header toggle + `F1`/`Shift+?`, persisted in `localStorage`, default `ON`): rich floating hover card (title, category, plain-English description, shortcut, workflow/shop tip) covering **100%** of buttons, ribbon tabs, menus, tools, PropertyManager controls, setup/calibration fields, customization controls, feature tree, timeline, and viewport actions — backed by zero-JS-bloat offline precached `/help-catalog.json` (`0 B` `P-18` JS) and a strict **100% automated Vitest + Playwright coverage CI gate** | `OWNER` (2026-11-28), `docs/research/OR-14-toggleable-hover-help-spec.md` | Wave 9 `v1.0.0-rc.1` UI | Wave 13 (`ADR 022` §1 registry lock) |
| `OR-15` | Offline Virtual Machine Accuracy & Preflight Verifier (no physical machine connected): independent file re-parse vs CAD diff, travel/kinematics/gouge/kerf/wall/overhang/tonnage/DRO checks across all 4 shop classes (Laser/Engraver, 3/4/5-Axis CNC, 3D Printer DLP/FDM/SLS, Clicker Die/Plotter/Manual DRO), deterministic Verification Certificate, 1:1 printable check overlay & 1-click Calibration Coupon generator (`docs/research/OR-15-offline-virtual-machine-accuracy-verifier-spec.md`) | Side-track (`OWNER`, 2026-11-28) | Unified offline machine preflight across `@sjcad/{interchange,cam,app}` | Wave 13 (`INSPECT -> Verify Machine`, `ADR 022` §1) |
| `OR-16` | Material-Driven Shrinkage, Expansion & Mold Sizing Advisor: full 9-family bidirectional library (shrinking metals/polymers/resins/ceramics, expanding plasters/investment/bismuth alloys, and zero-change stable stock), exact `S = 1/(1+δ)` isotropic/anisotropic & multi-stage chain math, automatic opt-in suggestions, plus BOTH non-destructive export-time scaling AND optional parametric `mold_compensation` feature in CAD tree with double-compensation guard (`docs/research/OR-16-material-shrinkage-expansion-and-mold-advisor-spec.md`) | Side-track (`OWNER`, 2026-11-28) | Bidirectional expansion + auto-advisor + parametric mold feature (supersedes shrink-only `OR-03`) | Wave 13 (`@sjcad/{kernel,interchange,app}`, `ADR 022` §1) |
| `OR-17` | **Embedded Leathercraft, Multi-Layer Physics, Belt Sizing & Stitch/Lace Domain Knowledge Engine:** Encode all 14 volumes of `docs/knowledge/{leather,stitching-and-lacing}/` directly into executable SJ Cad design software — ISO 15115/FTC hide & 10-domain technical liner/core physics, global `D1`–`D4` belt sizing & neutral-axis compensation, 2- & 3-layer `LeatherLayerStackV2` ($k_{\text{eff}}$, curved $\Delta L$, raised *bombé* $\Delta W$, drop-in liner negative ease), all 12 Leather DFM rules (`DFM-L01`..`DFM-L12`), typed `ThreadSpec`/`LaceSpec` (incl. 7 sizing systems & 316L stainless steel laces), all 11 lacing patterns + curvature compensation + Box-X/Quilting/Mystery Braid/Turk's Head, Mating-Seam Integer Parity (`N_A === N_B`), 3D Darboux sweeping, all 7 Stitch/Lace DFM rules (`DFM-ST-01`..`DFM-ST-07`), BOM/spiral lace-disc nesting, 8-layer CAM exports, and GPU-instanced 3D Studio visualization | Owner directive (`OWNER`, 2026-11-29) & `docs/knowledge/**` | ADR `022` (`docs/prompts/waves/wave-12/WAVE-12-MANIFEST.md`) | **Wave 12** (`@sjcad/{leather,interchange,app}`) |
| `OR-18` | Comprehensive Platform & Science Manual (`docs/manual/` + offline PWA `/manual.html`, `+0 B` `P-18`) documenting every platform feature, governing mathematical/physical derivations (`EQ-*` provenance ledger), physical troubleshooting playbooks, and executable CI Vitest calculation audit (`ADR 024`) | Owner (`2026-11-28`, side-track `feat/platform-science-manual`) | `USER-GUIDE.md` quickstart only | Cross-cutting (`ADR 024`, `ADR 022` §1; note `OR-17` reserved for Wave 12 Leather Knowledge Engine) |

---

## 8. Open items

| # | Item | Owner of the decision | Status / Impact |
| :---: | :--- | :--- | :--- |
| 1 | NIHS 20-02 status (`fhs.swiss/file/34/normes_disponibles.pdf` 404'd 2026-11-23; draft email ready in §4). If withdrawn, `NORTH-STAR.md` §1 names a standard that can no longer be bought — changing that wording needs an owner-approved ADR amendment. | Owner (send email in §4) | Post-M7 Shop Calibration (`M6.1`–`M6.3` shipped with pluggable `registerWatchGearProfileTable` + `ShopCalibrationProfileV1`; zero code edits needed once acquired) |
| 2 | Remaining machine makes, models, controllers and envelopes (§2): Cobra Class 4, Bridgeport Series I w/ DRO, 20-ton + Herman Schwabe 40-ton clickers, and casting flasks closed `2026-11-23`; laser, CNC mill, resin printer models, clicker bed sizes, and named die maker remain `TODO-OWNER` (class defaults confirmed) | Owner | Post-M7 Shop Calibration (`M3.2`, `M7.1`–`M7.3` shipped with `reference-default` Haas NGC / LinuxCNC defaults; drop in anytime via `ShopCalibrationProfileV1`) |
| 3 | Measured kerf table (§3.4), casting shrink factors (§3.5), leather stretch & wet-molding limit (§3.1), sheet-metal K-factor (Test 5), and CNC air-cut/coupon (Test 6) — test protocols ready in `docs/architecture/MEASUREMENT-KIT.md` (Tests 1–6) | Owner (shop tests) | Post-M7 Shop Calibration (`X-08`, `OR-03`, `M4.2`, `M5.3`, `M7.x` shipped on defaults; load measured shop values directly in `INSPECT -> Shop Calibration`) |
| 4 | Belt hole pitch, tip length, spi and edge margins (§3.2, §3.3) — **CLOSED (`OWNER`, 2026-11-23)**; only individual stocked-buckle fold table remains `TODO-OWNER` | Closed (per-buckle SKU table optional) | `LG-1` unblocked |
| 5 | Confirm or replace the golden projects (§5) — **CLOSED (`OWNER`, 2026-11-23: all 13 confirmed as written)** | Closed | Milestone acceptance unblocked |
| 6 | Benchmark desktop specification (below) — **CLOSED (`machine-reported`, 2026-11-23)** (`chrome://gpu` status block optional paste) | Closed | R6 group `P` unblocked |
| 7 | Licences for OM10 and Marco Lang files (§6) — OM10 confirmed **`CC BY-SA 3.0`** (`2026-11-23`); Marco Lang freely downloadable with zero-warranty disclaimer, exact SPDX/redistribution clause `Unverified — needs spike` | `@researcher` / Owner (for Marco Lang CI automation) | Import corpus |

Benchmark desktop (`OWNER (machine-reported, 2026-11-23)` via `fastfetch`, `lscpu`, `free -h`, `nvidia-smi`, `lspci`, `chromium --version`):

| Field | Value |
| :--- | :--- |
| CPU model, cores / threads | `AMD Ryzen 9 3950X 16-Core Processor` — 16 cores / 32 threads, boost up to 4.76 GHz (`OWNER (machine-reported, 2026-11-23)`) |
| RAM | `31.24 GiB` (`32 GB` nominal; `62.49 GiB` swap) (`OWNER (machine-reported, 2026-11-23)`) |
| GPU model and VRAM | `NVIDIA GeForce RTX 3060 Lite Hash Rate` (`GA106`), `12288 MiB` (`12 GiB`) VRAM, NVIDIA driver `615.78.08` (`OWNER (machine-reported, 2026-11-23)`) |
| Display resolution | `3840x2160 @ 60 Hz` (50", External) + `2560x1440 @ 60 Hz` (27", External) on `Omarchy 4.5.0-3` (`Linux 7.2.15-1-omarchy`, `Hyprland 0.56.2` Wayland) (`OWNER (machine-reported, 2026-11-23)`) |
| Browser and version | `Chromium 155.0.8059.84 Arch Linux` (`OWNER (machine-reported, 2026-11-23)`) |
| `chrome://gpu` Graphics Feature Status & GL renderer | `TODO-OWNER` — built-in webview blocked `chrome://gpu` (`ERR_DISALLOWED_URL`), and `glxinfo`/`vulkaninfo`/`eglinfo` are not installed on host; owner can optionally paste `chrome://gpu` WebGL/Vulkan status block from Chromium |

---

## 9. Sources (retrieved 2026-11-23)

| Topic | Source |
| :--- | :--- |
| FH list of available NIHS standards (Oct 2025) | https://www.fhs.swiss/file/34/normes_disponibles.pdf |
| AFNOR horology gear standards | https://www.boutique.afnor.org/en-gb/standard/nf-s80526/horology-corrected-cycloidal-toothing-gears-step-up-or-reducting-gears/fa037890/12104 |
| NIHS prices at the Swiss standards shop | https://connect.snv.ch/en/ics/horology |
| ETA 6497-1 technical communication | https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/1631 |
| 6497 as a teaching movement | https://www.watch-wiki.net/doku.php?id=al-435 |
| openmovement OM10 & license | https://openmovement.org/general-conditions/ ; https://hackaday.com/2025/06/03/open-source-watch-movement-really-ticks-all-the-boxes ; https://wemakeit.com/projects/open-source-watchmaking |
| Marco Lang open-source files | https://www.marcolangwatches.com/cad/ ; https://watchesbysjx.com/2023/09/marco-lang-open-source-movement.html |
| Voron 2.4 design and licence | https://github.com/VoronDesign/Voron-2 ; https://simplyprint.io/compatibility/voron |
| Leather weight and thickness | https://tandyleather.com/blogs/tandy-blog/leather-weight-thickness-chart ; https://weaverleathersupply.com/pages/leather-thickness |
| Belt sizing conventions | https://www.tannerbates.co.uk/blogs/knowledge-base/your-perfect-leather-belt-fit-a-simple-guide-to-measuring-belt-size ; https://smathersandbranson.com/products/redfish-belt |
| Cobra Class 4 specification | https://tandyleather.com/products/cobra-class-4-dream-machine |
| Laser kerf ranges | https://www.rapiddirect.com/blog/what-is-laser-cutting/ ; https://www.durmapress.com/laser-cutting-kerf/ |
| Casting contraction allowances | https://en.wikipedia.org/wiki/Pattern_(casting) ; https://casting-china.org/?p=7271 |
| Watch materials | https://horopedia.org/german-silver ; https://www.matthey.ch/cn/applications/watch-making |
| Friction-jewel reaming | https://boley.de/en/shop/1685.reamers/609525.reamers |
