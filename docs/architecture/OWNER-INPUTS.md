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
| Knee mill, Bridgeport-type, mist coolant | `OWNER`: in use, manual | `TODO-OWNER` | Manual; DRO? `TODO-OWNER` | `TODO-OWNER` | Operation sheet with a hole-coordinate table from a chosen datum (§7 `OR-04`). No G-code. |
| Laser cutter | `OWNER`: own or buying | `TODO-OWNER` | `TODO-OWNER` (LightBurn, RDWorks, other) | `TODO-OWNER` bed X x Y | 1:1 SVG and DXF with operation layers and measured kerf (§3.4) |
| Clicker press and dies | `OWNER`: own or buying | `TODO-OWNER` press tonnage, bed size | Die maker: `TODO-OWNER` | `TODO-OWNER` | Die-maker DXF: closed contours, zero kerf (§7 `OR-02`) |
| CNC mill or router | `OWNER`: own or buying | `TODO-OWNER` | `TODO-OWNER` (GRBL, LinuxCNC, Mach, Haas, Fanuc, other) | `TODO-OWNER` travel X/Y/Z, axis count, spindle rpm | G-code for that one controller first |
| Resin (DLP) 3D printer | `OWNER`: own or buying; resin patterns are used for casting | `TODO-OWNER` | `TODO-OWNER` slicer | `TODO-OWNER` build volume, XY pixel size, layer heights | STL / 3MF with shrink scale (§7 `OR-03`) |
| Leather sewing machine | `OWNER`: Cobra, belts are machine stitched | `TODO-OWNER` class | — | See note | Stitch lines by stitches per inch (§7 `OR-01`) |
| Casting | `OWNER`: in-house, brass and stainless hardware first | — | — | `TODO-OWNER` flask sizes | Pattern models with draft and shrink (§7 `OR-03`) |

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
| Leathers in use (tannage, temper, weight) | `TODO-OWNER` |
| Thickness tolerance accepted from supplier | `TODO-OWNER` |
| Stretch along and across the backbone, % under working load | `TODO-OWNER` (measure; feeds flatten presets, ADR 006) |
| Wet-molding stretch limit for molded goods | `TODO-OWNER` |

### 3.2 Belt line (`OWNER`) and sizing convention (`WEB`)

| Item | Value |
| :--- | :--- |
| Widths | 30, 35, 40 mm and 1 in, 1.25 in, 1.5 in (25.4, 31.75, 38.1 mm) |
| Construction | Machine stitched; double-layer full grain; option with thin stainless core |
| Size definition (common convention) | Length from the buckle fold to the centre hole |
| Hole count (common convention) | 5, sized to the centre hole |
| Hole pitch | 1 in is common; 3/4 in is also used. Owner's value: `TODO-OWNER`. Default: 5 holes at 1 in (`REFERENCE-SPECS.md` §1.2) |
| Tip length past the centre hole; buckle-fold allowance | `TODO-OWNER`. Defaults: 139.7 mm; 50.8 mm (`REFERENCE-SPECS.md` §1.2) |
| Keeper positions, hole diameter, edge margin | `TODO-OWNER` |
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

Hand pricking-iron pitches already locked in ADR 006: 2.7, 3.0, 3.38, 3.85, 4.0, 5.0 mm. Owner's standard spi per product and edge margin: `TODO-OWNER`. Defaults by product: `REFERENCE-SPECS.md` §2.1.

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
| **NIHS 20-02** (cited in `NORTH-STAR.md`, R3, ADR 007, roadmap `M6.1`) | Watch wheel and pinion profiles | Not present in FH's list of available NIHS standards valid from October 2025. The only gear document found there is **NIHSG 20-30**, "Engrenages – Dimensions des dentures à profils ogivaux" (2022, 5 pages, French). The list was read through an automated summary of the PDF, so confirm by eye. | Owner emails `nihs@fhs.swiss` to ask whether 20-02 is withdrawn or superseded, and buys NIHSG 20-30. `@planner` re-points the R3 spike. See §8. |
| NF S80-525, S80-526, S80-541 (AFNOR, 1995, current) | Corrected cycloidal toothing for horology | Listed as current by AFNOR | Alternative normative source if NIHS cannot supply |
| NF S80-566, S80-501, S80-505 (AFNOR) | Involute toothing, preferred modules, toothing for gear trains | Listed as current | Optional |
| NIHS 94-10 (= ISO 1112) | Functional and non-functional jewels | 4 pages; definitions, not press-fit values | Use §3.6 for fits |
| NIHS 04-01, 04-03, 04-04 | ISO tolerances and fits; radial and axial fits | In FH list (04-04 is 2 pages) | Buy 04-04 for endshake and sideshake |
| NIHS 06-10 | Miniature threads S NIHS, profile and tolerances | In FH list, 17 pages | Buy before modeling watch screws |
| NIHS 07-02 | Watch-industry technical drawing | In FH list, 56 pages | Later |
| ISO 286-1 / -2, ISO 53, ISO 10791-7:2020 | Fits, involute rack, 5-axis test pieces | Sold by ISO and national bodies | Buy when `M6.2` / `M7.2` start |

Price guide `WEB`: the Swiss standards shop lists small NIHS documents at about CHF 35 to 38 each.

