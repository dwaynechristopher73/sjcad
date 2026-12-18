# Hands-On Script 37 — Wave 34 Phase 34B (Option C): Holemaking, Helical Thread-Milling Kinematics & Rigid-Tapping Overtravel Bench

- **Script ID:** `37-w34-cam-holemaking-thread-tap`
- **Source:** [`packages/app/handson/scripts/37-w34-cam-holemaking-thread-tap.handson.ts`](../../../packages/app/handson/scripts/37-w34-cam-holemaking-thread-tap.handson.ts)
- **Goldens:** `docs/handson/goldens/37-w34-cam-holemaking-thread-tap/` (`4` PNGs: `37-01`..`37-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `36/36` historical golden dirs `01`–`36`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`37-01`** | Nominal Haas Mini Mill `BaseC1`/`BaseC2`/`BaseC3` Full Holemaking Workbench PASS, 3D Helical Overlay & `0.000 µm` Parity | Opens `CAM` Workbench, selects `Holemaking, Thread-Milling & Rigid-Tapping Bench` (`Haas Mini Mill`, `M10x1.5` internal, cutting tap, `Dc = 6.0 mm`, `depth = 22.0 mm`, `600 RPM`), generates the combined `EQ-CAM-016` / `EQ-CAM-017` plan (`kFeed 0.400`, `3-wire 10.3248 mm`, `tap ok`, 3D helical thread-mill + peck overlay), and cycles `mm -> in -> µm -> mm` proving `0.000 µm` parity on both linear inputs (`cam-hm-cutter-dia-mm`, `cam-hm-hole-depth-mm`). |
| **`37-02`** | `Trap C8a` Uncompensated Internal Feed Overload & `Trap C12a` Tormach `1200 RPM` Blind-Hole Overtravel Crash FAIL | Types cutter diameter `7.0 mm` and unchecks `Centerline Feed Comp` proving `edge-chip-overload-fail` (`data-state="invalid"`, `data-passed="false"`), then re-enables comp, selects `Tormach 1100MX` + `M8x1.25` (`Dc = 5.0 mm`, `depth = 19.5 mm`, `1200 RPM`) proving `blind-bottom-crash-fail` (`data-state="invalid"`). |
| **`37-03`** | Bridgeport Series I Manual DRO-Only Sheet Emission (`OR-04`: `0` Forbidden G/M Tokens) | Switches machine preset to `Bridgeport Series I` (`M10x1.5`, `Dc = 6.0 mm`, `depth = 22.0 mm`, `250 RPM`), clicks `Emit Thread/Tap NC or DRO Sheet` emitting a plain-English `.md` DRO & 3-wire inspection sheet, and verifies `data-state="valid"`, `data-passed="true"`, and `data-forbidden-tokens="0"`. |
| **`37-04`** | Restore `2d-contour`, Hide Holemaking Controls, Clear Overlay & Close `CamPanel` | Switches `cam-strategy-select` back to `2d-contour` proving `cam-holemaking-controls` hides cleanly (`0.0000%` drift across `01`–`36`), clicks `Clear Overlay`, and closes `CamPanel` (`WebGL: OK (0)`). |
