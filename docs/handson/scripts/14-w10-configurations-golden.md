# Hands-On Visual Script `14`: Wave 10 Configurations, Belt Family Design Table & 1-Click Batch Export (`W10-BATCH-EXPORT-UI-AND-GOLDEN-E2E`)

- **Script ID:** `14-w10-configurations-golden`
- **Driver:** `packages/app/handson/scripts/14-w10-configurations-golden.handson.ts`
- **Goldens:** `docs/handson/goldens/14-w10-configurations-golden/14-01.png` .. `14-03.png`
- **Input Policy (ADR 013 §6):** 100% real pointer clicks, dropdown selection, and keyboard input on `1280×720` headed Chromium. Zero `window.__*` test hooks or internal API calls.

## Steps

| Step ID | Action | Expected On-Screen View | Observable State Check |
| :--- | :--- | :--- | :--- |
| **`14-01`** | Open `INSPECT` -> `Params (fx)` -> create `W = 35 mm`, bind `Box 1` `width = W`, add `wide` (`W=60 mm`) and `narrow` (`W=20 mm`) configuration rows. | `INSPECT` ribbon active with `SJ CAD STUDIO` `Params (fx)` drawer displaying `W = 35 mm`, active `Box 1` width binding, and `CONFIGURATIONS & DESIGN TABLE` listing `wide` & `narrow`. | `param-val-W === '35 mm'`, `viewport-volume-readout` includes `42000.00 mm³`, `config-row-wide` & `config-row-narrow` visible, `0` console/page/WebGL errors. |
| **`14-02`** | Switch `config-active-select` `wide -> narrow`, verify Undo/Redo reverts/reapplies Box 1 volume (`72000.00` <-> `24000.00 mm³`), then click `Belt Family (31)` (`config-belt-preset-btn`). | `Params (fx)` drawer shows all `31` US (`26–60 in`) + EU (`70–130 cm`) belt configurations with `us-36` active and evaluated `waistSize`/`beltWidth`/`buckleFold`/`tipLength` parameters. | `config-row-*` count `=== 31`, `config-active-select === 'us-36'`, `0` console/page/WebGL errors. |
| **`14-03`** | Switch to `Tier-1 Export` tab (`studio-tab-export2d`), select `Tiled Laser SVG (OR-10)` (`svg-tiled-belt`), and click `Batch Export` (`batch-export-run-btn`). | `Tier-1 Export` drawer shows `BATCH EXPORT CONFIGURATIONS` with green `Batch PASS` status reporting `31 configs` deterministic `.zip` archive bytes. | `batch-export-status[data-state="valid"]` contains `31 configs`, `0` console/page/WebGL errors. |
