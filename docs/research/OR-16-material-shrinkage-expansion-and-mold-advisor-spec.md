# OR-16 — Material-Driven Shrinkage, Expansion & Mold Sizing Advisor Specification

- **Status:** `OWNER-LOCKED` (`2026-11-28`, Side-Track Intake -> queued for Wave 10/11 Planning via `docs/prompts/INBOX.md`)
- **Owner Requirement ID:** `OR-16` (`docs/architecture/OWNER-INPUTS.md` §7; generalizes and supersedes the shrinkage-only scope of `OR-03` while remaining 100% backward compatible with `CASTING_SHRINK_PRESETS`)
- **Companion Spec:** [`OR-15-offline-virtual-machine-accuracy-verifier-spec.md`](./OR-15-offline-virtual-machine-accuracy-verifier-spec.md) (offline verifier cross-checks exported outputs against active `OR-16` scale factors)
- **Target Packages:**
  - `@sjcad/interchange` (bidirectional material dimensional-change engine, multi-stage process chain resolver, automatic suggestion advisor, backward-compatible extension of `shrink-presets.ts`)
  - `@sjcad/kernel` (optional parametric `mold_compensation` feature node in `DocumentSession` backed by `BRepKernel.scaleShape` for physically scaled mold cavities & tooling solids, with deterministic undo/redo & `E-04` schema compatibility)
  - `@sjcad/app` (static `public/material-compensation-catalog.json` `0 B` JS catalog, automatic opt-in suggestion banner/card in Mold/Export/Material workflows, and `ShopCalibrationProfileV1` override linkage)
- **Architecture & Bundle Constraints:** Strictly headless math in `@sjcad/kernel` & `@sjcad/interchange` (ADR `012`); immutable `P-18 <= 500,000 B` Brotli App JS across strictly `3` `.js` assets (`483,325 B` post-Wave 9); `E-01` 100% offline PWA precache; `K-08` deterministic exports; zero weakened tolerances.

---

## 1. Product Requirement (`OWNER`, 2026-11-28)

Different manufacturing and molding materials behave fundamentally differently during curing, cooling, setting, drying, or firing:
- **Some materials shrink** (casting brass/bronze/stainless/silver, injection thermoplastics, polyester/urethane resins, castable DLP resins, FDM filaments, ceramics/clay).
- **Some materials expand** (gypsum/plaster/Hydrocal/Ultracal setting expansion, jewelry investment plaster setting + thermal expansion, bismuth & low-melt bismuth-tin/type-metal alloys).
- **Some materials exhibit zero or negligible dimensional change** (CNC-machined billet aluminum/steel/brass/nickel-silver at room temperature, sheet metal bulk, cast acrylic/leather bulk, platinum-cure silicone `< 0.1%`).

SJ Cad must:
1. **Automatically inspect the selected material (and mold/process role)** and determine whether dimensional compensation is needed (`shrinkage`, `expansion`, or `stable / no change`).
2. **Automatically suggest** the exact recommended compensation factor (with published min–max range, sign direction, isotropic or per-axis X/Y/Z values, and `reference-default` vs `owner-calibrated` provenance) as an **explicit opt-in option** — never forcing compensation when a material does not change, and never silently mutating canonical 1:1 CAD dimensions.
3. **Support multi-stage mold & casting chains** (e.g., `CAD -> DLP Resin Master -> Silicone Mold -> Cast Material`, or `CAD -> Castable Resin -> Expanding Investment Plaster -> Shrinking Brass`), compounding shrinking and expanding stages cleanly and allowing shop-measured end-to-end test bars (`ShopCalibrationProfileV1`) to override reference defaults.
4. **Support BOTH application modes** (per owner decision `2026-11-28`):
   - **Mode A — Non-Destructive Export-Time Compensation:** Canonical CAD model remains strictly 1:1 nominal; resolved `[sx, sy, sz]` compensation is applied cleanly when exporting `STL`, `3MF`, `STEP`, `DXF`, `SVG`, or `CAM` packages, with full provenance metadata embedded.
   - **Mode B — Parametric Mold/Shrink-Compensation Feature in the CAD Tree:** Optional parametric feature (`kind: 'mold_compensation'`) that scales a target solid/mold cavity directly in the feature tree (with full undo/redo, suppression, rollback, parameter-binding, and optional cavity boolean helper) for generating physically compensated mold blocks and tooling solids.

