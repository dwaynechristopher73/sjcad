# Hands-On Script 35 — Wave 32 Phase 32B (Option A): Leathercraft Zipper-Channel/Corners & Rolled-Handle/D-Ring Box-X Studio

- **Script ID:** `35-w32-leather-closures-handle-anchor`
- **Source:** [`packages/app/handson/scripts/35-w32-leather-closures-handle-anchor.handson.ts`](../../../packages/app/handson/scripts/35-w32-leather-closures-handle-anchor.handson.ts)
- **Goldens:** `docs/handson/goldens/35-w32-leather-closures-handle-anchor/` (`4` PNGs: `35-01`..`35-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `34/34` historical golden dirs `01`–`34`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`35-01`** | Nominal `BaseL1`/`BaseL2`/`BaseL3` Full Closure Workbench PASS, `4`-Pattern SVG Preview & `0.000 µm` Unit Parity | Opens `LEATHER -> Studio -> Leathercraft`, selects `Zipper Channel, Rolled Handle & D-Ring Box-X` (`full-closure-workbench`), builds the `4`-pattern set (`EQ-LEATH-018` / `EQ-LEATH-019`, `Zip size-5`, `Win 10.8 mm`, `Handle 48.9 mm`, `Chape ok · SF 2.81`), and cycles `mm -> in -> µm -> mm` proving `0.000 µm` parity across all `5` linear inputs (`25.0`, `2.5`, `10.0`, `75.0`, `25.0`). |
| **`35-02`** | Cobra Standard Foot Collision (`Trap L17a`) & `#8` Metal `12 mm` Tight Corner Teeth-Jam (`Trap L18a`) FAIL Guards | Switches `leather-closure-mode` to `zipper-channel-corners`, triggers `Trap L17a` (`standard-harness-5.0` foot, `2.0 mm` window clearance, `0 mm` straight corner -> `Foot HIT` FAIL), then triggers `Trap L18a` (`size-8` metal, `narrow-zipper-3.2` foot, `2.5 mm` clearance, `12 mm` corner radius -> `teeth-jam-fail`). |
| **`35-03`** | Rolled-Handle `30 mm` Arch Underside Buckle (`Trap L20b`) & Oversized Chape Jam / Overload (`Trap L21b`) FAIL Guards | Switches `leather-closure-mode` to `handle-chape-anchor`, types `30 mm` arch radius (`underside-buckle-fail`), `26.5 mm` chape width (`chape-jam-fail`), selects `double-bar` stitch pattern, and types `1200 N` load (`structural-overload-fail`), verifying FAIL readout and live `2`-pattern SVG CAM preview. |
| **`35-04`** | Restore `wallet` Template, Hide Closure Controls & Close `StudioDrawer` | Switches `leather-template-select` back to `wallet` proving `leather-closure-controls` hides cleanly (zero-drift default UI across `01`–`34`), and closes `StudioDrawer` (`WebGL: OK (0)`). |
