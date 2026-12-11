# Hands-On Script 27 — Wave 24 Phase 24B (Option C): Multi-Setup Workholding & CNC Probing / Bridgeport Series I Edge-Finder Pickup

- **Script ID:** `27-w24-workholding-and-probing`
- **Source:** [`packages/app/handson/scripts/27-w24-workholding-and-probing.handson.ts`](../../../packages/app/handson/scripts/27-w24-workholding-and-probing.handson.ts)
- **Goldens:** `docs/handson/goldens/27-w24-workholding-and-probing/` (`4` PNGs: `27-01`..`27-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `26/26` historical golden dirs `01`–`26`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`27-01`** | Soft Jaws `Op10 -> Op20` X-Flip (`G54/G55`) Plan & Fixture Keep-Out Wireframe Overlay | Opens `CAM Workbench`, selects `Multi-Setup Workholding & Probing`, chooses `Soft Jaws`, `Haas Mini Mill`, `Op10 -> Op20 X-Flip 180° (G54/G55)`, clicks `Generate Toolpath`, verifying 2-setup `G54/G55` plan (`det(R) = +1`, envelope OK, `0` collisions) and live 3D fixture keep-out wireframe overlay (`WebGL: OK (0)`). |
| **`27-02`** | Haas NGC Renishaw WIPS Bore/Boss Probe (`7/7 PASS`, `M05`) & `0.000 µm` Unit Parity | Emits Haas NGC Renishaw `bore-boss-center` (`G65 P9832/P9814/P9833`), verifies `7/7` back-plot PASS (`M05`, `0` `M03`), and cycles `mm -> in -> um -> mm` proving `0.000 µm` drift across `cam-wh-jaw-step-mm` and `cam-wh-probe-tip-mm`. |
| **`27-03`** | Bridgeport Series I `0.200 in` Edge-Finder DRO Pickup Sheet (`OR-04`: `0` G/M Tokens) | Switches to `Bridgeport Series I DRO` + `Bridgeport Series I Manual Edge-Finder DRO (.md)` (`5.08 mm` = `0.200 in` edge finder) + `Corner XY Pickup`, emits dual `mm`/`in` Op10->Op20 flip-datum pickup sheet verifying `data-forbidden-tokens="0"`. |
| **`27-04`** | Restore `2d-contour`, Hide Workholding Controls, Clear Overlay & Close `CamPanel` | Switches `cam-strategy-select` back to `2d-contour` confirming `cam-workholding-controls` hides cleanly, clicks `Clear Overlay`, and closes `CamPanel` (`WebGL: OK (0)`). |