---

## 2. Exact Mathematical Model (Shrinkage, Expansion, Anisotropy & Multi-Stage Chains)

### 2.1 Signed Linear Dimensional Change Convention
Every material process entry specifies a **signed linear dimensional change fraction** $\delta$ (or per-axis vector $[\delta_x, \delta_y, \delta_z]$):
- **$\delta < 0$ (Shrinkage):** Material contracts after forming/casting/curing (e.g., `-2.0%` -> $\delta = -0.02$).
- **$\delta > 0$ (Expansion):** Material expands after setting/solidifying (e.g., `+0.20%` Hydrocal plaster -> $\delta = +0.0020$; `+1.10%` pure bismuth -> $\delta = +0.0110$).
- **$\delta = 0$ (Dimensionally Stable):** No bulk dimensional change (`0.00%`).

Given a desired finished part dimension $L_{\text{final}}$, a material with signed linear change $\delta$ produces:
$$L_{\text{final}} = L_{\text{mold}} \cdot (1 + \delta)$$

Therefore, the **exact required mold or pattern scale multiplier** is:
$$S = \frac{1}{1 + \delta} \qquad \text{(per axis: } S_i = \frac{1}{1 + \delta_i},\; i \in \{x, y, z\}\text{)}$$

> **Precision Note:** Using the exact reciprocal $1 / (1 + \delta)$ instead of the first-order approximation $1 - \delta$ eliminates systematic error on high-shrink materials: for a `100.000 mm` porcelain part with $\delta = -0.12$ (`-12%`), naive `1.12×` produces a `98.560 mm` finished part (`-1.440 mm` error!), whereas exact `1 / 0.88 = 1.136364×` produces `100.000 mm` (`0.000 mm` error). Even for `2.0%` POM/stainless, exact `1 / 0.98 = 1.020408×` eliminates `0.041 mm` error at `100 mm`.

### 2.2 Role & Direction Rules
| Output Role (`CompensationRole`) | Physical Meaning | Applied Formula |
| :--- | :--- | :--- |
| `'mold-cavity'` | Negative cavity (machined, 3D-printed, or cast) into which the target material is poured/injected/pressed | $S_i = \frac{1}{1 + \delta_i}$ (scales **UP** for shrinking material, **DOWN** for expanding material) |
| `'positive-pattern'` | Master plug / castable pattern used to make a mold or investment flask | Compound chain $S_{\text{net},i} = \prod_{k=1}^{m} \frac{1}{1 + \delta_{k,i}}$ (or direct `owner-calibrated` $S_{\text{total}} = L_{\text{cad}} / L_{\text{final}}$) |
| `'direct-part'` | Direct fabrication (CNC billet machining, laser cut, direct 3D print) | Applies fabrication-process change only (`1.0000×` for CNC billet / laser bulk; printer-only $\delta_{\text{printer}}$ if 3D-printing direct part) |

