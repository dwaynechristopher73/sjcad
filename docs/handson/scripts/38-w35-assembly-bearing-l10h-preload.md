# Hands-On Script 38 — Wave 35 Phase 35B (Option B): Rolling-Element Bearing ISO 281 `L10h`/`L_nmh` & Duplex Preload/Thermal Bench

- **Script ID:** `38-w35-assembly-bearing-l10h-preload`
- **Source:** [`packages/app/handson/scripts/38-w35-assembly-bearing-l10h-preload.handson.ts`](../../../packages/app/handson/scripts/38-w35-assembly-bearing-l10h-preload.handson.ts)
- **Goldens:** `docs/handson/goldens/38-w35-assembly-bearing-l10h-preload/` (`4` PNGs: `38-01`..`38-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `37/37` historical golden dirs `01`–`37`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`38-01`** | Nominal `BaseB1`/`BaseB2` Bearing ISO 281 + Duplex `DB` Preload Full Workbench PASS & 1:1 Section SVG | Opens `MACHINERY -> Machinery Workbench -> HLR 2D Drawing`, selects `Rolling-Element Bearing ISO 281 L10h & Preload / Thermal Bench`, clicks `Generate Orthographic HLR` verifying `7008-C-15deg` `DB` Full Workbench `PASS` (`Lnmh = 22559.0 h`, `Fpr = 576.9 N`, `Flift = 1631.6 N`, `Cop = 6.01 µm`, `sourceTag = reference-default`) and 1:1 duplex bearing cross-section SVG preview. |
| **`38-02`** | `DF` Face-to-Face Heavy Thrust (`2400 N`) Bearing B Preload Lift-Off FAIL Guard & Updated `DF` Cross-Section | Switches `mach-brg-mode` to `duplex-preload-thermal`, `mach-brg-arrangement` to `DF`, and enters `2400 N` into `mach-brg-axial-load-n`, clicking `Generate Orthographic HLR` proving `Bearing B preload lift-off` FAIL (`data-passed="false"`) and updated `DF` contact-angle SVG section. |
| **`38-03`** | `0.000 µm` Unit Toggle Parity Across All `3` Linear Bearing Inputs + 1:1 `AC1015` DXF & Zero-G-Code Markdown Calc Sheet Export | Cycles `display-unit-select` through `mm -> in -> µm -> mm` proving `0.000 µm` parity across `mach-brg-span-mm` (`100`), `mach-brg-shaft-fit-mm` (`0.010`), and `mach-brg-housing-fit-mm` (`0.000`), then exports 1:1 `AC1015` DXF (`bearings-duplex-preload-thermal.dxf`) and zero-G-code Markdown inspection sheet (`bearings-duplex-preload-thermal-calc-sheet.md`). |
| **`38-04`** | Restore `active-document`, Hide Bearing Controls & Close `MachineryPanel` | Switches `mach-hlr-source` back to `active-document` proving `mach-mechanisms-controls`, `mach-springs-controls`, and `mach-bearings-controls` all hide cleanly (zero-drift default UI), and closes `MachineryPanel` (`WebGL: OK (0)`). |
