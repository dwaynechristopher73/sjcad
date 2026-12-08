# Layer 2 Hands-On Visual Verification Report — Wave 21 Phase 21B Track C (`W21-APP-INTEGRATION-AND-V1-10`)

- **Date:** `2026-12-08`
- **Branch:** `feat/wave-21-track-c` (base `21de3da`, post-Phase-21A `origin/main`)
- **Verified Commits:** Code `3be6ac6` + Dedicated Atomic Goldens `fb5baec`
- **Static Zero-Hook Guard:** `PASS` (`24` script files audited, `0` `window.__*` hooks)
- **Immutable Harness Thresholds:** `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005` (`packages/app/handson/harness.ts` 100% untouched)

---

## 1. Full Suite `01`–`24` Summary (`SJCAD_HANDSON_SLOWMO=40 npm run test:handson`)

- **Result:** **`107 / 107 PASS`** (`PASS=107 | PROVED_FAIL=0 | NEW=0 | FAIL=0`, `0` WebGL/console/page errors)
- **Historical Golden Integrity (`23 / 23` Untouched):**
  - `git diff --name-only origin/main..HEAD -- docs/handson/goldens/` touches **strictly** `docs/handson/goldens/24-w21-millturn-cy-subspindle/24-0{1..4}.png`.
  - All **`23 / 23`** historical golden directories (`01`–`23`) remain **100% untouched** (`21-w18-turning-cam` steps `21-01..21-04` = `0.0000% (0 px)` across all 4 steps; `12-w8-cam-workbench` steps `12-01..12-04` = `PASS` with `0.1347%` / `0.0000%` / `0.0001%` / `0.0000%`; `22-*` and `23-*` = `0.0000% (0 px)`).

---

## 2. New Layer 2 Script `24` (`24-w21-millturn-cy-subspindle.handson.ts`) & Mandatory `--prove-failure` Negative Control

- **Spec:** `docs/handson/scripts/24-w21-millturn-cy-subspindle.md`
- **Goldens (Dedicated Atomic Commit `fb5baec`):** `docs/handson/goldens/24-w21-millturn-cy-subspindle/24-0{1..4}.png` (all 4 full-size PNGs visually inspected via `read_file`)
- **Mandatory `--prove-failure` Blank-Draw Negative Control:** **`4 / 4 PROVED_FAIL`**

| Step | Title | `--prove-failure` Diff | Full Suite Diff | WebGL |
| :---: | :--- | :---: | :---: | :---: |
| `24-01` | Reveal Contextual `cam-millturn-controls` & Generate C-Axis Polar Hex (`G112`/`G12.1`) + Emerald Quills | `PROVED_FAIL` (`5.6117%`, `51,717 px`) | `PASS` (`0.0000%`, `0 px`) | `OK (0)` |
| `24-02` | `mm -> in -> um -> mm` `0.000 µm` Parity & Y-Axis Slot + Sync Sub-Spindle Transfer (`G55`) | `PROVED_FAIL` (`4.4348%`, `40,871 px`) | `PASS` (`0.0000%`, `0 px`) | `OK (0)` |
| `24-03` | Post Haas (`G112`/`G199`) & Fanuc (`G12.1`/`M213`) Mill-Turn NC (`H-07 MILL-TURN PASS · safety 8/8 · gouges 0`) | `PROVED_FAIL` (`4.4408%`, `40,926 px`) | `PASS` (`0.0000%`, `0 px`) | `OK (0)` |
| `24-04` | Restore `turn-swiss-complete` (Contextual Hide), Clear Overlay & Close `CAM Workbench` | `PROVED_FAIL` (`8.3135%`, `76,617 px`) | `PASS` (`0.0000%`, `0 px`) | `OK (0)` |

---

## 3. Full-Size Visual Inspection Notes (`read_file`)

- **`24-01.png`:** Contextual `cam-millturn-controls` cleanly revealed (`Haas ST-10Y Mill-Turn (G112/G199)`, `8 / 2 / 5 / 6 / 3000`, `Sync Sub-Spindle Transfer` unchecked), status reads `H-07 Mill-Turn ready · 1 live op(s) · C-indexes 1 · 19 moves`, cyan 3D C-polar hex path + emerald live-tool orientation quills visible in viewport, `WebGL OK (0)`.
- **`24-02.png`:** Top-bar units restored cleanly to `mm` (`8` and `2` exact, `0.000 µm` drift), `Sync Sub-Spindle Transfer` checked, status reads `H-07 Mill-Turn ready · 2 live op(s) · C-indexes 2 · Sub-Spindle G55 · 36 moves`, amber rapids + cyan Y-slot/sub-spindle path + emerald quills rendered cleanly, `WebGL OK (0)`.
- **`24-03.png`:** `Fanuc 0i-TF / Swiss Lathe (.nc)` active, status reads `H-07 MILL-TURN PASS · safety 8/8 · gouges 0 · fanuc-lathe · tipErr 4.87e-5 mm · sjcad-h07-millturn-swiss-subspindle-complete-fanuc-lathe.nc (121 lines)`, `Download .nc` enabled, live Fanuc header (`SOURCE-TAG: reference-default`, `OR-08 SAFETY: DRY-RUN REQUIRED`) visible, `WebGL OK (0)`.
- **`24-04.png`:** Contextual mill-turn controls hidden on `turn-swiss-complete`, overlay cleared, CAM Workbench closed cleanly, default 3D viewport with `Box 1` and `WebGL OK (0)`.
