# Hands-On Script 33 — Wave 30 Phase 30B (Option C): High-Speed Trochoidal/RCTF Slot Milling, Endmill Deflection & Altintas-Budak Chatter SLD

- **Script ID:** `33-w30-cam-highspeed-trochoidal-sld`
- **Source:** [`packages/app/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.handson.ts`](../../../packages/app/handson/scripts/33-w30-cam-highspeed-trochoidal-sld.handson.ts)
- **Goldens:** `docs/handson/goldens/33-w30-cam-highspeed-trochoidal-sld/` (`4` PNGs: `33-01`..`33-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `32/32` historical golden dirs `01`–`32`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`33-01`** | Nominal Haas Mini Mill Al 6061-T6 Trochoidal+SLD PASS, 3D Overlay & `0.000 µm` Unit Parity | Opens `CAM` Workbench, selects `High-Speed Trochoidal, Deflection & Chatter SLD` (`T3: 10mm 4F Flat`, `Al 6061-T6`, `a_p = 8 mm`, `a_e = 1 mm`), generates the combined `EQ-CAM-014` / `EQ-CAM-015` plan (`RCTF 1.667×`, `corner ok`, `stable-lobe-pocket`, `sweet 10000 RPM`, 3D trochoidal loop overlay), and cycles `mm -> in -> µm -> mm` proving `0.000 µm` parity on all `4` linear inputs (`cam-hs-slot-width-mm`, `cam-hs-slot-length-mm`, `cam-hs-corner-radius-mm`, `cam-hs-stickout-mm`). |
| **`33-02`** | Corner Choke (`Trap C2b` `R_c = 5.1 mm`) & Uncompensated Rubbing (`Trap C1a`) FAIL Interlocks | Types internal corner radius `5.1 mm` (`<= 1.05 R_t`) proving `corner-choke-fail` (`data-state="invalid"`, `data-passed="false"`), then restores `12 mm`, switches to `Stainless 304 / 316L` (`a_e = 0.8 mm`) with `Apply RCTF` unchecked proving `rubbing-work-hardening-fail` (`RCTF 1.000×`, `data-state="invalid"`). |
| **`33-03`** | Bridgeport Series I Manual DRO-Only Sheet Emission (`OR-04`: `0` Forbidden G/M Tokens) | Restores `Al 6061-T6` and `Apply RCTF` (`a_p = 3 mm`, `a_e = 1 mm`), switches machine preset to `Bridgeport Series I`, emits the manual DRO-only Markdown sheet (`.md`), and verifies `data-state="valid"`, `data-passed="true"`, and `data-forbidden-tokens="0"`. |
| **`33-04`** | Restore `2d-contour`, Hide High-Speed Controls, Clear Overlay & Close `CamPanel` | Switches `cam-strategy-select` back to `2d-contour` proving `cam-highspeed-controls` hides cleanly (zero-drift default UI), clicks `Clear Overlay`, and closes `CamPanel` (`WebGL: OK (0)`). |
