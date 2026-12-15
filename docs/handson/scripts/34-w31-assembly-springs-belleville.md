# Hands-On Script 34 — Wave 31 Phase 31B (Option B): Helical Compression/Torsion Springs & Almen-Laszlo Belleville Disc-Spring Bench

- **Script ID:** `34-w31-assembly-springs-belleville`
- **Source:** [`packages/app/handson/scripts/34-w31-assembly-springs-belleville.handson.ts`](../../../packages/app/handson/scripts/34-w31-assembly-springs-belleville.handson.ts)
- **Goldens:** `docs/handson/goldens/34-w31-assembly-springs-belleville/` (`4` PNGs: `34-01`..`34-04`)
- **Zero-Hook Invariant:** `0` `window.__*` hooks — drives only real user pointer/keyboard/select interactions (`0.0000%` drift across all `33/33` historical golden dirs `01`–`33`).

## Steps

| Step | Title | Verified Live Behavior |
| :---: | :--- | :--- |
| **`34-01`** | Nominal `BaseS1` Helical Compression PASS, 1:1 Coil Schematic SVG & `0.000 µm` Parity | Opens `MACHINERY -> Machinery Workbench -> HLR 2D Drawing`, selects `Helical Springs & Belleville Disc-Spring Bench`, generates `BaseS1` Music Wire Compression (`k = 6.18 N/mm`, `Kw = 1.184`, `ns = 2.28`, `nf = 1.66`, `PASS`, `sourceTag = reference-default`) with 1:1 coil schematic SVG preview, and cycles `mm -> in -> µm -> mm` proving `0.000 µm` parity across all `4` linear inputs (`mach-spr-wire-dia-mm`, `mach-spr-mean-dia-mm`, `mach-spr-free-len-mm`, `mach-spr-belleville-od-mm`). |
| **`34-02`** | Slender Unguided Buckling (`Trap S2`) & Helical Torsion Wrong-Way Unwind (`Trap S4a`) FAIL Guards | Enters slender unguided compression geometry (`d = 1.5 mm`, `D = 12 mm`, `L0 = 120 mm`) proving `Euler-Haringx buckling failure` (`data-passed="false"`), then switches `mach-spr-mode` to `helical-torsion` with `mach-spr-direction = 'unwind'` (`d = 2.0 mm`) proving wrong-way unwind `0.60×` residual-stress knockdown FAIL (`data-passed="false"`). |
| **`34-03`** | Almen–Laszlo Belleville Snap-Through (`Trap S5a`) & Parallel-Stack Hysteresis (`Trap S6`) FAIL Guards | Switches to `belleville-disc-stack` with `h0/t = 2.0` (`np = 1`) proving `snap-through-negative-rate` (`data-passed="false"`), then sets `h0/t = 0.6` and `np = 5` proving `Excessive parallel-stack friction hysteresis` (`data-passed="false"`) alongside the 1:1 Belleville stack SVG preview. |
| **`34-04`** | Restore `active-document`, Hide Springs Controls & Close `MachineryPanel` | Switches `mach-hlr-source` back to `active-document` proving both `mach-mechanisms-controls` and `mach-springs-controls` hide cleanly (zero-drift default UI), and closes `MachineryPanel` (`WebGL: OK (0)`). |
