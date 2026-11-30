# SJ Cad — Master Leathercraft, Belt Sizing & Multi-Layer CAD Knowledge Base

> **Mission:** Serve as the authoritative material-science, bench-craftsmanship, belt-sizing, multi-layer lamination, and mathematical CAD/CAM reference powering **`@sjcad/leather`**, **`@sjcad/interchange`**, and **`@sjcad/app` (Leather Studio)** — bridging 19th-century English Saddlery & French *Haute Maroquinerie* with sub-millimeter parametric 3D/2D CAD and real shop machinery (**Cobra Class 4**, **20T / 40T Clicker Presses**, **CO₂ Laser Cutter**, **Bell Skiver**, and **In-House Brass/Bronze Foundry**).

---

## Knowledge Base Volume Directory (8 Volumes)

### Part I — Material Science, Bench Craft, Belt Sizing & Glossary (Volumes 1–4)

| Vol. | Document | Domain Scope | Primary SJ Cad Modules Fed |
| :---: | :--- | :--- | :--- |
| **1** | [**Leather Terminology & Material Science**](./01-leather-terminology.md) | Biological hide anatomy, ISO 15115 / FTC 16 CFR Part 24 grain grades, bovine/equine/exotic cut maps, `0°` backbone law, tanning chemistry, `oz`/`mm`/tolerance bands, temper, defects, and global benchmark tanneries. | `hide-library.ts`, `unroll/hide-flatten-preset.ts`, `nesting/nester.ts` (`OR-13`, `L-04`) |
| **2** | [**Leathercraft Terminology, Tools, Stitching & Hardware**](./02-leathercraft-terminology.md) | Multilingual Rosetta Stone (EN/FR/JP), pattern cutting, clicker press tonnage (`20T`/`40T`), CO₂ laser kerf & tiling, splitting/skiving/edge pipelines, hand *point sellier* & **Cobra Class 4** (System `794`, SPI/Tex/needles), molding/tooling, adhesives, hardware & metallurgy. | `stitch-line.ts`, `skiving-and-hardware.ts`, `seam-allowance.ts`, `gusset-builder.ts`, `buckle-3d-builder.ts` (`OR-01`, `OR-02`, `OR-07`, `OR-10`, `OR-11`) |
| **3** | [**Complete Leather Belt Sizing, Geometry & Global Standards**](./03-belt-sizing-and-sizes.md) | Complete belt anatomy, the 4 industry measurement datums, exact parametric equations (`L = F + S + T`), neutral-axis thickness & stretch compensation, Men's/Women's/Youth/Big & Tall global conversion matrices (US/EU/UK/JP/Alpha), specialty belt systems (IWB/OWB gun, Sam Browne, Ranger, H-buckle, ratchet, contoured), and customer/bench/CAD SOPs. | `belt-template.ts`, `belt-3d-builder.ts`, `buckle-3d-builder.ts` (`OR-09`, `OR-10`, `LG-1`) |
| **4** | [**Master A–Z Glossary & Workshop Quick-Reference Cheat Sheets**](./04-master-glossary-and-quick-reference.md) | Cross-indexed A–Z terminology dictionary spanning hide science, tanning, English/French/Japanese craft, hardware, machinery, and belt sizing — plus printable bench cheat sheets. | All `@sjcad/leather` & shop reference surfaces |

### Part II — Multi-Layer Construction, Cores, Specialty Liners & CAD Engine (Volumes 5–8)

