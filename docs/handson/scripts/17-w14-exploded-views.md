# Layer 2 Hands-On Visual Verification Spec — Script `17`: Wave 14 (`G-11` #2) Parametric Assembly Exploded Views

- **Script:** `packages/app/handson/scripts/17-w14-exploded-views.handson.ts`
- **Goldens:** `docs/handson/goldens/17-w14-exploded-views/` (`17-01.png` .. `17-04.png`)
- **Governance:** ADR `009`, ADR `013` §6 (`0` `window.__*` hooks, real pointer/keyboard input only, `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, mandatory `--prove-failure` blank-draw negative control)
- **Wave / Milestone:** Wave 14 Phase 14B Track D (`W14-APP-INTEGRATION`, ADR `026` §5, Brief `H10-T5`)

## Steps

| Step | Title | User Actions | Expected Visual Verification |
| :---: | :--- | :--- | :--- |
| `17-01` | Auto-Explode Voron 3-Level Subassembly (`100%`, Trace Lines ON) | Open `Assembly` tab, click `Load` (`Voron 3-Level Subassembly`), scroll to `EXPLODED VIEW`, click `Auto-Explode` (`100%`) | 3D viewport shows exploded multi-level `InstancedMesh` assembly + amber `THREE.LineSegments` trace lines; readout displays `Exploded 100% (auto)` & canonical max displacement |
| `17-02` | Radial Strategy, `50%` Slider & `mm`/`in` Unit Parity | Select `Radial` strategy, scrub `Factor` slider to `50%`, switch top-bar display unit to `in` | 3D viewport shows `50%` radial exploded pose; readout updates to inches (`in`) with exact `25.4 mm/in` parity |
| `17-03` | Canonical `AP242` XCAF STEP Export While Exploded at `100%` | Return display unit to `mm`, re-explode to `100%`, click `Export AP242 XCAF STEP` while exploded | Green valid `AP242` XCAF STEP status banner while assembly remains visually exploded at `100%`, proving zero leakage into canonical STEP/mass/BOM |
| `17-04` | Collapse (`0%`), Undo & Redo Canonical Restoration | Click `Collapse` (`0%`), click `Undo` (`100%`), click `Redo` (`0%`) | 3D viewport restores exact canonical collapsed assembly with zero trace lines; readout shows `Collapsed (0%) · Max 0.000 mm · Display only`; `WebGL: OK (0)` |
