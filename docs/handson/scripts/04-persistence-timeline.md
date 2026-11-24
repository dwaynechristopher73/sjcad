# Hands-On Script `04-persistence-timeline` — `INFRA-PERSIST-1` Autosave, Feature Suppress, Timeline Rollback & `.sjcad.json` Round-Trip

- **Script ID:** `04-persistence-timeline`
- **Executable Driver:** `packages/app/handson/scripts/04-persistence-timeline.handson.ts`
- **Golden Directory:** `docs/handson/goldens/04-persistence-timeline/`
- **Viewport:** `1280×720` (`deviceScaleFactor: 1`)
- **Input Rules (ADR `013` §6):** Real pointer moves/clicks (`steps: 12`) and keyboard input in headed Chromium only; `0` `window.__*` hooks, `0` synthetic Worker RPC bypasses.

---

## Numbered Steps

### Step `04-01` — Build Multi-Feature Part & Verify Autosave `Saved` Pill
- **Action:** Edit starter `Box 1` width `20 → 30 mm` (`36000.00 mm³`), create `Cylinder 1` (`R = 10 mm, H = 30 mm`, `9424.78 mm³`), click `Fit All`, and wait for the header autosave pill (`autosave-status`) to report `saved`.
- **Expected On-Screen View:** Shaded `30×30×40 mm` `Box 1` and `Cylinder 1` framed cleanly in `Iso` view; header displays green `Saved` autosave pill; FeatureManager & Timeline list `2 features (2 visible)`.
- **State Check:** `autosave-status[data-autosave-state="saved"]`, volume readout = `45424.78 mm³`, `webgl-status` = `OK (0)`, `0` console/page errors.

### Step `04-02` — FeatureManager Suppress Toggle Visually Hides `Cylinder 1`
- **Action:** Click the FeatureManager suppress toggle (`tree-suppress-feat-2`) on `Cylinder 1`.
- **Expected On-Screen View:** `Cylinder 1` disappears from the 3D viewport leaving only `Box 1` (`36000.00 mm³`); `Cylinder 1` appears dimmed/suppressed in both the FeatureManager row and Timeline chip.
- **State Check:** `tree-feature-feat-2[data-suppressed="true"]`, `timeline-chip-feat-2[data-suppressed="true"]`, volume readout = `36000.00 mm³`, `webgl-status` = `OK (0)`.

### Step `04-03` — Unsuppress & Move Interactive Timeline Rollback Bar Before `Cylinder 1`
- **Action:** Click `tree-suppress-feat-2` to unsuppress `Cylinder 1` (confirming `45424.78 mm³`), then click the interactive Timeline Rollback slot (`timeline-rollback-target-feat-1`) immediately after `Box 1`.
- **Expected On-Screen View:** Highlighted amber vertical Rollback bar sits immediately after `1 Box 1` in the Timeline; `Cylinder 1` appears rolled-back in both the FeatureManager and Timeline; 3D viewport shows only `Box 1` (`36000.00 mm³`).
- **State Check:** `timeline-rollback-bar[data-rollback-feature-id="feat-1"]`, `timeline-chip-feat-2[data-rolled-back="true"]`, volume readout = `36000.00 mm³`, `webgl-status` = `OK (0)`.

### Step `04-04` — Restore End-of-Part Rollback, Save `.sjcad.json`, & Reset via `New`
- **Action:** Click `timeline-rollback-end` (confirming `Cylinder 1` restores at `45424.78 mm³`), click header `Save` (`file-save-btn`) capturing the valid `schemaVersion: 1` `.sjcad.json` download, then click header `New` (`file-new-btn`) and `Fit All`.
- **Expected On-Screen View:** Clean reset default part showing only starter `Box 1` (`20×30×40 mm`, `24000.00 mm³`, `1 feature (1 visible)`) in viewport, FeatureManager, and Timeline.
- **State Check:** Saved JSON validates `format: "sjcad-document"` & `schemaVersion: 1` with `2` features; reset document shows `1 feature` & `24000.00 mm³`, `webgl-status` = `OK (0)`.

### Step `04-05` — Open Saved `.sjcad.json` Round-Trip Restores Exact 2-Feature Part
- **Action:** Load the saved `.sjcad.json` payload through the header `Open` file input (`file-open-input`), wait for Worker rebuild, and click `Fit All`.
- **Expected On-Screen View:** Exact `30×30×40 mm` `Box 1` + `Cylinder 1` restored cleanly in `Iso` view with `2 features (2 visible)`, hidden error banner, and exact metric volume (`45424.78 mm³`).
- **State Check:** `tree-feature-feat-1` (`Box 1`), `tree-feature-feat-2` (`Cylinder 1`), `document-alert-banner` hidden, volume readout = `45424.78 mm³`, `webgl-status` = `OK (0)`.
