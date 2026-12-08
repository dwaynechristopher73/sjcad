# Layer 2 Hands-On Visual Verification Spec — Script `23`: Wave 20 (`X-04`) STEP AP242 Semantic PMI Export & Simultaneous `D-02` Phase 1 + Phase 2 UX

- **Script:** `packages/app/handson/scripts/23-w20-step-ap242-pmi.handson.ts`
- **Goldens:** `docs/handson/goldens/23-w20-step-ap242-pmi/` (`23-01.png` .. `23-04.png`)
- **Governance:** ADR `009`, ADR `013` §6 (`0` `window.__*` hooks, real pointer/keyboard input only, `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, mandatory `--prove-failure` blank-draw negative control)
- **Wave / Milestone:** Wave 20 Phase 20B Track C (`W20-APP-INTEGRATION-AND-V1-9`, ADR `032` §5, Brief `H16-T1`, `H16-T5`)

## Steps

| Step | Title | User Actions | Expected Visual Verification |
| :---: | :--- | :--- | :--- |
| `23-01` | Simultaneous `D-02` Ph. 1 + Ph. 2 Open Accordions (`INBOX.md` UX Fix) | Click `MACHINERY` ribbon tab, switch to `HLR 2D Drawing`, expand BOTH `Dimensioned Technical Drawing Sheet (D-02)` AND `GD&T Feature Control Frames, Multi-Sheet PDF & DRO Hole Table (D-02 Ph. 2)`, edit Part # `SJ-2042` in Phase 1 and configure `Position` / `MMC` / `0.025 mm` in Phase 2 | Both Phase 1 and Phase 2 `<details>` accordions remain simultaneously open (`[open]`), displaying edited Part # `SJ-2042` alongside GD&T Position/MMC/Tolerance controls and `Export STEP AP242 + PMI (X-04)` button |
| `23-02` | Active Part STEP AP242 + Semantic PMI (`X-04`) Export & `0.000 µm` Parity | Verify `mm -> in -> um -> mm` `0.000 µm` round-trip parity on `mach-d02-gdt-tol`, click `Export STEP AP242 + PMI (X-04)`, scroll to `mach-hlr-export-status` | Green verified export status line reporting deterministic `-ap242-pmi.step` filename, datum/FCF counts, `CAx-IF GVP v4.6`, and byte count with display units restored cleanly to `mm` |
| `23-03` | Active Gearbox Assembly STEP AP242 + Semantic PMI (`X-04`) Export | Switch to `Mates & Clash`, load `Gearbox Subassembly`, return to `HLR 2D Drawing`, select `Active Assembly (with A-07 BOM)` source, click `Export STEP AP242 + PMI (X-04)` | 3D WebGL viewport displaying `Gearbox Subassembly` alongside green verified `STEP AP242 + PMI` export status (`CAx-IF GVP v4.6`, `WebGL: OK (0)`) |
| `23-04` | Clean `MachineryPanel` Close | Click `mach-close-btn` to close `MachineryPanel` cleanly | `MachineryPanel` closed cleanly with `Gearbox Subassembly` rendered crisp in full 3D WebGL viewport (`WebGL: OK (0)`, `0` console/page errors) |
