# Hands-On Script 30 — Wave 27 Phase 27B (Option B): Industrial Machinery Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Bench

- **Script ID:** `30-w27-machinery-mechanisms-bench`
- **Source:** [`packages/app/handson/scripts/30-w27-machinery-mechanisms-bench.handson.ts`](../../../packages/app/handson/scripts/30-w27-machinery-mechanisms-bench.handson.ts)
- **Goldens:** `docs/handson/goldens/30-w27-machinery-mechanisms-bench/` (`4` PNGs: `30-01`..`30-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `29/29` historical golden dirs `01`–`29`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`30-01`** | Grashof 4-Bar Linkage (`100/40/90/70 mm`) Coupler Locus SVG & `41.75°` Transmission Angle | Opens `MACHINERY -> Machinery Workbench -> HLR 2D Drawing`, selects `Mechanisms, Cam & Bolted-Joint / Shaft-Keyway Bench` (`four-bar`), clicks `Generate Orthographic HLR`, verifying coupler-locus 2D SVG schematic, `crank-rocker` classification, and `μmin = 41.75° >= 40°` (`Trap M4` PASS). |
| **`30-02`** | Radial Disc Cam (`Cycloidal`, `Rb=40`, `rf=10`, `h=20 mm`) Undercut-Free Profile SVG Schematic | Switches `mach-mech-mode` to `radial-cam` (`cycloidal`), clicks `Generate Orthographic HLR`, verifying 1:1 cam profile + pitch curve SVG schematic with `αmax = 17.85° <= 30°` and `ρmin = 37.77 mm > 0` (`Trap M6` PASS). |
| **`30-03`** | Bolted Joint (`M10 Cl.10.9`) & Shaft-Keyway (`Ø25 mm 1045 CD / 6061-T6 Hub`) Calculation Bench | Switches `mach-mech-mode` to `bolted-joint-shaft`, clicks `Generate Orthographic HLR`, verifying M10 Class 10.9 stiffness factor `C = 0.192`, separation `n0 = 2.23`, Al thread-stripping minimum `14.30 mm` (`Trap M8`), `Ø25 mm` shaft wind-up `2.26°/m`, and aluminum hub keyway crushing governance `2.40` vs `5.70` shear (`Trap M9`) + cross-section SVG schematic. |
| **`30-04`** | Restore `active-document` Source, Hide Mechanisms Controls & Close `MachineryPanel` | Switches `mach-hlr-source` back to `active-document` confirming `mach-mechanisms-controls` hides cleanly (zero-drift default UI), and closes `MachineryPanel` (`WebGL: OK (0)`). |
