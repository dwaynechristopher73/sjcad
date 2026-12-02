# Layer 2 Hands-On Visual Script `16` — Wave 13 Universal Hover-Help (`OR-14`), Offline Verifier (`OR-15`) & Bidirectional Material Compensation (`OR-16`)

- **Script ID:** `16-w13-hover-help-verifier-shrink`
- **Source:** `packages/app/handson/scripts/16-w13-hover-help-verifier-shrink.handson.ts`
- **Zero-Hook Guarantee:** Strictly `0` `window.__*` hooks; real pointer clicks, hovers, dropdowns, and keyboard shortcuts only.
- **Thresholds (Immutable):** `PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`, `--prove-failure` `6/6 PROVED_FAIL`.

## Steps
1. **`16-01` — Hover-Help ON Card:** Real pointer hover over `create-extrude-btn` renders clamped `hover-help-card` (`pointer-events: none`) inside `1280×720`.
2. **`16-02` — Hover-Help OFF Suppression:** Clicking `hover-help-toggle-btn` persists `OFF` and suppresses both `hover-help-card` and native `title` tooltips cleanly.
3. **`16-03` — `F1` ON + Mode B `mold_compensation`:** Pressing `F1` re-enables Hover-Help; creating a `50×50×50 mm` box and applying `C83600` (`1.0156×` -> `50.780 mm`) updates the live 3D solid.
4. **`16-04` — Double-Compensation Guard Banner:** Opening `Studio Drawer -> Export -> Shrink / DRO` displays the amber `1.0000×` lock banner preventing $S^2$ double scaling.
5. **`16-05` — Bidirectional Expansion Advisor (`Hydrocal FGR-95`):** Undoing Mode B clears the lock and selecting `hydrocal-fgr95` (`+0.15%`, `0.9985×`) displays the `Scale DOWN (Expansion)` suggestion banner (`49.925 mm`).
6. **`16-06` — `INSPECT -> Verify Machine` (`OR-15`):** Running offline STL verification against `Elegoo Saturn 4 Ultra` renders the green `PASS` verdict, SHA-256 provenance badge, and dimensional error readout.
