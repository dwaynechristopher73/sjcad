# Hands-On Script 26 — Wave 23 Phase 23B (Option A): Multi-Ply Specialty Leather Construction Studio & 1:1 Cut-List CAM

- **Script ID:** `26-w23-leather-specialty-construction`
- **Source:** [`packages/app/handson/scripts/26-w23-leather-specialty-construction.handson.ts`](../../../packages/app/handson/scripts/26-w23-leather-specialty-construction.handson.ts)
- **Goldens:** `docs/handson/goldens/26-w23-leather-specialty-construction/` (`4` PNGs: `26-01`..`26-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `25/25` historical golden dirs `01`–`25`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`26-01`** | 3-Ply Raised *Bombé* Crown Strap SVG Preview & Cut-List Readout | Opens `LEATHER -> Studio -> Leathercraft`, selects `Specialty Multi-Ply` (`bombe-strap`, `trapezoidal`), clicks `Build Pattern`, verifying 3-ply compensated SVG preview (`Face` expanded by $\Delta W$, skived *Âme* core, flat `Liner`), metrics banner, and deterministic Markdown cut-list. |
| **`26-02`** | Drop-In Bag Liner Negative Ease & `N_A === N_B` Mating-Seam Parity | Switches specialty mode to `drop-in-bag-liner`, clicks `Build Pattern`, verifying 3-ply negative-ease liner + collar blend + matched inner gusset with exact `N_A === N_B` integer mating-seam parity (`data-mating-parity="true"`). |
| **`26-03`** | Curved-Mandrel `0.000 µm` Unit Parity, `L-04` Hide Nesting & Tier-1 Clicker-Die DXF Export | Switches to `curved-mandrel-strap`, cycles `mm -> in -> um -> mm` proving `0.000 µm` drift across `leather-specialty-{length,width,pitch}`, builds compensated plies, runs `L-04 Hide Nesting` (`PASS (0 overlap)`), and exports 1:1 zero-kerf Clicker-Die DXF (`OR-11` rule length > 0, `unknown_factor` Zero-Fabrication). |
| **`26-04`** | Restore `wallet` Template, Hide Specialty Controls & Close `StudioDrawer` | Returns to Leathercraft tab, switches `leather-template-select` back to `wallet` confirming `leather-specialty-controls` hides cleanly, and closes `StudioDrawer` (`WebGL: OK (0)`). |