### 2.3 Multi-Stage Compound Chain Example
For an $m$-stage workflow (e.g., Stage 1 `DLP Resin Master` $\delta_1 = -0.004$, Stage 2 `Platinum Silicone Mold` $\delta_2 = -0.0005$, Stage 3 `Cast Urethane` $\delta_3 = -0.004$, or Stage 1 `Castable Resin` $\delta_1 = -0.004$, Stage 2 `Investment Plaster` $\delta_2 = +0.011$, Stage 3 `C83600 Brass` $\delta_3 = -0.022$):
$$S_{\text{net}, i} = \prod_{k=1}^{m} \frac{1}{1 + \delta_{k,i}}, \qquad \delta_{\text{net}, i} = \left(\prod_{k=1}^{m} (1 + \delta_{k,i})\right) - 1$$
- Strictly bounded validator: every stage requires $\delta_{k,i} \in [-0.30, +0.20]$ (so $S_{k,i} \in [0.8333, 1.4286]$), and net $S_{\text{net},i} \in [0.50, 2.00]$ (aligned with `ShopCalibrationProfileV1` bounds).
- Whenever a user records a measured end-to-end test bar in `ShopCalibrationProfileV1` (`L_cad / L_measured`), the single calibrated factor overrides the reference chain estimate cleanly and flips provenance to `'owner-calibrated'`.

---

## 3. Comprehensive Multi-Family Material Library (`MaterialCompensationCatalogV1`)

Static JSON catalog stored at `packages/app/public/material-compensation-catalog.json` (`0 B` `P-18` App JS, offline-precached via `pwa-sw-plugin.ts`), mirrored by typed core IDs & lookup APIs in `@sjcad/interchange`. Every published entry is tagged `sourceTag: 'reference-default'` with explicit `[minPct, typicalPct, maxPct]` range and engineering notes until calibrated on the owner's shop bar.

| Family | Representative Materials | Linear Change $\delta$ (`%`, `-` = shrink, `+` = expand) | Behavior Class | Auto-Suggestion Default |
| :--- | :--- | :---: | :---: | :--- |
| **1. Casting Metals (Shrinking)** | C83600 Red Brass, C85700 Yellow Brass, C95400 Al Bronze, C65500 Silicon Bronze (`-1.54%`); 316L / 17-4PH Stainless (`-2.10%`); Sterling Silver 925 (`-2.91%`); 14K/18K Gold (`-1.6%` to `-2.0%`); Aluminum A356 (`-1.3%`); Gray/Ductile Cast Iron (`-1.0%`); Pewter/Britannia (`-0.45%`); Zinc/Zamak (`-1.14%`) | `-0.45%` to `-2.91%` | `shrinkage` | Suggest **Scale UP** mold/pattern (`1.0045×` – `1.0300×`) |
| **2. Expanding & Low-Melt Alloys** | Pure Bismuth (`+1.10%` linear / `~3.3%` vol); Cerrotru `Bi58/Sn42` (`+0.05%` to `+0.10%`); Cerrobend / Bi-Pb-Sn-Cd (`+0.30%` to `+0.50%`); Type Metal (`+0.15%` to `+0.30%`) | `+0.05%` to `+1.10%` | `expansion` | Suggest **Scale DOWN** mold cavity (`0.9891×` – `0.9995×`) |
| **3. Plasters, Gypsum & Investment** | Plaster of Paris (`+0.20%`); Hydrocal FGR-95 / Ultracal 30 (`+0.15%`); Dental Die Stone (`+0.10%`); Jewelry Gypsum Investment (setting + thermal net `+0.80%` to `+1.40%`) | `+0.10%` to `+1.40%` | `expansion` | Suggest **Scale DOWN** mold cavity (`0.9862×` – `0.9990×`) or include as expanding stage in casting chain |
| **4. Mold Rubbers & Silicones** | Platinum-Cure Silicone (`0.00%` to `-0.10%` — stable); Tin-Cure Condensation Silicone (`-0.50%`); Polyurethane Mold Rubber (`-0.20%`); Liquid Latex (`-4.0%`) | `0.00%` to `-4.00%` | `stable` / `shrinkage` | Platinum silicone -> **`no-change` (`1.0000×`)**; Tin-cure/Latex -> suggest **Scale UP** |
| **5. Casting Resins & Waxes** | Epoxy Casting Resin (`-0.10%`); Polyurethane Casting Resin (`-0.35%`); Polyester Casting Resin (`-2.00%`); Injection/Lost-Wax (`-1.10%`) | `-0.10%` to `-2.00%` | `shrinkage` | Suggest **Scale UP** (notes near-zero option for low-exotherm epoxy) |
| **6. Injection Thermoplastics** | ABS (`-0.50%`), PLA (`-0.30%`), PC (`-0.60%`), PMMA (`-0.50%`), POM/Delrin (`-2.00%`), PA6/PA66 Nylon (`-1.50%`), PP (`-1.80%`), HDPE (`-2.50%`), TPU (`-1.00%`), PA66 30% Glass-Filled (anisotropic `X: -0.40%, Y: -1.00%, Z: -1.00%`) | `-0.30%` to `-2.50%` (incl. anisotropic) | `shrinkage` | Suggest **Scale UP** mold cavity (flags anisotropic flow-vs-transverse axis orientation on GF grades) |
| **7. 3D Printing Materials** | Castable DLP Resin (`-0.50%`), Standard/Tough DLP Resin (`-0.40%`), FDM PLA (`-0.20%`), FDM PETG (`-0.30%`), FDM ABS/ASA (`-0.70%`), FDM Nylon (`-1.20%`), SLS PA12 (`-2.20%`) | `-0.20%` to `-2.20%` | `shrinkage` | Suggest **Scale UP** when printing precision fit/mold parts (or chain as master stage) |
| **8. Ceramics, Clay & Metal Clay** | Earthenware (`-6.0%`), Stoneware (`-11.0%`), Porcelain (`-13.5%`), Silver Metal Clay (`-10.0%`) | `-6.0%` to `-13.5%` | `shrinkage` | Suggest **Scale UP** (exact reciprocal `1/(1+δ)` required; e.g., `1.1561×` for `-13.5%` porcelain) |
| **9. Zero-Change / Stable Stock** | CNC Billet (6061-T6 Al, 304/316L SS, C36000 Brass, 1018/4140 Steel, CuNi18Zn20 Nickel Silver), Sheet Metal (uses K-factor, `0%` bulk), Cast Acrylic Sheet, Leather Hides (uses laser kerf / `OR-13` stretch) | `0.00%` | `stable` | Auto-detect **`No bulk change (1.0000×)`** — compensation stays OFF unless user opts into manual override |

