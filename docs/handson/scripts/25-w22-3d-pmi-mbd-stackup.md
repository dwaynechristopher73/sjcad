# Hands-On Script 25 — Wave 22 Phase 22B (Option C): Interactive 3D PMI Viewport Annotations & Live `H-04` Tolerance Stack-Up Link (True MBD)

- **Script ID:** `25-w22-3d-pmi-mbd-stackup`
- **Source:** [`packages/app/handson/scripts/25-w22-3d-pmi-mbd-stackup.handson.ts`](../../../packages/app/handson/scripts/25-w22-3d-pmi-mbd-stackup.handson.ts)
- **Goldens:** `docs/handson/goldens/25-w22-3d-pmi-mbd-stackup/` (`4` PNGs: `25-01`..`25-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `24/24` historical golden dirs `01`–`24`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`25-01`** | Activate 3D PMI Viewport Annotations & Live `H-04` Green `PASS` | Opens `MachineryPanel -> HLR -> D-02 Ph. 2`, selects `3D PMI + H-04 Stack-Up (MBD)`, clicks `Show 3D PMI & Evaluate H-04`, verifying live 3D `[A][B][C]` datum flags, GD&T callout badges, SVG leaders (`0` extra WebGL draw calls), and green `H-04 PASS` (`Cp`/`Cpk`) readout. |
| **`25-02`** | Real Pointer Orbit Re-Projection & Click-to-Highlight Linked Contributor | Performs real middle-mouse pointer orbit drag across the 3D canvas proving GPU-composited `translate3d` 3D PMI badges & leaders track rotated B-Rep faces smoothly, then clicks `pmi-3d-callout-FCF_UI_PRIMARY` highlighting its linked `H-04` contributor row. |
| **`25-03`** | `0.000 µm` Unit Parity, Live `0.025 -> 0.250 mm` `PASS -> FAIL` Flip & Synced `STEP AP242 + PMI` Export | Cycles `mm -> in -> um -> mm` proving `0.000 µm` drift on `LSL`/`USL`/`Actual Size`, widens `mach-d02-gdt-tol` to `0.250 mm` flipping `H-04` live `PASS -> FAIL`, and exports synchronized `STEP AP242 + PMI` (`X-04` + `CAx-IF GVP v4.6`). |
| **`25-04`** | Clear 3D PMI Overlay, Restore `multi-sheet` & Clean Close | Clicks `Clear 3D PMI Overlay` hiding `pmi-3d-layer` & `pmi-3d-svg`, switches `mach-d02-sheet-mode` back to `multi-sheet` hiding `mach-pmi-3d-controls`, and closes `MachineryPanel` cleanly (`WebGL: OK (0)`). |
