# Hands-On Script 28 — Wave 25 Phase 25B (Option B): Horology Mainspring Barrel, Balance-Hairspring Isochronism, Bessel `J_1` Poise & ISO 3159 / COSC Bench

- **Script ID:** `28-w25-horology-chronometry`
- **Source:** [`packages/app/handson/scripts/28-w25-horology-chronometry.handson.ts`](../../../packages/app/handson/scripts/28-w25-horology-chronometry.handson.ts)
- **Goldens:** `docs/handson/goldens/28-w25-horology-chronometry/` (`4` PNGs: `28-01`..`28-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `27/27` historical golden dirs `01`–`27`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`28-01`** | `HG-3` `18,000 vph` Chronometry Bench Evaluation (`>= 46 h` Reserve, Bessel `J_1` `219.54°` Null, COSC PASS) | Opens `Horology Workbench`, selects `Chronometry & Mainspring Bench` in `horo-part-kind`, chooses `HG-3 16.5L (18,000 vph / 2.5 Hz)`, clicks `Evaluate Chronometry & COSC`, verifying `PASS` (`18,000 vph`, `>= 46 h` reserve, exact `219.54°` Bessel `J_1` poise null, `COSC PASS`) and deterministic Markdown timing sheet (`WebGL: OK (0)`). |
| **`28-02`** | Modern `4 Hz` Wristwatch (`28,800 vph`, `>= 42 h`) PASS & `0.000 µm` Barrel-ID Unit Parity | Switches `horo-chrono-preset` to `wrist-28k8` (`Nivaflex 45/5`, `Phillips Overcoil`), verifies `28,800 vph` `PASS` (`>= 42 h`, `COSC PASS`), and cycles `mm -> in -> um -> mm` proving `0.000 µm` parity on `horo-chrono-barrel-id` (`10.6 mm`). |
| **`28-03`** | `Trap H3`/`H4`/`H5` Fault Injection (`Flat Hairspring`, `Poise 4.0 µm`, `Beat Error 1.6 ms`) -> COSC & Beat FAIL Banner | Switches to `Flat Spiral Hairspring`, injects `poiseErrorUm = 4.0` and `beatErrorMs = 1.6`, evaluates, and verifies visible red FAIL alert banner (`data-state="fail"`, `data-cosc-pass="false"`, `data-beat-severity="fail"`) and updated timing sheet. |
| **`28-04`** | Restore Default Watch Wheel, Hide Chronometry Controls & Close `HorologyPanel` (Zero-Drift Default UI) | Switches `horo-part-kind` back to `watch-wheel` confirming `horo-chronometry-controls` hides cleanly, and closes `HorologyPanel` (`WebGL: OK (0)`). |
