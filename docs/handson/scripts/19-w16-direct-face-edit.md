# Layer 2 Hands-On Visual Verification Spec — Script `19`: Wave 16 (`G-11` #4) Direct Face Edit (`Offset`, `Rotate`, `Delete & Heal`) & `Undo`/`Redo`

- **Script:** `packages/app/handson/scripts/19-w16-direct-face-edit.handson.ts`
- **Goldens:** `docs/handson/goldens/19-w16-direct-face-edit/` (`19-01.png` .. `19-04.png`)
- **Governance:** ADR `009`, ADR `013` §6 (`0` `window.__*` hooks, real pointer/keyboard input only, `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, mandatory `--prove-failure` blank-draw negative control)
- **Wave / Milestone:** Wave 16 Phase 16B Track C (`W16-APP-INTEGRATION-AND-V1-5`, ADR `028` §5, Brief `H12-T1`, `H12-T5`)

## Steps

| Step | Title | User Actions | Expected Visual Verification |
| :---: | :--- | :--- | :--- |
| `19-01` | Fillet Starter Box & Apply Direct Edit — `Offset Face (+5.0 mm)` | Fillet front vertical edge of starter `Box 1` (`R = 4 mm`), open `SOLID -> Direct Edit`, pick top `+Z` face via real viewport pointer click, enter `+5.0 mm` offset, commit `OK`, snap `ISO` + `Fit All` | Shaded taller filleted solid (`+5 mm` Z height) in isometric 3D viewport; `Fillet 1` and `DirectEdit 1` (`Offset 5.000 mm`) listed in Feature Tree; updated solid volume readout |
| `19-02` | Direct Edit — `Move Face (Rotate 10°)` with `mm -> in -> mm` `0.000 µm` Parity | Open `Direct Edit -> Move Face (Rotate)`, pick top face, enter pivot `(0, 15, 45)`, toggle display units `mm -> in -> mm` proving `0.000 µm` drift (`45 mm <-> 1.77165354330709 in <-> 45 mm`), enter axis `(1, 0, 0)` and `10°`, commit `OK`, `ISO` + `Fit All` | Shaded solid with visibly tilted `10°` top face in isometric viewport; `DirectEdit 2` (`Rotate 10.0°`) in Feature Tree; display units cleanly restored to `mm` |
| `19-03` | Direct Edit — `Delete Face (Heal)` Fillet Removal & `AP242` STEP Export | Open `Direct Edit -> Delete Face (Heal)`, pick front vertical fillet face via viewport pointer click, commit `OK` (healing sharp vertical corner and recovering volume), switch to `EXPORT` tab and export `STEP AP242` | Shaded tilted solid with front vertical fillet cleanly removed and healed to a sharp edge; `DirectEdit 3` (`Delete & Heal`) in Feature Tree; green `ISO-10303-21 valid` `STEP AP242` status pill |
| `19-04` | Deterministic `Undo` & `Redo` State Restoration | Press `Ctrl+Z` (undoing `DirectEdit 3` and restoring the fillet), press `Ctrl+Y` (deterministically redoing `DirectEdit 3` and matching exact pre-Undo volume), click `Fit All` | Restored sharply healed tilted solid matching exact pre-Undo volume readout; `DirectEdit 3` in Feature Tree; `WebGL: OK (0)` with `0` console/page errors |