| Vol. | Document | Domain Scope | Primary SJ Cad Modules Fed |
| :---: | :--- | :--- | :--- |
| **5** | [**2-Layer Full-Grain + Full-Grain Construction**](./05-two-layer-full-grain-construction.md) | Heirloom `FG + FG` composite I-beam mechanics, ply & grain orientation (`0°/0°`, `0°/90°`, opposing-belly flip), weight & `OR-13` tolerance stacking, **curved lamination ("gluing on a curve") & neutral-axis kinematics ($\Delta L$)**, overcut/trim-after-glue (*surcoupe*), skiving transitions, high-wax hide bonding, heavy-stack stitching, and CAD extensions. | `laminated-layers.ts`, `hide-library.ts`, `belt-template.ts`, `wallet-template.ts`, `watch-strap-template.ts` |
| **6** | [**2-Layer Hybrid Construction: Full-Grain + Top-Grain**](./06-two-layer-top-and-full-grain-construction.md) | Asymmetric `FG + TG` architectures (FG-outer vs. TG-outer), **dissimilar-modulus neutral-axis shift ($k_{\text{eff}}$)** & bimetallic-strip curl physics, **the 4 master edge-finishing pipelines resolving veg/chrome burnish conflicts**, pigment adhesion & oil/wax migration barriers, skive floors, ply-creep & knot balancing, and hybrid DFM rules. | `hide-library.ts` (`LeatherGrainClass`), `laminated-layers.ts`, `skiving-and-hardware.ts` |
| **7** | [**3-Layer Construction: Cores, Stiffeners, Raised *Bombé* Padding & Bag Liners**](./07-three-layer-construction-and-cores.md) | Complete core/interlining engineering encyclopedia (`301`/`1095` stainless steel, `Kydex`, `Velodon`, `Talyn`, `Salpa`, `Bontex`, veg *âme*, cork, `Poron`), needle-clear steel-core belt invariants, **exact raised *bombé* crown drape-expansion equations ($\Delta W_{\text{trap}}$, $\Delta W_{\text{dome}}$)** & longitudinal tapers, **floating drop-in vs. *doublé-collé* bag liner negative-ease formulas**, hardware backer patches, and **CO₂ laser toxic-fume bans**. | `laminated-layers.ts` (`OR-06`), `belt-template.ts`, `watch-strap-template.ts`, `gusset-builder.ts` (`L-05`) |
| **8** | [**Special-Purpose & Technical Liners + World-Class Leather CAD Architecture**](./08-special-purpose-liners-and-cad-architecture.md) | Exhaustive engineering across **10 special-purpose liner domains** (Zermatt/FKM skin-contact, **Cryptalloy/Shieldex RFID Faraday**, Kevlar/Dyneema/Kangaroo ballistic & cut, Gore-Tex waterproof seam physics, **Alcantara/Silvercloth & chrome-tan steel-corrosion ban**, Poron XRD shock, Merino/Nomex thermal & FR, friction-engineered grip vs. quick-draw, antimicrobial/medical, luxury woven textiles), Master Product Decision Matrix, and **SJ Cad's 12-Rule Automated Leather DFM & Multi-Ply CAD Engine Blueprint**. | Full `@sjcad/leather` + `@sjcad/interchange` + `@sjcad/horology` (`HG-1 <-> LG-5`) + `@sjcad/app` architecture |

---

## How Knowledge Flows Into SJ Cad Engineering & Shop Output

```mermaid
flowchart LR
    KB["docs/knowledge/leather/<br/>Volumes 1-8 (Craft + Physics + Formulas)"]
    MAT["@sjcad/leather<br/>Material Physics, Multi-Ply Stack,<br/>Curved Lamination, Bombé, 12-Rule DFM"]
    CAM["@sjcad/interchange<br/>Per-Ply 1:1 SVG/DXF Layers<br/>(cut, overcut, stitch, skive, crease,<br/>core-placement, dry-hinge, backer)"]
    SHOP["Physical Shop Machines<br/>Cobra Class 4 | 20T/40T Clicker Press<br/>CO₂ Laser (Safety-Gated) | Bell Skiver"]

    KB --> MAT --> CAM --> SHOP
```

---

## Key Companion Project Documents
- [`docs/architecture/NORTH-STAR.md`](../../architecture/NORTH-STAR.md) — Immutable product mission & `leather` precision profile (`5e-2 mm` B-Rep / `1e-4 mm` solver).
- [`docs/architecture/OWNER-INPUTS.md`](../../architecture/OWNER-INPUTS.md) — Owner shop equipment, stocked tanneries (`Horween`, `Wickett & Craig`, `Tasman`, `WYNY`), golden projects (`LG-1`–`LG-5`), and owner requirements (`OR-01`–`OR-13`).
- [`docs/research/R2-leathercraft-and-surfacing.md`](../../research/R2-leathercraft-and-surfacing.md) — Surfacing, developable `UnrollSrf`, doubly-curved `Squish`, and core leathercraft CAD contracts.
- [`docs/research/R14-product-realism-belts-buckles-straps-watches.md`](../../research/R14-product-realism-belts-buckles-straps-watches.md) — Real-world benchmark belts, sculpted 3D buckles, watch straps, watch cases, and US/EU belt sizing reference.
- [`docs/knowledge/stitching-and-lacing/README.md`](../stitching-and-lacing/README.md) — **Companion 6-Volume Deep Dive:** Sewing techniques, all thread materials/sizing/physics, hand & ISO 4915 machine sewing, natural/synthetic/**stainless steel lace**, all 11 lacing patterns & curvature/corner/braiding math, and SJ Cad's 2D/3D Stitch & Lace CAD Architecture.
