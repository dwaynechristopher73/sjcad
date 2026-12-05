# Layer 2 Hands-On Visual Verification Spec — Script `20`: Wave 17 (`D-02` / `G-08`) Dimensioned 2D Technical Drawings & Zero-Dep 1:1 PDF 1.4

- **Script:** `packages/app/handson/scripts/20-w17-technical-drawings.handson.ts`
- **Goldens:** `docs/handson/goldens/20-w17-technical-drawings/` (`20-01.png` .. `20-04.png`)
- **Governance:** ADR `009`, ADR `013` §6 (`0` `window.__*` hooks, real pointer/keyboard input only, `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, mandatory `--prove-failure` blank-draw negative control)
- **Wave / Milestone:** Wave 17 Phase 17B Track D (`W17-APP-INTEGRATION-AND-V1-6`, ADR `029` §4.2, Brief `H13-T1`, `H13-T5`)

## Steps

| Step | Title | User Actions | Expected Visual Verification |
| :---: | :--- | :--- | :--- |
| `20-01` | Open `MachineryPanel -> HLR 2D Drawing` & Generate Dimensioned `ISO-A3` Sheet (`D-02`) | Click `MACHINERY` ribbon tab, switch to `HLR 2D Drawing`, click `<summary>` to expand `Dimensioned Technical Drawing Sheet (D-02 — PDF / SVG / DXF)`, select `ISO-A3` + `Auto (ISO 5455)` + `Auto Dimensions`, click `Generate Drawing Sheet (D-02)` | Bordered `ISO-A3` SVG technical drawing sheet rendered in preview showing multi-view projections, ISO 129-1 auto dimensions, title block, and status line with view/dimension/BOM counts |
| `20-02` | Enable Planar `Section A-A` & Magnified `Detail B (2:1)` | Check `Section A-A` and `Detail B`, confirm `Detail Magnification (× base scale)` is `2:1`, click `Generate Drawing Sheet (D-02)` | Updated bordered drawing sheet displaying `SECTION A-A` with ISO 128-50 45° scanline hatching and circular `DETAIL B (2:1)` magnified view (`hatch > 0`, `views >= 6`) |
| `20-03` | `mm -> in -> mm` `0.000 µm` Parity & 1:1 `PDF 1.4` Export | Enter `Detail R = 15 mm`, switch top-bar display unit `mm -> in -> mm` proving `0.000 µm` round-trip drift (`15 mm <-> 0.590551181102362 in <-> 15 mm`), click `Export Drawing PDF (1:1)` | Green verified export status reporting deterministic `1:1 PDF 1.4` filename and byte count with units restored cleanly to `mm` |
| `20-04` | Gearbox Subassembly `Active Assembly` Drawing Sheet with `A-07` BOM Table | Switch to `Mates & Clash`, load `Gearbox Subassembly`, return to `HLR 2D Drawing`, select `Active Assembly (with A-07 BOM)` source, click `Generate Drawing Sheet (D-02)` | 3D viewport showing Gearbox Subassembly and drawing sheet SVG preview displaying multi-part assembly projections plus populated `A-07` BOM table (`BOM >= 2`, `WebGL: OK (0)`, `0` console/page errors) |
