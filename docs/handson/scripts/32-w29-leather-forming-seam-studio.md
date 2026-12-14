# Hands-On Script 32 — Wave 29 Phase 29B (Option A): Leathercraft Wet-Molding Tooling, Turned-Bag Corner Darts & Seam Tension Balance Studio

- **Script ID:** `32-w29-leather-forming-seam-studio`
- **Source:** [`packages/app/handson/scripts/32-w29-leather-forming-seam-studio.handson.ts`](../../../packages/app/handson/scripts/32-w29-leather-forming-seam-studio.handson.ts)
- **Goldens:** `docs/handson/goldens/32-w29-leather-forming-seam-studio/` (`4` PNGs: `32-01`..`32-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `31/31` historical golden dirs `01`–`31`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`32-01`** | Wet-Molding Tooling (`LG-4` Baseline A, `3` Patterns + SVG Preview) & `0.000 µm` Unit Parity | Opens `LEATHER -> Studio -> Leathercraft`, selects `Wet-Molding Tooling, Corner Darts & Seam Balance` (`wet-mold-tooling`, `16 mm` draw depth, `8°` draft), builds the `3`-pattern blank/trim/clamp-frame set (`EQ-LEATH-016`, `Cavity ok`, `Stretch 17.8%`, `Thin 23.6%`), and cycles `mm -> in -> µm -> mm` proving `0.000 µm` parity on `leather-form-buck-depth-mm`, `leather-form-corner-radius-mm`, and `leather-form-piping-mm`. |
| **`32-02`** | Turned-Bag Corner-Dart Relief (`7` Darts/Corner) & Wrapped Piping Bias Strip SVG Preview | Switches `leather-form-mode` to `turned-gusset-darts`, builds Baseline B (`EQ-LEATH-017`, `2` patterns, `Turn ok`, `7` V-darts/corner, `Pipe 26.4 mm`), and verifies the live 2-part darted bag panel + piping bias strip SVG CAM preview. |
| **`32-03`** | Cobra Class 4 Lockstitch Tension Balance (`Trap L16` `22 N` `knots-on-top` FAIL -> `10.14 N` `balanced` PASS Flip) | Switches `leather-form-mode` to `seam-tension-balance`, types `22 N` upper tension confirming `knots-on-top` FAIL (`z* < 0.35` against default `10 N` bobbin tension), then types `10.14 N` confirming centered `balanced` PASS (`z* = 0.5001`, `Needle ok`) and deterministic Markdown seam capacity sheet. |
| **`32-04`** | Restore `wallet` Template, Hide Forming Controls & Close `StudioDrawer` | Switches `leather-template-select` back to `wallet` proving `leather-forming-controls` hides cleanly (zero-drift default UI), and closes `StudioDrawer` (`WebGL: OK (0)`). |
