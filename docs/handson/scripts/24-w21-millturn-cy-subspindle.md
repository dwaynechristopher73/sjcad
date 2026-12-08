# Layer 2 Hands-On Visual Verification Spec — Script `24`: Wave 21 (`H-07` Phase 2) Live-Tooling C/Y-Axis Mill-Turn & Swiss Sub-Spindle CAM

- **Script:** `packages/app/handson/scripts/24-w21-millturn-cy-subspindle.handson.ts`
- **Goldens:** `docs/handson/goldens/24-w21-millturn-cy-subspindle/` (`24-01.png` .. `24-04.png`)
- **Governance:** ADR `009`, ADR `013` §6 (`0` `window.__*` hooks, real pointer/keyboard input only, `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, mandatory `--prove-failure` blank-draw negative control)
- **Wave / Milestone:** Wave 21 Phase 21B Track C (`W21-APP-INTEGRATION-AND-V1-10`, ADR `033` §4, Brief `H17-T1`, `H17-T4`, `H17-T5`)

## Steps

| Step | Title | User Actions | Expected Visual Verification |
| :---: | :--- | :--- | :--- |
| `24-01` | Open `CAM Workbench`, Reveal Contextual Mill-Turn Controls & Generate C-Polar Hex | Click `CAM` ribbon tab, expand `H-07` turning `<details>`, select `millturn-c-polar-hex`, confirm `cam-millturn-controls` unhides & `reference-default` badge, click `Generate Turning Program (H-07)` | CAM Workbench drawer showing visible `cam-millturn-controls`, `H-07 Mill-Turn ready` status, and 3D hexagonal C-polar toolpath + emerald live-tool orientation quills in viewport |
| `24-02` | `mm -> in -> um -> mm` `0.000 µm` Parity & Y-Axis Slot + Sync Sub-Spindle Transfer | Switch top-bar display unit `mm -> in -> um -> mm` proving `0.000 µm` drift on `cam-millturn-feature-size` & `cam-millturn-tool-dia`, switch to `millturn-y-axis-slot`, check `Sync Sub-Spindle Transfer (G199/M213)`, and regenerate | Units restored cleanly to `mm` (`8` and `2` exact, `0.000 µm` drift), `Sync Sub-Spindle Transfer` checked, `Sub-Spindle G55` status visible, and updated 3D Y-axis slot + sub-spindle overlay |
| `24-03` | Post Haas (`G112`/`G199`) & Fanuc (`G12.1`/`M213`) Mill-Turn NC with `8/8` Back-Plot | Select `millturn-swiss-subspindle-complete`, regenerate, post `haas-lathe` (`8/8` PASS), then switch to `fanuc-lathe` and post (`8/8` PASS) | Status banner reading `H-07 MILL-TURN PASS · safety 8/8 · gouges 0` with live Fanuc `G12.1` / `M28` / `M13` / `M213` G-code preview visible in drawer |
| `24-04` | Restore `turn-swiss-complete` (Contextual Hide), Clear Overlay & Close `CAM Workbench` | Select `turn-swiss-complete` confirming `cam-millturn-controls` hides cleanly, click `Clear Overlay`, click CAM close button (`×`) | Contextual mill-turn controls hidden, overlay cleared, CAM Workbench closed cleanly, default 3D viewport with `WebGL: OK (0)` and `0` console/page errors |
