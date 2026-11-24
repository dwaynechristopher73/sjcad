# Hands-On Script `05-construct-patterns-loft-sweep-m3-1c2` — Milestone 3.1c-2 Datums, Patterns, Mirror, Loft & Sweep

- **Script ID:** `05-construct-patterns-loft-sweep-m3-1c2`
- **Executable Driver:** `packages/app/handson/scripts/05-construct-patterns-loft-sweep-m3-1c2.handson.ts`
- **Golden Directory:** `docs/handson/goldens/05-construct-patterns-loft-sweep-m3-1c2/`
- **Viewport:** `1280×720` (`deviceScaleFactor: 1`)
- **Input Rules (ADR `013` §6):** Real pointer moves/clicks (`steps: 12`) and keyboard input in headed Chromium only; `0` `window.__*` hooks, `0` synthetic Worker RPC bypasses.

---

## Numbered Steps

### Step `05-01` — Create Base `Sketch 1` (`20×20 mm`) & Offset `DatumPlane 1` (`Z = +30 mm`)
- **Action:** Delete starter `Box 1`, enter `SKETCH → New Sketch` on Origin `Top (XY)`, draw & dimension a centered `20×20 mm` rectangle, click `Finish`. Open `SOLID → Datum Plane`, select `offsetFromPlane`, base `origin:XY`, offset `30 mm`, commit `OK`, and click `Fit All`.
- **Expected On-Screen View:** Translucent cyan 3D `Datum Plane 1` quad floating clearly at `Z = +30 mm` above the `20×20 mm` base sketch on `XY`; FeatureManager lists `Sketch 1` and `Datum Plane 1`.
- **State Check:** `tree-feature-feat-2` (`Sketch 1`), `tree-feature-feat-3` (`Datum Plane 1`), `webgl-status` = `OK (0)`, `0` console/page errors.

### Step `05-02` — Create Directional `DatumAxis 1` (`(0, 0, 0) → (0, 0, 42)`)
- **Action:** Open `SOLID → Datum Axis`, choose `twoPoints`, enter start `(0, 0, 0)` and end `(0, 0, 42)`, commit `OK`, and click `Fit All`.
- **Expected On-Screen View:** Crisp directional 3D `Datum Axis 1` line with visible arrowhead piercing vertically through the center of translucent cyan `Datum Plane 1`; FeatureManager lists `Datum Axis 1`.
- **State Check:** `tree-feature-feat-4` (`Datum Axis 1`), `webgl-status` = `OK (0)`.

### Step `05-03` — Real 3D Pick of `Datum Plane 1` for `Sketch 2` (`10×10 mm`) & Ruled `Loft 1`
- **Action:** Click `SKETCH → New Sketch`, move real pointer over the visible translucent cyan `Datum Plane 1` quad in the 3D viewport until `sketch-pick-banner` reports `data-hover-kind="datumPlane"`, click to enter `Sketch 2`, draw & dimension a `10×10 mm` rectangle, and click `Finish`. Open `SOLID → Loft`, select `Sketch 1` & `Sketch 2`, check `Ruled` & `Solid`, operation `new`, commit `OK`, and click `Fit All`.
- **Expected On-Screen View:** Shaded 3D tapered square frustum (`Loft 1`) rising cleanly from `Z = 0` (`20×20 mm`) to `Z = 30 mm` (`10×10 mm`) aligned with `Datum Plane 1` and `Datum Axis 1`.
- **State Check:** `tree-feature-feat-6` (`Loft 1`), volume readout matches exact analytical frustum `7000.00 mm³` (`(30/3)·(400+100+200)`), `webgl-status` = `OK (0)`.

### Step `05-04` — `LinearPattern` (`2×2` Bodies) & `Mirror` Across Origin `YZ` Plane
- **Action:** Create seed `Box 2` (`10×10×10 mm` at `[35, 0, 0]`, `1000.00 mm³`), open `SOLID → Linear Pattern` (`2` along `+X` spacing `18`, enable Dir 2 `2` along `+Y` spacing `18`, mode `bodies`, include seed → `+4000 mm³`), then open `SOLID → Mirror` across `origin:YZ` (`keepOriginal`, `new` → `+4000 mm³`), and click `Fit All`.
- **Expected On-Screen View:** Central tapered `Loft 1` frustum flanked symmetrically on `+X` and `-X` by two mirrored `2×2` grids of shaded `10×10×10 mm` cubes (`8` cubes + `1` frustum).
- **State Check:** `tree-feature-feat-8` (`Linear Pattern 1`), `tree-feature-feat-9` (`Mirror 1`), total volume = `15000.00 mm³` (`7000.00 + 8000.00`), `webgl-status` = `OK (0)`.

### Step `05-05` — Tapered `Sweep 1` (Linear Scale `1.0 → 0.5`) Along Vertical Spine
- **Action:** Create profile `Sketch 3` (`6×6 mm` centered on `Datum Plane 1` at `Z = 30 mm`, picked via FeatureManager `tree-feature-feat-3`), create spine `Sketch 4` on Origin `Front (XZ)` (single vertical line dimensioned `30 mm`). Open `SOLID → Sweep`, select profile `Sketch 3`, spine `sketchEntities` (`Sketch 4`), scaling law `linear` (`1.0 → 0.5`), operation `new`, commit `OK`, and click `Fit All`.
- **Expected On-Screen View:** Tapered square spire (`Sweep 1`, `6×6 → 3×3 mm`, height `30 mm`) rising cleanly atop `Loft 1`, with `Linear Pattern 1` and `Mirror 1` flanking both sides.
- **State Check:** `tree-feature-feat-12` (`Sweep 1`), volume increases by exact tapered sweep frustum `+630.00 mm³` (`(30/3)·(36+9+18)`) → `15630.00 mm³`, `webgl-status` = `OK (0)`.

### Step `05-06` — `CircularPattern` (`3×` Around `DatumAxis 1`) & Keyboard `Undo`/`Redo`
- **Action:** Create offset `Box 3` (`8×8×25 mm` at `[-4, -40, 0]`, `1600.00 mm³`), open `SOLID → Circular Pattern`, target `Box 3`, axis `datumAxis:feat-4`, count `3`, `equalFullCircle`, mode `bodies`, include seed (`+4800 mm³` total), commit `OK`. Verify `Ctrl+Z` removes `Circular Pattern 1` and `Ctrl+Y` restores it identically, then click `Fit All`.
- **Expected On-Screen View:** Complete M3.1c-2 showcase with central `Loft 1` + tapered `Sweep 1` spire, mirrored `2×2` `Linear Pattern` arrays, and `3×` radially spaced `Circular Pattern 1` columns (`120°` apart) around `Datum Axis 1`.
- **State Check:** `tree-feature-feat-14` (`Circular Pattern 1`), Undo/Redo volume verified, final volume = `20430.00 mm³` (`15630.00 + 4800.00`), `webgl-status` = `OK (0)`, `0` console/page errors.