Rule: licensed standard text and tables are never committed. Commit only parameters the licence allows, each with its citation. Ownership of each purchased standard: `TODO-OWNER`.

---

## 5. Golden projects

A golden project is a real product designed in SJ Cad from a blank document to shop files, then made and measured. A vertical is not "world-class" until its golden projects pass. All rows are `PROPOSED` from the owner's product lines unless tagged; the owner confirms or replaces them.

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
| openmovement OM10 | Mechanical watch movement published as open source by a Swiss non-profit; STEP files downloadable free after sign-up | Exact licence: confirm on openmovement.org (`Unverified — needs spike`) | STEP import, movement assembly, interference; closest thing to a public `HG-3` |
| Marco Lang Zweigesicht-1 | Independent watchmaker's movement and constructions released as editable STP files, plus STL | Confirm on marcolangwatches.com | Second movement import case |
| ETA 6497-1 technical communication | Public PDF: dimensions and parts list | Proprietary; reference only | Envelope and part-count yardstick |
| Voron 2.4 | Complete CoreXY 3D-printer design: CAD, bill of materials, manuals, on GitHub | GPLv3 | `MG-5`. Record the part count on first import |
| NIST CTC / FTC / STC | STEP conformance models | See R6 §5.1 | `X-03` |
| Fusion 360 Gallery, ABC | Modeling sequences; B-Rep corpus | See R6 §5.1 | `F-02`, `X-05` |
| Owner's own files | Belt and wallet DXF/SVG patterns, die-maker DXFs, vendor STEP (buckles, snaps, bearings), STLs used for casting | Owner's | Import corpus for `X-11`. List: `TODO-OWNER` |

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

---

## 8. Open items

| # | Item | Owner of the decision | Blocks |
| :---: | :--- | :--- | :--- |
| 1 | NIHS 20-02 status. If withdrawn, `NORTH-STAR.md` §1 names a standard that can no longer be bought. Changing that wording needs an owner-approved ADR amendment. | Owner | `M6.1` |
| 2 | Machine makes, models, controllers and envelopes (§2) | Owner | `M3.2`, `M7.x` ordering |
| 3 | Measured kerf table (§3.4) and shrink factors (§3.5) | Owner | `X-08`, `OR-03` |
| 4 | Belt hole pitch, tip length, spi and edge margins (§3.2, §3.3) | Owner | `LG-1` |
| 5 | Confirm or replace the golden projects (§5) | Owner | Milestone acceptance |
| 6 | Benchmark desktop specification (below) | Owner | R6 group `P` |
| 7 | Licences for OM10 and Marco Lang files (§6) | `@researcher` spike | Import corpus |

Benchmark desktop (`TODO-OWNER`). Paste the output of `fastfetch` (or `inxi -Fxz`) and the "Graphics Feature Status" block from `chrome://gpu`:

| Field | Value |
| :--- | :--- |
| CPU model, cores / threads | |
| RAM | |
| GPU model and VRAM | |
| Display resolution | |
| Browser and version | |

---

## 9. Sources (retrieved 2026-11-23)

| Topic | Source |
| :--- | :--- |
| FH list of available NIHS standards (Oct 2025) | https://www.fhs.swiss/file/34/normes_disponibles.pdf |
| AFNOR horology gear standards | https://www.boutique.afnor.org/en-gb/standard/nf-s80526/horology-corrected-cycloidal-toothing-gears-step-up-or-reducting-gears/fa037890/12104 |
| NIHS prices at the Swiss standards shop | https://connect.snv.ch/en/ics/horology |
| ETA 6497-1 technical communication | https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/1631 |
| 6497 as a teaching movement | https://www.watch-wiki.net/doku.php?id=al-435 |
| openmovement OM10 | https://hackaday.com/2025/06/03/open-source-watch-movement-really-ticks-all-the-boxes ; https://wemakeit.com/projects/open-source-watchmaking |
| Marco Lang open-source files | https://watchesbysjx.com/2023/09/marco-lang-open-source-movement.html |
| Voron 2.4 design and licence | https://github.com/VoronDesign/Voron-2 ; https://simplyprint.io/compatibility/voron |
| Leather weight and thickness | https://tandyleather.com/blogs/tandy-blog/leather-weight-thickness-chart ; https://weaverleathersupply.com/pages/leather-thickness |
| Belt sizing conventions | https://www.tannerbates.co.uk/blogs/knowledge-base/your-perfect-leather-belt-fit-a-simple-guide-to-measuring-belt-size ; https://smathersandbranson.com/products/redfish-belt |
| Cobra Class 4 specification | https://tandyleather.com/products/cobra-class-4-dream-machine |
| Laser kerf ranges | https://www.rapiddirect.com/blog/what-is-laser-cutting/ ; https://www.durmapress.com/laser-cutting-kerf/ |
| Casting contraction allowances | https://en.wikipedia.org/wiki/Pattern_(casting) ; https://casting-china.org/?p=7271 |
| Watch materials | https://horopedia.org/german-silver ; https://www.matthey.ch/cn/applications/watch-making |
| Friction-jewel reaming | https://boley.de/en/shop/1685.reamers/609525.reamers |
