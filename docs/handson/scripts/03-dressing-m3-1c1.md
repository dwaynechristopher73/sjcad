# Hands-On Script `03-dressing-m3-1c1` — Milestone 3.1c-1 Solid Dressing (`Fillet`, `Chamfer`, `Shell`, `Boolean`)

- **Script ID:** `03-dressing-m3-1c1`
- **Executable Driver:** `packages/app/handson/scripts/03-dressing-m3-1c1.handson.ts`
- **Golden Directory:** `docs/handson/goldens/03-dressing-m3-1c1/`
- **Viewport:** `1280×720` (`deviceScaleFactor: 1`)
- **Input Rules (ADR `013` §6):** Real pointer moves/clicks (`steps: 12`) and keyboard input in headed Chromium only; `0` `window.__*` hooks, `0` synthetic Worker RPC bypasses.

---

## Numbered Steps

### Step `03-01` — Real 3D Edge Pick & `Fillet` (`R = 2.5 mm`) on Starter `Box 1`
- **Action:** From starter `Box 1` (`20×30×40 mm`, `24000.00 mm³`), click `SOLID → Fillet`, pick the visible front-center vertical edge (`L = 40 mm`) directly on the 3D viewport canvas via real pointer move/click (no test hooks), type radius `2.5`, click `OK`, and click `Fit All`.
- **Expected On-Screen View:** Shaded `Box 1` in `Iso` view with a smooth cylindrical `R = 2.5 mm` rounded fillet along its front vertical edge; FeatureManager & Timeline display `Box 1` and `Fillet 1` (`2 features`).
- **State Check:** `tree-feature-feat-2` contains `Fillet 1`, volume readout matches `23946.35 mm³` (`24000 - (1 - π/4)·2.5²·40`), `webgl-status` = `OK (0)`, `0` console/page errors.

### Step `03-02` — Real 3D Edge Pick & `Chamfer` (`2.5 mm` Symmetric)
- **Action:** Click `SOLID → Chamfer`, pick the visible right silhouette vertical edge (`L = 40 mm`) directly on the 3D viewport canvas via real pointer move/click, select mode `symmetric`, type distance `2.5`, click `OK`, and click `Fit All`.
- **Expected On-Screen View:** Shaded solid displaying both the front rounded fillet and a crisp 45° beveled chamfer along the right vertical edge; FeatureManager & Timeline display `Fillet 1` and `Chamfer 1` (`3 features`).
- **State Check:** `tree-feature-feat-3` contains `Chamfer 1`, volume readout matches `23821.35 mm³` (`23946.35 - 0.5·2.5²·40`), `webgl-status` = `OK (0)`.

### Step `03-03` — Real 3D Top Face Pick & Inward `Shell` (`1.5 mm`)
- **Action:** Click `SOLID → Shell`, pick the visible top planar face (`Z = 40 mm`) directly on the 3D viewport canvas via real pointer move/click, type thickness `1.5`, select direction `inward`, click `OK`, and click `Fit All`.
- **Expected On-Screen View:** Hollow thin-walled (`1.5 mm`) open-top enclosure preserving both the rounded fillet and beveled chamfer inside and out; FeatureManager & Timeline list `Shell 1` (`4 features`).
- **State Check:** `tree-feature-feat-4` contains `Shell 1`, volume drops cleanly into `(5500, 7000) mm³`, `webgl-status` = `OK (0)`.

### Step `03-04` — Standalone `Boolean` Subtract & Keyboard `Undo`/`Redo` (`Ctrl+Z`/`Ctrl+Y`)
- **Action:** Create overlapping cutting `Box 2` (`10×10×50 mm` at `[5, 10, 0]`), click `SOLID → Boolean`, choose operation `subtract`, base `Shell 1`, toggle tool `Box 2`, commit `OK`. Press `Ctrl+Z` (confirming `Boolean 1` is removed and volume rises by `+5000 mm³`) and `Ctrl+Y` (confirming `Boolean 1` returns cleanly), then click `Fit All`.
- **Expected On-Screen View:** Hollow filleted & chamfered shell with a crisp `10×10 mm` square through-cut punched through its `1.5 mm` bottom floor; FeatureManager & Timeline show `Boolean 1` (`6 features`).
- **State Check:** `tree-feature-feat-6` contains `Boolean 1`, volume matches `shellVol - 150.00 mm³` within `1.0 mm³`, `webgl-status` = `OK (0)`, `0` console/page errors.