*Backward Compatibility:* All 10 existing `CastingShrinkPresetId` entries in `packages/interchange/src/3d/shrink-presets.ts` (`none`, `C83600`, `C85700`, `C95400`, `C65500`, `316L`, `17-4PH`, `sterling-925`, `pewter-britannia`, `zinc-zamak`) map 1:1 into `MaterialCompensationCatalogV1` with identical nominal scale factors so zero existing tests or APIs break!

---

## 4. Automatic Suggestion Advisor & Opt-In UX Flow

### 4.1 Headless Advisor Engine (`packages/interchange/src/3d/material-compensation.ts`)
```ts
export type DimensionalBehaviorClass = 'shrinkage' | 'expansion' | 'stable';
export type CompensationRole = 'mold-cavity' | 'positive-pattern' | 'direct-part';

export interface MaterialCompensationSuggestion {
  readonly shouldSuggest: boolean;               // true when |delta_net| >= suggestThreshold (default 0.001 = 0.10%)
  readonly behavior: DimensionalBehaviorClass;
  readonly role: CompensationRole;
  readonly recommendedScale: readonly [number, number, number]; // [sx, sy, sz]
  readonly netLinearChangePct: readonly [number, number, number]; // signed % (- shrink, + expand)
  readonly rangeMinPct: number;
  readonly rangeMaxPct: number;
  readonly isAnisotropic: boolean;
  readonly provenance: 'reference-default' | 'owner-calibrated' | 'nominal';
  readonly headline: string;                     // plain-English recommendation
  readonly previewDeltaMm?: {                    // live dimension preview for active body bounds
    readonly nominalBoundsMm: readonly [number, number, number];
    readonly compensatedBoundsMm: readonly [number, number, number];
    readonly deltaMm: readonly [number, number, number];
  } | undefined;
}
```

