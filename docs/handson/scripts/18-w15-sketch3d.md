# Layer 2 Hands-On Visual Verification Spec — Script `18`: Wave 15 (`G-11` #3) Parametric 3D Sketch & Spatial Guide Sweep

- **Script:** `packages/app/handson/scripts/18-w15-sketch3d.handson.ts`
- **Goldens:** `docs/handson/goldens/18-w15-sketch3d/` (`18-01.png` .. `18-04.png`)
- **Governance:** ADR `009`, ADR `013` §6 (`0` `window.__*` hooks, real pointer/keyboard input only, `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, mandatory `--prove-failure` blank-draw negative control)
- **Wave / Milestone:** Wave 15 Phase 15B Track D (`W15-APP-INTEGRATION`, ADR `027` §2 & §4, Brief `H11-T1`, `H11-T5`)

## Steps

| Step | Title | User Actions | Expected Visual Verification |
| :---: | :--- | :--- | :--- |
| `18-01` | Create 3D Sketch Spatial Spline Curve (`SKETCH -> 3D Sketch`) | Delete starter `Box 1`, open `SKETCH -> 3D Sketch`, enter 4 spatial `spline3d` points `(0,0,0) -> (6,6,15) -> (18,-4,30) -> (26,6,45)`, click `OK`, snap `ISO` + `Fit All` | Crisp cyan `#38bdf8` 3D spatial spline wireframe curve + fit-point markers in 3D viewport; `3D Sketch 1` (`spline3d`) listed in Feature Tree; `SKETCH` ribbon displaying `3D Sketch` group |
| `18-02` | Edit 3D Sketch PM with `mm -> in -> mm` Unit Parity (`0.000 µm` Drift) | Click Edit on `3D Sketch 1`, switch display unit `mm -> in -> mm` proving exact `25.4 mm/in` parity (`45 mm <-> 1.77165354331 in <-> 45 mm`), update P4 `Z` to `50 mm`, commit `OK` + `Fit All` | Updated taller cyan 3D spatial spline curve in viewport; refreshed arc-length summary in Feature Tree; display units cleanly restored to `mm` |
| `18-03` | Sweep 2D Profile Along 3D Sketch Spine & Export `AP242` STEP | Sketch `6×6 mm` closed square on Origin Top (`XY`), open `SOLID -> Sweep`, select `Sketch 1` profile + `3D Sketch 1` spine (`kind: 'sketch3d'`), commit `OK`, `ISO` + `Fit All`, switch to `EXPORT` tab and export `STEP AP242` | Shaded curved 3D swept solid cleanly following the cyan 3D spline spine in viewport; `Sweep 1` in Feature Tree; non-zero solid volume readout; green `ISO-10303-21 valid` `STEP AP242` status pill |
| `18-04` | Deterministic `Undo` & `Redo` State Restoration | Press `Ctrl+Z` (removing `Sweep 1` -> `0.00 mm³`), press `Ctrl+Y` (restoring `Sweep 1` & exact solid volume), click `Fit All` | Deterministic restored 3D swept solid along `3D Sketch 1` spine matching exact pre-Undo volume readout; `WebGL: OK (0)` with `0` console/page errors |
