# Hands-On Script 29 — Wave 26 Phase 26B (Option A): Leathercraft Contoured Frustum Belts, Graded Hide-Yield BOM & Edge-Lacing Spiral Disc CAM

- **Script ID:** `29-w26-leather-production-studio`
- **Source:** [`packages/app/handson/scripts/29-w26-leather-production-studio.handson.ts`](../../../packages/app/handson/scripts/29-w26-leather-production-studio.handson.ts)
- **Goldens:** `docs/handson/goldens/29-w26-leather-production-studio/` (`4` PNGs: `29-01`..`29-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `28/28` historical golden dirs `01`–`28`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`29-01`** | Contoured Frustum Belt (`US 36`, `10°`) Concentric-Arc SVG Preview & `41.0 mm` Stitch Differential | Opens `LEATHER -> Studio -> Leathercraft`, selects `Production Grading, Lacing & Hide Yield` (`contoured-belt`, `US 36`, `10°`), clicks `Build Pattern`, verifying concentric-arc SVG preview, exact `41.001 mm` inner-vs-outer stitch differential (`Trap L5`), `4.60×` Double Bend interlock gain, and deterministic Markdown cut-sheet. |
| **`29-02`** | Graded Size-Run & Double Bend `4.60×` Interlock Yield + Zero-Fabrication BOM | Switches `leather-prod-mode` to `graded-size-run` on `Double Bend` (`18.1641 ft²`), clicks `Build Pattern`, verifying `4.60×` concentric-arc interlock packing (`Trap L9`) and Zero-Fabrication BOM (`costStatus="unpriced_todo_owner"`, `tonnageStatus="unknown_factor"`, `Trap L10`). |
| **`29-03`** | Edge-Lacing `2-Yard` Splice Schedule & Kerf-Compensated Spiral Disc CAM | Switches `leather-prod-mode` to `lacing-spiral-disc`, clicks `Build Pattern`, verifying `2-yard rule` multi-strand splice schedule (`strands >= 2`, `splices >= 1`, `Trap L7`) and live 2-pattern laced-panel + Archimedean spiral lace-disc SVG CAM preview. |
| **`29-04`** | Restore `wallet` Template, Hide Production Controls & Close `StudioDrawer` | Switches `leather-template-select` back to `wallet` confirming `leather-production-controls` hides cleanly (zero-drift default UI), and closes `StudioDrawer` (`WebGL: OK (0)`). |