### 4.2 Automatic Trigger & User Control Rules
1. **Automatic Detection (Zero Guesswork):** Whenever a user selects or changes a material, process chain, or output role (in the Mold tool, Export drawer, or Material selector), `evaluateMaterialCompensation()` runs immediately and surfaces a concise, non-blocking **Material Compensation Suggestion Banner**:
   - **Shrinking material (`|δ| >= 0.10%`, `δ < 0`):** Displays e.g. `Shrinkage detected: C83600 Red Brass (-1.54%). Recommended mold/pattern scale: 1.0156× (+0.780 mm on 50.000 mm).` with buttons **`[Apply Recommended]`**, **`[Customize X/Y/Z]`**, and **`[Keep 1:1 (Off)]`**.
   - **Expanding material (`|δ| >= 0.10%`, `δ > 0`):** Displays e.g. `Expansion detected: Hydrocal Plaster (+0.15%). Recommended mold cavity scale: 0.9985× (-0.075 mm on 50.000 mm).` with the same clear opt-in controls.
   - **Zero-change / stable material (`|δ| < 0.10%`):** Displays a quiet informational pill `No bulk dimensional change (1.0000×)` — no popup, no forced scaling, while keeping a manual override toggle available if needed.
2. **Always Optional & Transparent:**
   - Compensation is **explicitly opt-in** (toggleable ON/OFF at any time).
   - Both **Nominal CAD Size** and **Compensated Mold/Output Size** are shown side-by-side in the user's active display unit (`mm`, `µm`, `in`).
   - Uncalibrated entries clearly carry the `reference-default` badge with a 1-click link to `INSPECT -> Shop Calibration` (and `OR-15`'s Test Bar Coupon generator) so the maker can replace published estimates with measured shop values.

---

## 5. Dual Application Architecture (Mode A + Mode B)

### 5.1 Mode A — Non-Destructive Export-Time Compensation (`@sjcad/interchange`)
- Canonical B-Rep solid in `DocumentSession` stays strictly `1:1` nominal.
- Generalizes `ShrinkScaleConfig` -> `MaterialCompensationConfig` across `exportStl`, `export3mf`, `exportStep` (scaled export copy via temporary kernel handle inside `checkpoint()`/`releaseSince()` with `P-13 = 0` leaks), `exportSvg`, `exportDxf`, and `MachiningSetupPackage` setup sheets.
- Embeds resolved `[sx, sy, sz]`, `materialId`, `behavior` (`shrinkage`/`expansion`/`stable`), `role`, and `provenance` into export metadata & setup sheets so `OR-15` can mathematically verify the exact expected output dimensions!

### 5.2 Mode B — Parametric `MoldCompensation` Feature in CAD Feature Tree (`@sjcad/kernel`)
- Adds a new parametric `FeatureKind`: `'mold_compensation'` in `packages/kernel` (backward-compatible `DocumentState` migration preserving `E-04` `v0`/`v1` loading, `F-07` 1,000-step undo/redo, `F-08` warm/cold cache parity, `SET_FEATURE_SUPPRESSED`, `SET_ROLLBACK`, and `REORDER_FEATURE`).
- Feature parameters:
  ```ts
  export interface MoldCompensationFeatureParams {
    readonly targetFeatureId: string;
    readonly materialId: string;
    readonly role: CompensationRole;
    readonly stageIds?: readonly string[] | undefined; // optional multi-stage chain
    readonly enabled: boolean;                         // opt-in toggle (false => 1:1 passthrough)
    readonly scaleMode: 'auto-material' | 'custom-isotropic' | 'custom-anisotropic';
    readonly customScale?: readonly [number, number, number] | undefined;
    readonly anchor: 'origin' | 'centroid';
    readonly keepNominalBody: boolean;                 // if true, emits compensated copy alongside 1:1 nominal master
  }
  ```
- Evaluates via existing `BRepKernel.scaleShape` (`M3.4c`, supporting both uniform and anisotropic X/Y/Z scaling around `'origin'` or `'centroid'`, zero WASM leaks `P-13 = 0`).
- **Double-Compensation Guard (Critical Safety Invariant!):** When exporting a body that ALREADY carries an active (unsuppressed) `mold_compensation` feature in its lineage, Mode A export-time compensation MUST automatically detect the active feature metadata and **default export scaling to `1.0000×` with an explicit warning** (`"Body already compensated in Feature Tree by MoldCompensation (1.0156×) — export scaling locked to 1:1 to prevent double scaling"`) unless explicitly overridden!

---

## 6. Shop Calibration Integration & `P-18` Budget Plan

1. **`ShopCalibrationProfileV1` Extension (`schemaVersion` backward-compatible optional field):**
   - Extends `casting.alloyScaleFactors` cleanly (or adds optional `materials.compensationOverrides`) supporting **both** shrinkage (`sTotal > 1.0`) and expansion (`sTotal < 1.0`) measured via `S_total = L_cad / L_measured` (`[0.5, 2.0]` bounds already permitted by `validateShopCalibrationProfile()`!) plus optional per-axis `[sx, sy, sz]` measurements.
2. **Zero-Bloat `P-18` Footprint:**
   - Full 9-family material database lives in `packages/app/public/material-compensation-catalog.json` -> **`0 B` `P-18` App JS**, offline-precached via `pwa-sw-plugin.ts`.
   - Calculation & advisor math runs in `@sjcad/interchange` / `@sjcad/kernel` inside `cad.worker.ts` -> **`0 B` main-bundle JS**.
   - Thin UI suggestion banner + `MoldCompensation` PropertyManager -> **`<= 2,200 B` Brotli JS** target.

---

## 7. Acceptance Criteria & Dual `@jay` + `@hamilton` Verification Gates

1. **Mathematical Accuracy (`@hamilton`):**
   - Exact reciprocal formula `S = 1 / (1 + δ)` verified to `<= 1e-12` relative error across shrinking (`-0.2%` to `-15%`), expanding (`+0.05%` to `+3.3%`), anisotropic X/Y/Z, and 3-stage mixed shrink+expand chains.
   - Both Mode A (`STL`/`3MF`/`STEP`/`DXF`) and Mode B (`mold_compensation` B-Rep solid via `BRepKernel.scaleShape`) verified on `50.000 mm` reference solids: scaled dimensions match `L_nom * S` within `<= 1e-6 mm` (B-Rep/STEP) and `<= 1e-4 mm` (STL/3MF).
   - **Double-Compensation Guard Test:** Proves exporting a body with an active `mold_compensation` feature never silently applies `S²`.
2. **Auto-Suggestion & Zero-Change Tests (`@jay`):**
   - Selecting shrinking alloy (`C83600`, `POM`, `Porcelain`) -> `shouldSuggest === true`, `behavior === 'shrinkage'`, `S > 1.0`.
   - Selecting expanding material (`Hydrocal`, `Pure Bismuth`, `Investment Plaster`) -> `shouldSuggest === true`, `behavior === 'expansion'`, `S < 1.0`.
   - Selecting stable stock (`6061-T6 Billet`, `Platinum Silicone`, `Cast Acrylic`) -> `shouldSuggest === false`, `behavior === 'stable'`, `S === [1, 1, 1]`.
   - Toggling `enabled: false` restores exact `1.0000×` dimensions with `F-07` deterministic undo/redo and `P-13 = 0` leaks.
3. **Bundle & Offline Gates (`@jay`):** `P-18 <= 500,000 B` across strictly `3` `.js` assets, `E-01` 100% offline catalog precache, and `0` regressions across all existing `OR-03` tests.
