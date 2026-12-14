# Hands-On Script 31 — Wave 28 Phase 28B (Option D): Watch-Case O-Ring Gland Sealing & Automatic Winding Rotor / Magic-Lever Bench

- **Script ID:** `31-w28-horology-case-rotor-bench`
- **Source:** [`packages/app/handson/scripts/31-w28-horology-case-rotor-bench.handson.ts`](../../../packages/app/handson/scripts/31-w28-horology-case-rotor-bench.handson.ts)
- **Goldens:** `docs/handson/goldens/31-w28-horology-case-rotor-bench/` (`4` PNGs: `31-01`..`31-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `30/30` historical golden dirs `01`–`30`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`31-01`** | `200 m` Dive Caseback O-Ring (`FKM 70A`) & Tungsten Magic-Lever Rotor PASS (`30-atm-300m-plus`, `SF_wind = 2.73`) | Opens `Horology Workbench`, selects `Case O-Ring Sealing & Automatic Rotor Bench` in `horo-part-kind`, chooses `dive-200m-magic-lever`, clicks `Evaluate Case Sealing & Rotor`, verifying `PASS` (`30-atm-300m-plus`, `sq=21.4%`, `SF_ext=5.20`, `SF_wind=2.73`, verbatim `CASE_SEALING_NON_CERTIFICATION_DISCLAIMER`) and deterministic Markdown bench sheet (`WebGL: OK (0)`). |
| **`31-02`** | `300 m` Radial Crown-Stem Seal PASS & `0.000 µm` Cord-Diameter / Extrusion-Gap Unit Parity | Switches `horo-case-rotor-preset` to `tool-300m-crown-stem`, evaluates `PASS` (dynamic radial squeeze `14.9%`), and cycles `mm -> in -> um -> mm` proving `0.000 µm` round-trip parity on both `horo-case-cord-dia-mm` (`0.5 mm`) and `horo-case-ext-gap-mm` (`0.04 mm`). |
| **`31-03`** | `Trap H9`/`H11` Fault Injection (`NBR 60A` + `0.25 mm` Gap + Brass Sleeve Reverser) -> Extrusion Blowout & `STALLED` Red FAIL Banner | Switches `horo-case-rotor-preset` to `brass-stall-trap-demo` (`NBR 60A`, `300 m`, `0.25 mm` gap, Brass C360 rotor, sleeve bushing, twin reverser), evaluates, and verifies visible red FAIL alert banner (`data-state="fail"`, `data-sealing-pass="false"`, `data-winding-pass="false"`, `data-stalled="true"`, `SF_ext=0.45`, `SF_wind=0.75`, `STALLED`) and updated Markdown bench sheet. |
| **`31-04`** | Restore Default Watch Wheel, Hide Case/Rotor Controls & Close `HorologyPanel` (Zero-Drift Default UI) | Switches `horo-part-kind` back to `watch-wheel` confirming `horo-case-rotor-controls` hides cleanly, and closes `HorologyPanel` (`WebGL: OK (0)`). |
