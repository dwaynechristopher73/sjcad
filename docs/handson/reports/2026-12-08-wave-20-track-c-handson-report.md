# Layer 2 Hands-On Visual Verification Report — Wave 20 Phase 20B Track C (`W20-APP-INTEGRATION-AND-V1-9`)

- **Date:** `2026-12-08`
- **Branch:** `feat/wave-20-track-c` (base `2fb0743`, post-Phase-20A `origin/main`)
- **Static Zero-Hook Guard:** `PASS` (`23` script files audited, `0` `window.__*` hooks)
- **Immutable Harness Thresholds:** `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005` (`packages/app/handson/harness.ts` 100% untouched)

---

## 1. Full Suite `01`–`23` Summary (`SJCAD_HANDSON_SLOWMO=40 npm run test:handson`)

- **Result:** **`103 / 103 PASS`** (`PASS=103 | PROVED_FAIL=0 | NEW=0 | FAIL=0`, `0` WebGL/console/page errors)
- **Historical Golden Integrity:** All **`21 / 21`** other historical golden directories (`01`–`19`, `21`, `22`) remain **100% untouched** (`22-01..22-04` = `0.0000% (0 px)` across all 4 steps; `20-01`, `20-02`, `20-04` untouched at `0.0222%`, `0.0320%`, `0.0213%`).

---

## 2. Scoped `20-03.png` Pixel-Region Audit (`INBOX.md` `styles.css:3556-3558` Removal)

Deleting `.mach-d02-details[open] + .mach-d02-details:not([open]) { display: none; }` (`packages/app/src/styles.css:3556-3558`) and mounting `Export STEP AP242 + PMI (X-04)` at the bottom export row of `d02Details` (preserving `22-01..22-04` at `0.0000% (0 px)`) produced a diff strictly on **`docs/handson/goldens/20-w17-technical-drawings/20-03.png`** (`3.5535%`, `32,749 px`), committed in its own dedicated atomic commit.

- **Programmatic Pixel Bounding-Box Proof (`pngjs` + `pixelmatch`, `1280 × 720`):**
  - `diffBBox`: **`minX = 301, maxX = 735, minY = 209, maxY = 616`**
  - `.studio-drawer.mach-panel` bounds: `x in [292, 740], y in [152, 619]` *(left-adjacent floating drawer; note R23 prose assumed a right-docked drawer at `x >= 910 px`, whereas actual `.mach-panel` occupies `x in [292, 740]`)*
  - `insideDrawer` (`x in [292, 740] && y in [152, 619]`): **`32,749 / 32,749 px` (`100.0000%`)**
  - `outsideDrawer` (FeatureManager `x < 292`, top ribbon/header `y < 152`, entire 3D WebGL viewport + Box 1 + ViewCube `x > 740`, bottom viewport toolbar & Timeline `y > 619`): **`0 px` (`0.0000%`)**
  - `rawOutside` (any non-zero RGB delta outside `.mach-panel`): **`0 px` (`0.0000%`)**
- **Full-Size Visual Inspection (`read_file`):** Verified clean alignment of `Export Drawing SVG` / `Export Drawing DXF` / `Export STEP AP242 + PMI (X-04)`, zero clipping, zero unintended drift, `WebGL OK (0)`.

---

## 3. New Layer 2 Script `23` (`23-w20-step-ap242-pmi.handson.ts`) & Mandatory `--prove-failure` Negative Control

- **Spec:** `docs/handson/scripts/23-w20-step-ap242-pmi.md`
- **Goldens (Dedicated Atomic Commit):** `docs/handson/goldens/23-w20-step-ap242-pmi/23-0{1..4}.png` (all 4 full-size PNGs visually inspected via `read_file`)
- **Mandatory `--prove-failure` Blank-Draw Negative Control:** **`4 / 4 PROVED_FAIL`**

| Step | Title | `--prove-failure` Diff | Full Suite Diff | WebGL |
| :---: | :--- | :---: | :---: | :---: |
| `23-01` | Simultaneous `D-02` Ph. 1 (`SJ-2042`) + Ph. 2 (`Position / MMC / 0.025 mm`) Open Accordions | `PROVED_FAIL` (`5.0868%`, `46,880 px`) | `PASS` (`0.0000%`, `0 px`) | `OK (0)` |
| `23-02` | Active Part STEP AP242 + Semantic PMI (`X-04`) Export & `0.000 µm` Parity | `PROVED_FAIL` (`5.0868%`, `46,880 px`) | `PASS` (`0.0000%`, `0 px`) | `OK (0)` |
| `23-03` | Active Gearbox Assembly STEP AP242 + Semantic PMI (`X-04`) Export | `PROVED_FAIL` (`3.9949%`, `36,817 px`) | `PASS` (`0.0000%`, `0 px`) | `OK (0)` |
| `23-04` | Clean `MachineryPanel` Close | `PROVED_FAIL` (`6.0359%`, `55,627 px`) | `PASS` (`0.0000%`, `0 px`) | `OK (0)` |
