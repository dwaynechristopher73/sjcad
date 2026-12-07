# Layer 2 Hands-On Visual Verification Report — Wave 19 Phase 19B Track D (`W19-APP-INTEGRATION-AND-V1-8`)

- **Date:** `2026-12-07`
- **Branch:** `feat/wave-19-track-d` (base `origin/main` `997a30c`)
- **Code Commits:** `f749964` (`19B-a`), `478cfc8` (`19B-b` standby trim + E2E + Script `22`)
- **Dedicated Atomic Golden Commit:** **`da6ca63`** (`golden(22-w19-gdt-multisheet-dro): approve 22-01..22-04 — Wave 19 D-02 Phase 2 GD&T, Multi-Sheet PDF & Bridgeport DRO`)
- **Governance:** ADR `009`, ADR `013` §6 (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, `0` `window.__*` hooks, real pointer/keyboard input only)
- **Executor:** George Washington (`@washington`, Field Commander & Lead Builder) inside `/tmp/sjcad-w19-track-d`

---

## 1. Static Zero-Hook & Historical Golden Integrity Audits

- **Static Zero-Hook Guard (`harness.ts`):** **PASS** (`22` script files audited, `0` `window.__*` hooks).
- **Historical Golden Integrity (`01`–`21`):** `git diff --name-only origin/main..HEAD -- docs/handson/goldens/` touches **strictly** `docs/handson/goldens/22-w19-gdt-multisheet-dro/22-0{1..4}.png` — **all `21 / 21` historical golden directories (`01`–`21`) are `100%` untouched (`0` diffs)**.

---

## 2. Mandatory Blank-Draw Negative Control (`--prove-failure` on Script `22`)

| Step | Scenario | Result | Diff Ratio (`px`) | WebGL | Runtime |
| :---: | :--- | :---: | ---: | :---: | ---: |
| `22-01` | Expand D-02 Ph. 2 GD&T & Generate Sheet 1 (GD&T FCF + Datums `[A][B][C]`) | **`PROVED_FAIL`** | `5.0868%` (`46,880 px`) | `OK (0)` | `10,473 ms` |
| `22-02` | Switch Preview Sheet to Sheet 2 (Bridgeport Series I DRO Hole Table + BOM) | **`PROVED_FAIL`** | `5.0868%` (`46,880 px`) | `OK (0)` | `1,957 ms` |
| `22-03` | `mm -> in -> um -> mm` `0.000 µm` Parity & 1:1 Multi-Sheet PDF Export | **`PROVED_FAIL`** | `5.0868%` (`46,880 px`) | `OK (0)` | `7,038 ms` |
| `22-04` | Active Assembly Multi-Sheet GD&T + BOM Pack & Clean `MachineryPanel` Close | **`PROVED_FAIL`** | `6.0359%` (`55,627 px`) | `OK (0)` | `7,773 ms` |

- **Negative-Control Summary:** **`4 / 4 PROVED_FAIL`** (`PASS=0 | PROVED_FAIL=4 | NEW=0 | FAIL=0`).

---

## 3. Full-Size Visual Inspection of Approved Script `22` Goldens (`da6ca63`)

All four full-size PNGs in `docs/handson/goldens/22-w19-gdt-multisheet-dro/` were visually inspected directly via `read_file`:
- **`22-01.png` (`149,471 B`):** Crisp bordered `ISO-A3` Sheet `1/2` SVG preview displaying multi-view projections, ISO 129-1 auto dimensions, blue GD&T feature control frames, filled equilateral Datum triangles `[A][B][C]`, title block, and expanded 2-column `.studio-row` Phase 2 controls with zero overlap or clipping (`WebGL: OK (0)`).
- **`22-02.png` (`146,524 B`):** Live Sheet `2/2` preview rendering the Bridgeport Series I DRO Hole Table / `A-07` BOM schedule and `SHEET 2 OF 2` title block (`WebGL: OK (0)`).
- **`22-03.png` (`163,210 B`):** Units restored cleanly to `mm` with `Tol (mm) = 0.025` (`0.000 µm` round-trip drift across `mm -> in -> um -> mm`), verified green export status (`Exported box-1-drawing-iso-a3-2sh.pdf (25.0 KB) · 1:1 Multi-Sheet PDF 1.4 (ISO-A3, 2 sheets, 2 GD&T, 0 DRO, 1 BOM)`), and `WebGL: OK (0)`.
- **`22-04.png` (`167,492 B`):** `MachineryPanel` closed cleanly with the loaded `Gearbox Subassembly` rendered crisp and centered in the 3D WebGL viewport (`WebGL: OK (0)`, `0` console/page errors).

---

## 4. Full Visual Regression Results (`01`–`22`, `99 / 99 PASS`)

- **Initial full `01`–`22` pass (`task-298`):** `98 / 99 PASS` (`01`–`19`, `21`, `22` all PASS, `maxDiff = 0.1347%` on `12-01`), catching a real `scrollHeight` shift (`3.5917%`) on `20-03` caused by collapsed `mach-d02-gdt-details` sitting below expanded `mach-d02-details`.
- **Root-Cause CSS Fix (`+0 B` JS):** Added `.mach-d02-details[open] + .mach-d02-details:not([open]) { display: none; }` in `packages/app/src/styles.css` (and updated `packages/app/e2e/hover-help.spec.ts` to inspect Phase 1 and Phase 2 `<details>` sequentially with 100% live-DOM coverage).
- **Post-Fix Verification:**
  - `20-w17-technical-drawings`: **`4 / 4 PASS`**, ALL 4 steps (`20-01`..`20-04`) at **`0.0000% (0 px)`**!
  - `22-w19-gdt-multisheet-dro`: **`4 / 4 PASS`**, ALL 4 steps (`22-01`..`22-04`) at **`0.0000% (0 px)`**!
  - **Combined `01`–`22` Suite:** **`99 / 99 PASS`** (`0` failures, `maxDiff = 0.1347% <= 0.50%`, `57 / 99` steps at `0.0000% (0 px)`, `0` console/page/WebGL errors).
