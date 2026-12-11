# Wave 24 Phase 24B Track C — Layer 2 Hands-On Visual Verification Report (`01`–`27`)

- **Date:** `2026-12-10`
- **Branch / Worktree:** `feat/wave-24-track-c` (`/tmp/sjcad-w24-track-c`, branched off post-24A `origin/main` `8ad6327`)
- **Command:** `DISPLAY=:0 SJCAD_HANDSON_SLOWMO=40 npm run test:handson`
- **Negative-Control Proof:** `DISPLAY=:0 SJCAD_HANDSON_SLOWMO=40 npm run test:handson:prove-failure -- --script=27-w24-workholding-and-probing`
- **Comparator Constants (Immutable `harness.ts`):** `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005` (`0.50%`), viewport `1280×720` (`deviceScaleFactor: 1`)
- **Static Zero-Hook Guard:** **`PASS`** (`27` script files audited, `0` `window.__*` / `globalThis.__*` / `postMessage` / `dispatchEvent` / `ydotool` violations)
- **Overall Result:** **`119 / 119 PASS`** (`PASS=119 | PROVED_FAIL=0 | NEW=0 | FAIL=0`, `maxDiff = 0.1596% <= 0.50%`, `0` console errors, `0` page errors, `0` WebGL errors)
- **Historical Golden Integrity (`01`–`26`):** **ALL `26 / 26` historical golden directories (`docs/handson/goldens/{01..26}-*/**`) are 100% UNTOUCHED (`0` modified files, `0.0000%` drift on `24-*` CAM mill-turn & `26-*` Leather specialty!).**

---

## 1. Script `27` (`27-w24-workholding-and-probing`) Verification & Visual Inspection

- **Script:** `packages/app/handson/scripts/27-w24-workholding-and-probing.handson.ts`
- **Spec:** `docs/handson/scripts/27-w24-workholding-and-probing.md`
- **Goldens (Dedicated Atomic Commit):** `docs/handson/goldens/27-w24-workholding-and-probing/{27-01,27-02,27-03,27-04}.png`

| Step | Title | Normal Run | `--prove-failure` Negative Control | WebGL | Visual Inspection (`read_file` Full-Size PNG) |
| :---: | :--- | :---: | :---: | :---: | :--- |
| **`27-01`** | Soft Jaws `Op10 -> Op20` X-Flip (`G54/G55`) Plan & Fixture Keep-Out Wireframe Overlay | **`PASS`** (`0.0000%`, `0 px`, `2479 ms`) | **`PROVED_FAIL`** (`2.0988%`, `19,343 px`) | `OK (0)` | Starter `Box 1` (`20×30×40 mm`) framed cleanly inside crisp amber 3D Machinable Soft Jaws + step-floor keep-out wireframe overlay; CAM Workbench displays `Workholding PASS · 2 setup(s) (G54/G55) · det(R)=+1 · 6 keep-outs · env OK · 0 collisions · grip 6.35 mm · Z_clr 50.0 mm`. |
| **`27-02`** | Haas NGC Renishaw WIPS Bore/Boss Probe (`7/7 PASS`, `M05`) & `0.000 µm` Unit Parity | **`PASS`** (`0.0000%`, `0 px`, `2425 ms`) | **`PROVED_FAIL`** (`2.0988%`, `19,343 px`) | `OK (0)` | Displays `PROBE BACK-PLOT PASS · haas-renishaw · G54 · safety 7/7 · forbidden 0 · haas-probe-bore-boss-center-g54.nc (17 lines)` with `O09001`, `G90 G94 G17 G40 G49 G80 G21`, `M05`, `T25 M06`, and exact `mm -> in -> um -> mm` restoration (`6.35 mm` / `6.0 mm`). |
| **`27-03`** | Bridgeport Series I `0.200 in` Edge-Finder DRO Pickup Sheet (`OR-04`: `0` G/M Tokens) | **`PASS`** (`0.0000%`, `0 px`, `2458 ms`) | **`PROVED_FAIL`** (`2.0988%`, `19,343 px`) | `OK (0)` | Displays `PROBE BACK-PLOT PASS · bridgeport-edge-finder-dro · G54 · safety 7/7 · forbidden 0 · bridgeport-dro-pickup-corner-xy-pickup-slot1.md (29 lines)` with `5.0800 mm (0.20000 in)` -> `±2.5400 mm (±0.10000 in)` half-tip shift, `1000 RPM` wiggler guidance, and `data-forbidden-tokens="0"`. |
| **`27-04`** | Restore `2d-contour`, Hide Workholding Controls, Clear Overlay & Close `CamPanel` | **`PASS`** (`0.0000%`, `0 px`, `1520 ms`) | **`PROVED_FAIL`** (`8.3135%`, `76,617 px`) | `OK (0)` | Clean 3D workbench viewport with `cam-workholding-controls` hidden, overlay cleared, `CamPanel` closed, and `WebGL: OK (0)`. |

- **`--prove-failure` Summary:** `total=4 | PASS=0 | PROVED_FAIL=4 | NEW=0 | FAIL=0` (exit `0`).

---

## 2. Full Regression Run Summary (`01`–`27`)

- **Scripts Executed:** `27 / 27` (`01-workbench-m1` through `27-w24-workholding-and-probing`)
- **Steps Passed:** **`119 / 119 PASS`** (`0` failures, `0` new, `0` console/page/WebGL errors)
- **Max Observed Diff Ratio:** **`0.1596%`** (well below immutable `0.5000%` limit)
- **Historical CAM & Leather Scripts:** `12-*`, `13-*`, `21-*`, `24-*` (`0.0000%`), `26-*` (`0.0000%`) — `100%` PASS with zero edits to any historical golden directory (`01`–`26`).
