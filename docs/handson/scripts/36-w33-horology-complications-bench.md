# Hands-On Script 36 — Wave 33 Phase 33B (Option D): HG-3 Mechanical Chronograph & Calendar Complications Bench

- **Script ID:** `36-w33-horology-complications-bench`
- **Source:** [`packages/app/handson/scripts/36-w33-horology-complications-bench.handson.ts`](../../../packages/app/handson/scripts/36-w33-horology-complications-bench.handson.ts)
- **Goldens:** `docs/handson/goldens/36-w33-horology-complications-bench/` (`4` PNGs: `36-01`..`36-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `35/35` historical golden dirs `01`–`35`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`36-01`** | `HG-3` Column-Wheel + Horizontal Clutch & `31T` Calendar Baseline PASS (`SF_rst = 4.00`, `DXF OK`) | Opens `Horology Workbench`, selects `Chronograph & Calendar Complications Bench` in `horo-part-kind`, chooses `hg3-column-wheel-horiz`, clicks `Evaluate Chronograph & Calendar`, verifying `PASS` (`SF_rst=4.00`, `SF_hand=6.23`, `DXF OK`) and deterministic `EQ-HORO-014`/`EQ-HORO-015` Markdown sheet (`WebGL: OK (0)`). |
| **`36-02`** | Instantaneous `90°` Snail-Cam Date PASS (`SF = 30.07`) & `0.000 µm` 3-Input Unit Parity | Switches `horo-comp-preset` to `snail-instantaneous-date`, evaluates `PASS` (`SF=30.07`), and cycles `mm -> in -> um -> mm` proving `0.000 µm` round-trip parity across all `3` linear inputs (`horo-comp-heart-rmin-mm = 1.1 mm`, `horo-comp-heart-rmax-mm = 2.6 mm`, `horo-comp-jumper-len-mm = 9.0 mm`). |
| **`36-03`** | `Trap H17a` (`22:30` Quickset Jam) & `Trap H15a` (Dry Heart-Cam `180°` Self-Lock) -> Red FAIL Banner | Evaluates `quickset-danger-trap-demo` (`data-in-danger-zone="true"`, `FAIL`), then `heart-cam-lock-trap-demo` (`data-self-lock="true"`, `heart-cam-self-lock-fail`, `SF_hand=null`) proving live red FAIL alert banner and updated Markdown sheet. |
| **`36-04`** | Restore Default Watch Wheel, Hide Complications Controls & Close `HorologyPanel` (Zero-Drift Default UI) | Switches `horo-part-kind` back to `watch-wheel` confirming `horo-complications-controls` hides cleanly, and closes `HorologyPanel` (`WebGL: OK (0)`). |
