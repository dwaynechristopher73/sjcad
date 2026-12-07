# Layer 2 Hands-On Visual Verification Spec — Script `22`: Wave 19 (`D-02` Ph. 2) GD&T Feature Control Frames, Datum Triangles, Multi-Sheet PDF 1.4 & Bridgeport DRO Hole Table

- **Script:** `packages/app/handson/scripts/22-w19-gdt-multisheet-dro.handson.ts`
- **Goldens:** `docs/handson/goldens/22-w19-gdt-multisheet-dro/` (`22-01.png` .. `22-04.png`)
- **Governance:** ADR `009`, ADR `013` §6 (`0` `window.__*` hooks, real pointer/keyboard input only, `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, mandatory `--prove-failure` blank-draw negative control)
- **Wave / Milestone:** Wave 19 Phase 19B Track D (`W19-APP-INTEGRATION-AND-V1-8`, ADR `031` §4.2, Brief `H15-T1`, `H15-T5`)

## Steps

| Step | Title | User Actions | Expected Visual Verification |
| :---: | :--- | :--- | :--- |
| `22-01` | Open `MachineryPanel -> HLR` & Generate Sheet 1 (`GD&T FCF + Datums [A][B][C]`) | Click `MACHINERY` ribbon tab, switch to `HLR 2D Drawing`, click `<summary>` to expand `GD&T Feature Control Frames, Multi-Sheet PDF & DRO Hole Table (D-02 Ph. 2)`, enable `GD&T FCF + Datums [A][B][C]` and `DRO Hole Table`, select `Position`, `MMC`, `2-Sheet (Views + DRO/BOM)`, click `Generate Multi-Sheet Pack` | Bordered `ISO-A3` Sheet `1/2` SVG preview displaying multi-view projections, ISO 1101 / ASME Y14.5 GD&T feature control frames, filled equilateral Datum triangles `[A][B][C]`, and status line showing `Sheet 1/2 · GD&T · Datums` |
| `22-02` | Switch `Preview Sheet` to Sheet 2 (`Bridgeport Series I DRO Hole Table + BOM`) | Select `Sheet 2 (DRO Table + BOM)` in `Preview Sheet` dropdown | Preview updated to Sheet `2/2` displaying Bridgeport Series I DRO XY Hole Coordinate Table, Bolt-Circle summary, and `A-07` BOM schedule |
| `22-03` | `mm -> in -> um -> mm` `0.000 µm` Parity & 1:1 Multi-Sheet `PDF 1.4` Export | Enter `Tol = 0.025 mm`, switch top-bar display unit `mm -> in -> um -> mm` proving `0.000 µm` round-trip drift (`0.025 mm <-> 0.00098425... in <-> 25 um <-> 0.025 mm`), click `Export Multi-Sheet PDF (1:1)` | Green verified export status reporting deterministic `1:1 Multi-Sheet PDF 1.4` `-2sh.pdf` filename and byte count (`'SJ Cad 1.8.0'`, `0` G-code tokens) with units restored cleanly to `mm` |
| `22-04` | Active Assembly Multi-Sheet GD&T + BOM Pack & Clean `MachineryPanel` Close | Switch to `Mates & Clash`, load `Gearbox Subassembly`, return to `HLR 2D Drawing`, select `Active Assembly (with A-07 BOM)` source, generate Multi-Sheet GD&T + BOM pack (`BOM >= 2`), close `MachineryPanel` cleanly | `MachineryPanel` closed cleanly with `Gearbox Subassembly` rendered crisp in 3D WebGL viewport (`WebGL: OK (0)`, `0` console/page errors) |
