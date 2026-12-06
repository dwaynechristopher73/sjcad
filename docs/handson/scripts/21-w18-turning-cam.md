# Layer 2 Hands-On Visual Verification Spec — Script `21`: Wave 18 (`H-07` / `G-09`) 2-Axis Turning & Swiss-Type Lathe CAM

- **Script:** `packages/app/handson/scripts/21-w18-turning-cam.handson.ts`
- **Goldens:** `docs/handson/goldens/21-w18-turning-cam/` (`21-01.png` .. `21-04.png`)
- **Governance:** ADR `009`, ADR `013` §6 (`0` `window.__*` hooks, real pointer/keyboard input only, `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, mandatory `--prove-failure` blank-draw negative control)
- **Wave / Milestone:** Wave 18 Phase 18B Track D (`W18-APP-INTEGRATION-AND-V1-7`, ADR `030` §4.2, Brief `H14-T1`, `H14-T4A`, `H14-T5`)

## Steps

| Step | Title | User Actions | Expected Visual Verification |
| :---: | :--- | :--- | :--- |
| `21-01` | Open `CAM Workbench` & Generate Swiss Guide-Bushing Turning Program (`H-07`) | Click `CAM` ribbon tab, expand `<details>` `2-Axis Turning & Swiss-Type Lathe (H-07)`, confirm `reference-default` warning badge, select `Swiss Guide-Bushing`, click `Generate Turning Program (H-07)` | CAM Workbench drawer showing expanded `H-07` turning section, `reference-default` badge, `Swiss zone(s)` status, and live 3D XZ turning toolpath overlay in viewport |
| `21-02` | `mm -> in -> mm` `0.000 µm` Parity & Pitch/Blade Adjustment | Switch top-bar display unit `mm -> in -> mm` proving `0.000 µm` round-trip drift on `Stock OD` (`12 mm`), set `Thread Pitch = 0.8 mm` and `Blade Width = 1.5 mm`, regenerate | Units restored cleanly to `mm` (`12` exact, `0.000 µm` drift), updated `0.8` pitch and `1.5` blade width inputs, and regenerated Swiss turning toolpath |
| `21-03` | Post `Haas NGC Lathe` & `LinuxCNC 15L Lathe` NC with `6/6` Back-Plot | Select `Haas NGC Lathe`, click `Post & Back-Plot Turning NC` (`6/6` PASS), then switch to `LinuxCNC / Tormach 15L Lathe` and post again | Turning status banner showing `H-07 BACK-PLOT PASS`, `gouges 0`, `safety 6/6`, and live LinuxCNC `G7 G18 G21` lathe G-code preview |
| `21-04` | Clear Turning Overlay & Close `CAM Workbench` | Click `Clear Overlay`, click CAM close button (`×`) | Turning overlay removed, CAM Workbench drawer closed cleanly, default 3D viewport with `WebGL: OK (0)` and `0` console/page errors |
