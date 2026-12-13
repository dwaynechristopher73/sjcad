# R30 — Wave 27 (`v1.16.0`) Research Specification: Option B — Industrial Machinery Planar Mechanism Kinematics (Grashof 4-Bar, Offset Crank-Slider, Radial Disc Cam-Follower) & Bolted-Joint / Shaft-Keyway Torque-Deflection Bench (`EQ-ASSY-006`, `EQ-ASSY-007`, `Trap M4`–`M9`), Multi-Step `@sjcad/leather` `Q-01` Ratchet (`42% -> 44%/45%` Candidate), Proactive `cam-probing-pickup` Watch & `107 -> 109/110`-Shard Pure-TS Fleet, `Q-04` `10`-Group Hold, `52 -> 52` Unchanged Worker RPCs (`0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`), Zero-Drift Contextual UI (`29/29` Historical Goldens Untouched), `OR-14` (`732 -> 740` / `33`), and `OR-18` Manual Sync (`77 -> 79` `EQ-*`, `"1.16.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-13`
- **Target Release:** **Wave 27 (`v1.16.0`)** — branched cleanly off `origin/main` `490d62f` (annotated tag **`v1.15.0`**, integrated code `af1a947` + uniform version bump `b521eaf` + Stage Close PR `#220`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable — `machining` precision profile `1e-3 mm` B-Rep / `1e-5 mm` solver; canonical IEEE-754 `mm` Z-up)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #2: Industrial Machinery — `MG-1`..`MG-5`, directly advancing `MG-2` two-stage gear reducer shafts/keys/bearings/fasteners & `MG-3` Bridgeport knee-mill fixture plates; IN-USE Bridgeport Series I w/ DRO, incoming Haas Mini Mill / Tormach 1100MX class CNC, in-house foundry; `OR-04`, `OR-14`, `OR-18`)*, [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` Scorecard)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6-package headless acyclic DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md) *(3-layer QA, `Q-01`–`Q-05`)*, [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18` Platform & Science Manual)*, [`ADR 038`](../decisions/038-wave-26-v1-15-architecture.md) *(Wave 26 `v1.15.0` baseline)*, [`R29`](R29-wave-26-v1-15-scope.md) *(Wave 26 research template)*, and [`2026-12-12-af1a947-summary.json`](../benchmarks/mutation/2026-12-12-af1a947-summary.json) *(live 2-vCPU CI `107/107` `Q-01` benchmark)*
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 27 `P-18`/`P-01` headroom audit, binary **Stage 0A / Stage 0B** verdicts (`LEATHER_FASTENER_CATALOG` + `HIDE_CUT_REGION_CATALOG` externalization & `W26-R4` `.o` deduplication restoring `P-01 <= 380 ms`), binding 6-package `Q-01` floor math (`@sjcad/leather 42% -> 44%` vs `45%`, `cam-probing-pickup` proactive `@anchor` split adjudication), `Q-04` `10`-group hold verification, and **Binding Brief `H23`** (`docs/analysis/A23-wave-27-p18-headroom-and-v1-16-metrology.md`). All interfaces, unbarreled subfolder boundaries, and `shop-catalogs-v1.json` offloads below are **100% Stage-0A-agnostic**.
- **Status:** **READY FOR `@hamilton` (`A23` / Brief `H23`) AND `@adams` (`ADR 039` + Wave 27 Manifest & Track Briefs)**

---

## 1. Executive Recommendation & Empirical `v1.15.0` Ground-Truth Audit

### 1.1 Verified `v1.15.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w27-plan`)

Every baseline count, SHA, file path, line number, symbol export, and benchmark metric below was audited directly inside `/tmp/sjcad-w27-plan` (`HEAD = 490d62f`, annotated tag `v1.15.0`, integrated code `af1a947`, uniform version bump `b521eaf`):

| Dimension | Verified `v1.15.0` (`490d62f` / `af1a947` / `b521eaf`) State | Direct Source / Evidence |
| :--- | :--- | :--- |
| **Competitive Scorecard (`ADR 011`)** | **`109 / 112`** (`81/83` Parity, `25/25` Lead `100%`, `A-04` report-only, `4` permanent non-software `DECLARED-GAP`s; `F-02 = 98.09%`, `X-05 = 98.20%`, `X-03 = 5/5`, `P-13 = 0`) | `docs/handoffs/CURRENT-STATE.md:5,18` |
| **Bundle Budget (`P-18`) & Cold Boot (`P-01`)** | App JS **`490,237 B <= 495,000 B` Hard Cap** (`0 B` diff vs C `libbrotlienc.so.1`; **`9,763 B` reserve** vs `500,000 B`, **`+237 B` above `490,000 B` soft target -> MANDATORY Wave 27 Stage 0A** across strictly `3` `.js` assets: `cad.worker` `333,722 B`, `index` `133,642 B`, `occt-wasm` wrapper `22,873 B`; `shop-catalogs-v1.json = 1,855,563 B` raw [`96` keys, `0` rogue keys, `chunkCopyBlocksMain.b = 843`, `chunkCopyBlocksWorker.b = 1,754`, `0` unused, `0` OOB, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`]); Kernel WASM **`4,633,543 B`** (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`, `166,457 B` below `4.800 MB` watch -> **`NO STAGE 0B`**); `dist/sw.js = 2,717 B`; **`P-01 = 421.15–474.27 ms`** (`<= 1,000 ms` PASS, elevated from `366.74 ms` due to `W26-R4` `.o` `+768 KB` nested string arrays -> `.o` dedup queued for Wave 27 Stage 0A!) | `docs/handoffs/CURRENT-STATE.md:7,13,18`, `docs/handoffs/sessions/2026-12-12-wave-26-close.md:20,26` |
| **Worker Performance (`P-07`, `P-11`, `P-13`)** | `P-07 = 454.586 ms <= 475.0 ms`; **`P-11 = 0.83 ms <= 0.90 ms`** (`face 0.83 ms`, `edge 0.675 ms`); `P-09 = 2,709.10 fps`; `P-10 = 95.61 fps`; `P-12 = 0.125 GB`; `P-13 = 0` leaks; `P-17 = 0`; `S-05` med `2.389 ms` (`p95 3.329 ms`, `0` kernel diff); `S-06 = 6.823 ms` (`n=21`) | `docs/handoffs/CURRENT-STATE.md:18` |
| **Unit Tests & Coverage (`Q-02`)** | **`1,309 / 1,309`** Vitest (`219` files: `kernel 64/414`, `interchange 37/162`, `leather 28/164`, `horology 20/82`, `assembly 9/38`, `cam 18/108`, `app 43/341`); Combined Headless **`90.78%`** lines / `81.68%` branches / `96.06%` funcs (`@sjcad/assembly 92.13%`, `@sjcad/leather 92.45%` `+0.41 pp`); `@sjcad/app` Tier-A **`94.90%`** / `86.13%` / `88.60%` | `docs/handoffs/CURRENT-STATE.md:10,15` |
| **Playwright E2E & Layer 2 (`Q-05`)** | **`57 / 57`** Playwright E2E specs (`4.2m`); **`127 / 127`** Layer 2 hands-on steps across **`29 / 29`** scripts (`01`–`29`, Script `29` `4/4 PROVED_FAIL`, `maxDiff = 0.1596% <= 0.50%`, `0` hooks, `28/28` historical golden dirs untouched in Wave 26) | `docs/handoffs/CURRENT-STATE.md:11-12`, `packages/app/handson/scripts/` (`29` files) |
| **ESLint (`Q-04`)** | **`0`** errors / **`0`** warnings across **`597`** files / **`10`** disjoint groups (`scripts/run-lint.mjs:22-87`, desktop cap `<= 10` at `L146` / CI `=== 4`) in **`9.80 s`** bench / **`9.90 s`** warm (`< 10.80 s` target, Max RSS `1.281 GiB`) -> **HOLD `10` GROUPS IN WAVE 27!** | `scripts/run-lint.mjs:22-87,146`, `docs/handoffs/CURRENT-STATE.md:14` |
| **Mutation Testing (`Q-01`)** | Live 2-vCPU CI run [`48956520106`](https://github.com/dwaynechristopher73/sjcad/actions/runs/48956520106) @ `af1a947`: **`107 / 107`** PASS attempt 1, **`121`** pure modules (`104` Ph. 2A + `17` Ph. 1), **`18`** split files, **`100,133`** mutants, **`0`** `RuntimeError`s, combined **`52.71%`** (`+0.52 pp`), floors **`60 / 50 / 42 / 58 / 61 / 47`**: `kernel 60.64%`, `interchange 51.66%`, **`leather 46.77%` (`+2.88 pp`!, `killed`-only `45.1125%`, `TO = 276`, `M/TO = 1.67×` @ `44%` / `1.07×` @ `45%`)**, `horology 61.15%`, **`assembly 62.53%` (`4` shards / `6` pure modules)**, `cam 48.89%`; **max shard `cam-probing-pickup = 32.52 min <= 33.0 min` watch** (trending up `23.60 -> 30.20 -> 32.52 min`!) | `docs/benchmarks/mutation/2026-12-12-af1a947-summary.json`, `scripts/run-mutation-summary.mjs:15-171`, `.github/workflows/mutation.yml:1,12,446-465,571,684` |
| **Worker RPCs, `OR-14` & `OR-18`** | Strictly **`52`** `WorkerRequest` variants (`protocol.ts:1454-1725`), incl. `GENERATE_HLR_PREVIEW` (`L1631`) & `EXPORT_HLR_OR_SETUP_PACKAGE` (`L1636`); **`732`** `OR-14` entries / **`33`** prefixes (`71` `mach-*` entries: `61` `Machinery & Sheet Metal`, `10` `Export & Shop Output`); **`77`** `EQ-*` formulas (`EQ-ASSY-001`..`EQ-ASSY-005`, `EQ-MACH-001`), `"platformVersion": "1.15.0"`, `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`, **`25 / 25`** `manual:audit` (`dist/manual.html = 461,199 B`) | `packages/app/src/worker/protocol.ts:768-875,1454-1725`, `packages/app/public/knowledge/hover-help-v1.json`, `docs/manual/formula-registry.json:1-5,494-697`, `packages/app/tests/manual-science-audit.test.ts:365,368` |
| **Empirical `@sjcad/assembly` & `MachineryPanel` Gap Audit (Zero Duplication Proof)** | Direct AST/file scan of all `13` files in `packages/assembly/src/**`, `packages/kernel/src/machinery/**`, and `packages/app/src/ui/{machinery-panel,assembly-panel}.ts` confirmed: (1) `@sjcad/assembly` has static `SE(3)` mates (`mate-solver.ts`), BOM (`bom.ts`), Steiner mass (`mass-properties.ts`), B-Rep clash (`interference.ts`), and display-only exploded views (`exploded-view.ts`), while `evaluateCamLiftLaw` (`mate-solver.ts:181`) ONLY returns `{ liftMm, dLiftDThetaMmPerRad }` (no 2nd/3rd derivatives, no SHM/3-4-5 polynomial, no pressure angle $\alpha(\theta)$, no pitch/cam radius of curvature $\rho(\theta)$, no undercut detection, no 2D cam profile polyline); (2) `@sjcad/kernel/src/machinery/` has 3D envelope geometry (`ISO_FASTENER_ENVELOPES`, `ISO_DEEP_GROOVE_BEARINGS`, `buildStructuralProfile`), **ZERO** bolted-joint preload/stiffness/separation/fatigue/thread-stripping mechanics, and **ZERO** shaft-keyway torsional shear/wind-up deflection/combined bending-torsion/key crushing mechanics; (3) **`packages/assembly/vitest.stryker.config.ts:11-18`** uses an explicit `6`-file array (NOT a glob!), requiring `2` new test paths appended in Track B! | Direct read-only audit of `packages/assembly/{src/**,vitest.stryker.config.ts}`, `packages/kernel/src/machinery/**`, `packages/app/src/ui/{machinery-panel,assembly-panel}.ts` |

### 1.2 Executive Recommendation (One Clear Wave 27 Architecture)

**Adopt Option B — Industrial Machinery Planar Mechanism Kinematics (Grashof 4-Bar, Offset Crank-Slider, Radial Disc Cam-Follower) & Bolted-Joint / Shaft-Keyway Torque-Deflection Bench (`v1.16.0`)** as Wave 27's sole flagship vertical — cleanly rotating the flagship vertical back to **Owner Vertical Rank #2 — Industrial Machinery** (`W23 Leather -> W24 CAM -> W25 Horology -> W26 Leather -> W27 Industrial Machinery`) alongside cross-cutting `@sjcad/leather` `Q-01` upward floor ratchet (`42% -> 44%` candidate) and proactive `cam-probing-pickup` wall-time split evaluation:

1. **Zero WASM Churn (`+0 B` Frozen `occt-wasm@5.18.6-sjcad.3` -> `NO STAGE 0B`), Acyclic Zero-OCCT Isolation & `+0 B` App JS in Track B:**
   Create two cohesive, 100% pure IEEE-754 TypeScript modules inside a new unbarreled subfolder **`packages/assembly/src/mechanisms/`** (zero OCCT imports, zero runtime `@sjcad/kernel` imports, zero workspace DAG cycles, leaving `packages/assembly/src/index.ts` untouched until Phase 27B Track C, mirroring Wave 24 `cam/src/workholding/`, Wave 25 `horology/src/chronometry/`, and Wave 26 `leather/src/production/`):
   - **`packages/assembly/src/mechanisms/planar-kinematics.ts`** (`EQ-ASSY-006`, `Q-01` shard `assembly-mechanisms-kinematics`, `<= 580 LOC`):
     - **Grashof 4-Bar Linkage Synthesis & Full-Cycle Kinematics (`classifyGrashofFourBar`, `solveFourBarPose`, `sweepFourBarCycle`, `Trap M4`):** Exact Grashof classification ($S + L \lesseqgtr P + Q$: `crank-rocker`, `double-crank`, `rocker-crank`, `grashof-double-rocker`, `change-point`, `triple-rocker`), exact branch-consistent (`open`/`crossed`) vector-loop closed-form position ($\theta_3, \theta_4$, closure residual $\le 10^{-12}\text{ mm}$), velocity ($\omega_3, \omega_4$), acceleration ($\alpha_3, \alpha_4$), instantaneous mechanical advantage ($MA = \omega_2/\omega_4$), analytic global $\mu_{\min}/\mu_{\max}$ transmission-angle audit (catching $\mu_{\min} < 40^\circ$ jamming & $\mu_{\min} < 25^\circ$ / $\sin\mu < 10^{-6}$ dead-center/toggle singularities!), coupler-point locus polyline, and non-assemblable triangle-inequality rejection.
     - **Offset Crank-Slider Kinematics (`solveCrankSliderPose`, `sweepCrankSliderCycle`, `Trap M5`):** Exact closed-form position $x(\theta_2)$, connecting-rod angle $\beta$, velocity $v_x$, acceleration $a_x$, exact offset stroke $S = \sqrt{(l+r)^2 - e^2} - \sqrt{(l-r)^2 - e^2}$ (catching the naive $S = 2r$ understatement!), exact quick-return time ratio $Q_R$, rod-length ratio $\lambda = r/l$, and strict crank-slider lockup trap ($|e| + r \ge l$).
     - **Radial Disc Cam-Follower Synthesis (`evaluateRadialCamMotionLaw`, `synthesizeRadialDiscCam`, `Trap M6`):** Exact $C^2/C^3$ `cycloidal`, `harmonic` (SHM), `poly345` (3-4-5 polynomial), and `dwell` displacement/velocity/acceleration/jerk profiles $s, s', s'', s'''$, exact offset translating roller-follower pressure angle $\alpha(\theta) = \arctan\!\big((s' - e)/(\sqrt{R_p^2 - e^2} + s)\big)$ (explicitly using prime circle $R_p = R_b + r_f$, NOT $R_b$!), exact pitch-curve radius of curvature $\rho_{\text{pitch}}(\theta)$ and cam-surface curvature $\rho_{\text{cam}}(\theta) = \rho_{\text{pitch}}(\theta) - r_f$, strict pointing/cusp/undercut trap ($\rho_{\text{pitch}} > 0 \land \rho_{\text{pitch}} \le r_f$) & $|\alpha_{\max}| > 30^\circ$ binding check, plus deterministic closed 2D cam-profile & pitch-curve polylines ready for existing 1:1 DXF/SVG/CAM export!
   - **`packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts`** (`EQ-ASSY-007`, `Q-01` shard `assembly-mechanisms-joints`, `<= 520 LOC`):
     - **Bolted Joint Preload, Frustum Stiffness, Separation, Fatigue & Thread-Stripping Mechanics (`evaluateBoltedJoint`, `Trap M7`, `Trap M8`):** Textbook Shigley / ISO 898-1 / VDI 2230-class physics with strictly zero copyrighted tables (all reference catalogs tagged `sourceTag: 'reference-default'`): ISO tensile stress area $A_t = \frac{\pi}{4}(d - 0.938194\,p)^2$, series bolt stiffness $k_b$, exact $30^\circ$ Rotscher pressure-cone frustum member stiffness $k_m$, joint stiffness factor $C = k_b / (k_b + k_m)$, torque-preload relation $T = K F_i d$ (explicitly proving `Trap M7`: applying dry torque $K = 0.20$ to a moly-lubricated bolt $K = 0.12$ drives a $75\%\,F_p$ joint to **`125.0%` proof load -> immediate bolt yielding!**), external load sharing $F_b = F_i + CP$, $F_m = F_i - (1-C)P$, separation safety factor $n_0$, proof factor $n_p$, Modified Goodman & Soderberg alternating-stress fatigue factors, and tapped-hole thread-stripping minimum engagement length $L_{e,\min}$ (`Trap M8`: proving an M10 Class 10.9 bolt tapped `1D = 10 mm` into 6061-T6 aluminum strips at **`SF = 0.699 < 1.0`** vs `14.30 mm` required!).
     - **Shaft-Keyway Torque, Combined Bending-Torsion, Wind-Up Deflection & Parallel Key Crushing Mechanics (`evaluateShaftKeyway`, `Trap M9`):** Textbook Shigley / DIN 6885-class parallel-key reference catalog (`sourceTag: 'reference-default'`, zero copyrighted tolerance text): solid & hollow circular shaft polar moment $J = \frac{\pi}{32}(d_o^4 - d_i^4)$, torsional shear $\tau_{\text{nom}}$, exact wind-up $\theta = TL/(GJ)$ in both `rad` and `deg/m` (catching stiffness-governed failure against `<= 0.25°/m` precision / `<= 1.00°/m` general shop caps even when static yield `ny > 6`!), combined bending + torsion von Mises $\sigma'_{\text{conc}} = \sqrt{(K_f \sigma_b)^2 + 3(K_{fs}\tau)^2}$, ASME keyway shaft-weakening factor $k_w = 1 - 0.2(b/d_o) - 1.1(t_1/d_o)$, parallel-key shear $\tau_{\text{key}}$ vs hub/shaft crushing bearing stress $\sigma_{\text{crush}}$ (proving hub crushing governs over key shear by **`2.37×`** on an `8×7` key in a 6061-T6 aluminum hub!), plus **`K-08 3×` deterministic LF-only Markdown & JSON engineering calculation sheet output**!
   - **`packages/assembly/src/mechanisms/index.ts`:** Subfolder barrel ONLY during Phase 27A Track B (`+0 B` App JS!). Note: Track B appends the `2` new test paths to **`packages/assembly/vitest.stryker.config.ts:18`** (since `@sjcad/assembly` uses an explicit file list rather than a glob) so local Stryker runs immediately in Track B with `Writable(Track A) ∩ Writable(Track B) = ∅`!

2. **Strict `52 -> 52` Worker RPC Lock, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` Extra WebGL Draw Calls, `0.0000%` Drift on `29/29` Historical Goldens:**
   - Extend `HlrSourceKind` (`packages/app/src/worker/protocol.ts:768`) with `'mechanisms-bench'`, plus strictly optional `mechanisms?: MachineryMechanismsRequestParams` on `HlrPreviewRequestParams` (`L811-817`) and `mechanismsReport?: MachineryMechanismsReportPayload` on `HlrPreviewPayload` (`L841-857`) on existing **`GENERATE_HLR_PREVIEW` (`L1631`)** and **`EXPORT_HLR_OR_SETUP_PACKAGE` (`L1636`)**!
   - Direct line-by-line audit proved that `packages/app/src/main.ts:2600-2647` (`onGenerateHlr` & `onExportHlrOrPackage`) and `packages/app/src/worker/cad-client.ts:647-653` ALREADY pass `params` & `(format, params)` verbatim through `cad.worker.ts` (`L3974`, `L4079`) straight back into `machineryPanel.render(state)` AND `exportArtifact(...)` without touching Three.js WebGL when `pmi3dScene === undefined`! Thus **`main.ts`, `cad-client.ts`, and `viewport/**` require literally `0` lines edited**, yielding live 2D SVG previews of linkages/cams, 1-click 1:1 AC1015 DXF & LightBurn SVG cam-profile export, and 1-click deterministic Markdown engineering calculation sheet download!
   - Mount contextual `[hidden]` `data-testid="mach-mechanisms-controls"` inside `MachineryPanel` Tab 3 (`packages/app/src/ui/machinery-panel.ts:810`), hidden unless `mach-hlr-source === 'mechanisms-bench'`, guaranteeing **`0.0000%` pixel drift across ALL `29/29` historical Layer 2 golden dirs (`01`–`29`)**!

3. **`Q-01` Fleet Ratchet (`@sjcad/leather 42% -> 44%` Candidate), `cam-probing-pickup` Watch & `Q-04` `10`-Group Hold:**
   - Live `107`-shard CI run `48956520106` (`af1a947`) pushed `@sjcad/leather` to **`46.7687%` (`+2.88 pp`!, `killed`-only `45.1125%`, `TO = 276`, `M/TO = 1.67×` at `44%` vs `1.07×` at `45%`)** -> Track A locks `@hamilton` `A23`'s binding upward Leather ratchet (candidate **`42% -> 44%`**, `+2 pp`) and evaluates a proactive contiguous blank-line `@anchor` split for **`cam-probing-pickup`** (`32.52 min`, just `29 s` under the `33.0 min` watch trigger!).
   - Track C expands `@sjcad/assembly` from `4 -> 6` shards (`6 -> 8` pure modules, lifting the entire fleet to **`109` shards [if `cam-probing-pickup` held] OR `110` shards [if `cam-probing-pickup` split in Track A]**, **`121 -> 123` pure modules**, `104 -> 106` Ph. 2A modules).
   - `Q-04` (`9.80 s` bench / `9.90 s` warm `< 10.80 s` across `597` files / `10` groups) **HOLDS AT `10` GROUPS** (`0` edits to `scripts/run-lint.mjs`!).

4. **Stage-0A-Agnostic `P-18` & `P-01` Discipline:** Current `v1.15.0` App JS is **`490,237 B`** (`+237 B` above `490,000 B` soft target) and `P-01` is `421–474 ms` (`W26-R4` `.o` `+768 KB`). Wave 27 Option B projects **`~+3.4–5.4 KB` gross Br11 JS** (`Unverified — needs spike`, offloading all `4` new `<select>` lists + `'mechanisms-bench'` option to `shop-catalogs-v1.json` at `+0 B` prod JS). Partner with `@hamilton` (`A23`) to lock **Mandatory Sequential Stage 0A** (externalizing `LEATHER_FASTENER_CATALOG` + `HIDE_CUT_REGION_CATALOG` + deduplicating `W26-R4` `.o` indices to restore `P-18 <= 482–484 KB` & `P-01 <= 380 ms`) while preserving **`NO STAGE 0B REQUIRED` (`+0 B` frozen WASM)**.

---

## 2. Candidate Evaluation Matrix

### 2.1 Wave 27 Flagship Vertical Evaluation Matrix (All 3 Verticals Evaluated)

| Evaluation Criterion | **Option B (Vertical #2 — Industrial Machinery, `@sjcad/assembly`): Planar Mechanism Kinematics (Grashof 4-Bar, Offset Crank-Slider, Radial Disc Cam-Follower) & Bolted-Joint / Shaft-Keyway Torque-Deflection Bench** *(RECOMMENDED)* | **Option A (Vertical #1 — Leathercraft, `@sjcad/leather`): Wet-Molding Negative-Mold Compensation, Gusset Corner-Dart Stress & Saddle-Stitch Thread-Tension Balance** | **Option C (Vertical #2 — CAM, `@sjcad/cam`): High-Speed Trochoidal / VoluMill Adaptive Slot Milling & Tool-Deflection Chatter Stability Lobe Bench** | **Option D (Vertical #3 — Horology, `@sjcad/horology`): Watch-Case Water-Resistance O-Ring Gasket Squeeze & Automatic Rotor Winding / Magic-Lever Reverser Efficiency** |
| :--- | :--- | :--- | :--- | :--- |
| **Owner Vertical Priority & Rotation (`OWNER-INPUTS.md` §1)** | **#2 (`OWNER` Rank 2 — Industrial Machinery!)** — exact balanced rotation **`W23 Leather -> W24 CAM -> W25 Horology -> W26 Leather -> W27 Industrial Machinery`**! Industrial Machinery (`@sjcad/assembly`) has not had a flagship since Wave 14 (`v1.3.0`)! | #1 (`OWNER` Rank 1), but Leathercraft **JUST** shipped Wave 26 (`v1.15.0`)! | #2 (`OWNER` Rank 2), but CAM shipped Wave 24 (`v1.13.0`) and already has `22` `Q-01` shards (`cam-probing-pickup` at `32.52 min` watch!). | #3 (`OWNER` Rank 3); Horology shipped Wave 25 (`v1.14.0`). |
| **Physical Shop & Golden Project Value (`OWNER-INPUTS.md` §2, §5)** | **DIRECTLY ADVANCES `MG-2` & `MG-3`:** Sizes bolted flange joints, aluminum vs steel tapped-hole thread engagement (`MG-3` Bridgeport fixture plates!), shaft diameters/wind-up, parallel key shear vs hub crushing (`MG-2` two-stage gear reducer!), and exports 1:1 DXF/SVG radial disc cams & 4-bar linkages for CNC / laser / Bridgeport DRO! | Incremental leather depth; `LG-1`..`LG-5` already covered by W12 + W23 + W26. | Targets incoming CNC mill (`TODO-OWNER`); zero manual Bridgeport or `MG-2` mechanical-design value. | Targets `HG-1` / `HG-3 (later)`; no active watch-case manufacturing shop yet. |
| **Empirical Codebase Gap & Zero-Duplication Proof** | **100% Verified Gap:** `@sjcad/assembly` has static `SE(3)` mates & BOM, `evaluateCamLiftLaw` (`mate-solver.ts:181`) has ONLY `{ lift, ds/dtheta }` (no acceleration/jerk, SHM/3-4-5, $\alpha(\theta)$, $\rho(\theta)$, undercut, or 2D profile), and `@sjcad/kernel/src/machinery/` has 3D envelopes only — **ZERO** mechanism kinematics, bolted-joint mechanics, or shaft-keyway stress/deflection engines exist! | Partial overlap with `squish-solver.ts` (`EQ-LEATH-003`) and `gusset-builder.ts` (`EQ-LEATH-005`). | Partial overlap with `milling-25d.ts` (`EQ-CAM-002` adaptive engagement) & `tool-library.ts`. | Verified gap, but lower vertical priority than Industrial Machinery (`Rank #2 > Rank #3`). |
| **WASM / RPC / Zero-Drift UI Cleanliness** | **`+0 B` frozen WASM**, **`52 -> 52` unchanged RPCs** (`GENERATE_HLR_PREVIEW` + `EXPORT_HLR_OR_SETUP_PACKAGE` via `HlrSourceKind = 'mechanisms-bench'`), **`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`**, **`0` extra WebGL draw calls**, **`0.0000%` drift on `29/29` goldens**; instant 2D SVG preview + 1:1 DXF/SVG cam export + Markdown calc sheet! | Clean via `StudioDrawer` (already extended in W23 & W26). | Heavy `P-18` + `CamPanel` / viewport toolpath overlay risk. | Clean `[hidden]` mode in `HorologyPanel` (already expanded in W25). |
| **`Q-01` Fleet Health & Wall-Time Impact** | **EXCELLENT:** `@sjcad/assembly` is the leanest pure-TS fleet (`4` shards / `6` pure modules, `62.53%` score); adding `2` focused pure-TS shards (`<= 580` / `<= 520` LOC, `>= 92%` V8 lines, `>= 78%` local Stryker) runs fast (`~6–12 min` CI) with `0` risk of pushing any shard near `38.0 min` and raises `@sjcad/assembly` further above `61%`! | `@sjcad/leather` already expanded `19 -> 21` shards in W26 (`46.77%`). | Adds weight to already-large `22`-shard `@sjcad/cam` package. | `@sjcad/horology` already expanded `2 -> 4` shards in W25 (`61.15%`). |
| **Projected `P-18` Br11 JS Cost (`Unverified — needs spike`)** | **LEAN (`~+3.4–5.4 KB` gross Br11)** — pure closed-form IEEE-754 math, reuses existing `MachineryPanel` SVG preview & `exportAc1015Dxf`/`exportLightburnSvg` worker exporters; all `4` new select lists + `'mechanisms-bench'` option offloaded to `shop-catalogs-v1.json` (`+0 B` prod JS)! | Moderate (`~+3.5–5.0 KB` Br11). | Heavy (`~+5.5–7.5 KB` Br11). | Moderate (`~+3.0–4.8 KB` Br11). |
| **License / IP Hygiene** | **100% Clean** — textbook classical kinematics (Grashof, Freudenstein/vector-loop, Norton/Shigley cams) and textbook machine-element mechanics (Shigley bolted joints, Rotscher frustum, von Mises, parallel keys); **zero** copyrighted ISO 898-1 / VDI 2230 / DIN 6885 proprietary tables committed (`sourceTag: 'reference-default'` on all public nominal reference tables!). | Clean. | Clean. | Clean (avoid licensed ISO 22810 / NIHS tables). |
| **Verdict** | **SELECTED — Wave 27 (`v1.16.0`) Primary Flagship** | Deferred (just shipped W26) | Deferred | Deferred |

### 2.2 Zero-`main.ts`-Edit RPC Proof & Zero-Golden-Drift UI Mount (`29 / 29` Historical Goldens `01`–`29` Locked)

Direct codebase audit of `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/ui/assembly-panel.ts`, and `packages/app/src/ui/machinery-panel.ts` established an **exact architectural proof** for the sole zero-`main.ts`-edit mount path:

1. **Why `AssemblyWorkbenchPanel` & `MachineryPanel` Tabs 1–2 CANNOT avoid editing `main.ts`/`cad-client.ts`:**
   - `AssemblyWorkbenchPanel` (`main.ts:2428-2480`): `onLoadPreset` calls `viewport?.setAssemblyScene(...)` (3D OCCT meshes required); `onUpdateInstance` destructures `{ visible, suppressed }`; `onExplodeChange` destructures `{ factor, strategy, showTraceLines }`. Zero extensible non-3D pass-through RPCs!
   - `MachineryPanel` Tab 1 (`Mates & Clash`, `main.ts:2525-2574`): `onSolveMates` passes only `AssemblyMateSummaryInput[]`; `onRunInterference` destructures `{ clearanceLimitMm, seedDemoClash }`.
   - `MachineryPanel` Tab 2 (`Sheet Metal`, `main.ts:2575-2599`): `onBuildSheetMetal` unconditionally invokes `viewport?.setAssemblyScene(makeSinglePartScene(...))` (3D OCCT meshes required).
2. **Why `MachineryPanel` Tab 3 (`HLR 2D Drawing`, `GENERATE_HLR_PREVIEW` + `EXPORT_HLR_OR_SETUP_PACKAGE`) requires LITERALLY `0` LINES EDITED in `main.ts`, `cad-client.ts`, AND `viewport/**`:**
   - **`main.ts:2600-2620` (`onGenerateHlr`):** Passes `params: HlrPreviewRequestParams` verbatim -> `validateHlrOrDrawing(params)` (`main.ts:2482-2493`, which checks `params.views.length > 0` — always true because `Front`/`Top`/`Right`/`Iso` are checked by default — and skips `validateTechnicalDrawingDraft` when `drawingSheet` is omitted!) -> `workerClient.generateHlrPreview(params)` (`cad-client.ts:647`, verbatim!) -> when `result.pmi3dScene === undefined`, clears any stale PMI overlay (`0` WebGL draw calls!) and stores `{ hlrPreview: result }` verbatim -> `machineryPanel.render(machineryState)`!
   - **`main.ts:2635-2647` (`onExportHlrOrPackage`):** Passes `(format, params)` verbatim -> `workerClient.exportHlrOrSetupPackage(format, params)` (`cad-client.ts:651`, verbatim!) -> downloads `res.filename` via `exportArtifact(res.filename, res.payloadBytes ?? res.payloadText, res.mimeType)` -> stores `{ lastHlrExport: res }` verbatim!
   - **`cad.worker.ts:3974` (`handleGenerateHlrPreview`) & `L4079` (`handleExportHlrOrSetupPackage`):** Short-circuiting `if (params.source === 'mechanisms-bench')` BEFORE `withHlrTargetShape(...)` executes 100% pure-TS `@sjcad/assembly` mechanism & machine-element physics with **zero OCCT/WASM calls (`P-13 = 0`)**, renders crisp 1:1 2D SVG schematics (4-bar linkage + coupler locus, crank-slider envelope, or radial disc cam pitch + cam profile curves) into `#hlrSvgEl`, exports 1:1 AC1015 DXF (`hlr-dxf`) and LightBurn SVG (`hlr-svg`) via existing `exportAc1015Dxf`/`exportLightburnSvg`, AND exports the full `K-08 3×` deterministic LF-only Markdown engineering calculation sheet via `machining-setup-package`!
3. **Zero-Golden-Drift Proof Across ALL `29 / 29` Historical Layer 2 Scripts (`01`–`29`):**
   Direct scan of every script in `packages/app/handson/scripts/` confirmed that **exactly `5` historical scripts** open `MachineryPanel` Tab 3 (`mach-tab-hlr`):
   - `10-w6-mates-sheet-metal-hlr.handson.ts:155-161`: selects `mach-hlr-source = 'active-sheet-metal'`.
   - `20-w17-technical-drawings.handson.ts:31,165-167`: uses default `'active-document'`, then `'active-assembly'`.
   - `22-w19-gdt-multisheet-dro.handson.ts:31,52,164-166`: uses `'active-document'`, then `'active-assembly'`.
   - `23-w20-step-ap242-pmi.handson.ts:31,132-134`: uses `'active-document'`, then `'active-assembly'`.
   - `25-w22-3d-pmi-mbd-stackup.handson.ts:31,42,189`: uses default `'active-document'`.
   - All other `24` scripts (`01`–`09`, `11`–`19`, `21`, `24`, `26`–`29`) NEVER open `MachineryPanel`!

| UI Mount Option | Impact on `10-*` (`active-sheet-metal`) | Impact on `20-*`, `22-*`, `23-*`, `25-*` (`active-document` / `active-assembly`) | Impact on Other `24` Scripts (`01`–`09`, `11`–`19`, `21`, `24`, `26`–`29`) | `main.ts` / `cad-client.ts` Edits | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **U1: Append `'mechanisms-bench'` to `shop-catalogs-v1.json::uiSelectOptions['mach-hlr-source']` (`+0 B` prod JS) + mount `[hidden]` `data-testid="mach-mechanisms-controls"` right after `this.#hlrSourceSelect` row in `machinery-panel.ts:810`, revealed ONLY when `mach-hlr-source === 'mechanisms-bench'` (mirroring `#pmiControlsEl` at `L736-738,766-779` & CSS `.mach-pmi-3d-controls[hidden] { display: none; }` at `styles.css:1646`)** *(RECOMMENDED)* | **`0.0000%` drift** (closed `<select>` shows `'Active Sheet Metal Part'`; `mach-mechanisms-controls.hidden === true`, `0 px`!) | **`0.0000%` drift** (closed `<select>` shows `'Active Document Solid'` / `'Active Assembly'`; `mach-mechanisms-controls.hidden === true`, `0 px`!) | **`0.0000%` drift** (`machinery-panel.hidden === true`) | **`0` lines!** (`main.ts:2600-2647` & `cad-client.ts:647-653` already pass `params` verbatim!) | **SELECTED** |
| U2: Add a 4th tab (`Mechanisms`) to `MachineryPanel` tab strip | **FAIL** — shifts tab strip pixels on `10-*`, `20-*`, `22-*`, `23-*`, `25-*`! | **FAIL** | `0%` | Required (`MachineryTab` + callbacks) | **REJECTED** |
| U3: Add visible `<details>` section inside `AssemblyWorkbenchPanel` or `MachineryPanel` Tab 1 | **FAIL** — shifts vertical height & pixels on `09-*`, `10-*`, `17-*`, `20-*`, `22-*`, `23-*`! | **FAIL** | `0%` | Required (new RPC or callback) | **REJECTED** |

### 2.3 Cross-Cutting Wave 27 Scope Alignment (`Q-01` Leather Ratchet, `cam-probing-pickup` Watch & `Q-04` Hold)

1. **`Q-01` Upward Ratchet & Shard Health Alignment (Final Binding Verdict Locked by `@hamilton` `A23`):**
   - **`@sjcad/leather` (`42%` -> Candidate `44%` vs `45%`):** Live 2-vCPU CI run `48956520106` (`2026-12-12-af1a947-summary.json:154-232`) verified **`46.7687%`** (`+2.88 pp` surge across `21` shards / `16,665` scored mutants: `killed = 7,518`, `timeout = 276` [`1.656%`], `survived = 7,413`, `noCoverage = 1,458`, **`killed`-only `45.1125%`**). Exact candidate margins:
     - **`44%` (`+2 pp`):** margin `+2.7687 pp` (`+461.40` muts), **`M/TO = 1.67×`**, `killed`-only margin `+1.1125 pp` (strongly safe!).
     - **`45%` (`+3 pp`):** margin `+1.7687 pp` (`+294.75` muts), `M/TO = 1.07×`, `killed`-only margin `+0.1125 pp` (razor-thin; defer binding lock to `@hamilton` `A23`!).
     - Exact file sync anchors: `packages/leather/stryker.config.json:55` (`"break": 42`) and `packages/kernel/tests/w11-group-q-tools.test.ts:525,1533`.
   - **`cam-probing-pickup` Proactive `@anchor` Split Evaluation (`A23` Decision):** Wall time trended `23.60 -> 30.20 -> 32.52 min` on live 2-vCPU CI (just `29 s` under the `33.0 min` watch trigger and `5.48 min` under the `38.0 min` hard cap). If `@hamilton` `A23` approves a proactive contiguous blank-line `@anchor` split in Phase 27A Track A (`cam-probing-pickup` -> `cam-probing-pickup-a` + `cam-probing-pickup-b`, `18 -> 19` split files, `107 -> 108` shards), Track C will cleanly layer our `+2` `@sjcad/assembly` shards on top (`108 -> 110` shards, `19` split files); if `A23` holds `cam-probing-pickup` unsplit, Track C moves `107 -> 109` shards (`18` split files). Either way, **`Writable(Track A) ∩ Writable(Track B) = ∅`** remains 100% intact!
   - **Other 5 Packages:** Hold `@sjcad/kernel` (`60%`, `60.64%`), `@sjcad/interchange` (`50%`, `51.66%`), `@sjcad/horology` (`58%`, `61.15%`), `@sjcad/assembly` (`61%`, `62.53%` ahead of expanding `4 -> 6` shards!), and `@sjcad/cam` (`47%`, `48.89%`).
2. **`Q-04` ESLint `10`-Group Hold (`0` Edits to `scripts/run-lint.mjs`):**
   - At `v1.15.0`, `Q-04` ran **`9.80 s` bench / `9.90 s` warm (`< 10.80 s` target, Max RSS `1.281 GiB`)** across `597` files / `10` groups (giving `~1.00 s` headroom after Wave 26's `app-src` split). Wave 27 adds only `~7` new TS files (`597 -> ~604`), including `5` inside `domain-horology-asm` (`packages/assembly/src/mechanisms/` + `tests/mechanisms/`), well within `10`-group capacity. **HOLD `10` `LINT_GROUPS`** (final verification by `@hamilton` `A23`).

---

## 3. Exact Headless `@sjcad/assembly` Architecture, Data Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/worker/cad-client.ts`, `packages/app/src/viewport/**`, or `wasm/**` Edits!)

| Package | File Path | Action & Phase | Responsibility |
| :--- | :--- | :--- | :--- |
| `@sjcad/assembly` | `packages/assembly/src/mechanisms/planar-kinematics.ts` | `[NEW]` *(Ph. 27A Track B)* | Pure-TS Grashof 4-bar linkage classifier & branch-consistent vector-loop position/velocity/acceleration/MA/transmission-angle/coupler-locus solver (`Trap M4`), offset crank-slider kinematics/stroke/$Q_R$/lockup guard (`Trap M5`), and radial disc cam-follower ($C^2/C^3$ cycloidal, harmonic/SHM, 3-4-5 polynomial) pressure-angle/pitch+cam curvature/undercut-cusp guard & closed 2D cam profile polyline synthesizer (`EQ-ASSY-006`, `Trap M6`). `<= 580 LOC`, `0` OCCT imports, `0` runtime `@sjcad/kernel` imports, `0` `TS2308` collisions. |
| `@sjcad/assembly` | `packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts` | `[NEW]` *(Ph. 27A Track B)* | Pure-TS bolted-joint tensile stress area $A_t$, series bolt stiffness $k_b$, exact $30^\circ$ Rotscher frustum member stiffness $k_m$, stiffness factor $C$, torque-preload $T = K F_i d$ dry-vs-lubricated over-yield trap (`Trap M7`), separation $n_0$ / proof $n_p$ / Modified Goodman & Soderberg fatigue, tapped-hole thread-stripping minimum engagement $L_{e,\min}$ (`Trap M8`), solid/hollow circular shaft torsional shear, wind-up $\theta$ (`rad` & `deg/m`), combined bending-torsion von Mises w/ keyseat $K_f/K_{fs}$, ASME weakening $k_w$, parallel-key shear vs hub/shaft crushing bearing stress (`Trap M9`), and `K-08 3×` deterministic LF-only Markdown & JSON calculation sheet output (`EQ-ASSY-007`). `<= 520 LOC`, `0` OCCT imports, `0` `TS2308` collisions. |
| `@sjcad/assembly` | `packages/assembly/src/mechanisms/index.ts` | `[NEW]` *(Ph. 27A Track B)* | Subfolder barrel ONLY re-exporting `./planar-kinematics.js` & `./bolted-joint-and-shaft-keyway.js` (`packages/assembly/src/index.ts` stays untouched during Track B -> **`+0 B` App JS**!). |
| `@sjcad/assembly` | `packages/assembly/vitest.stryker.config.ts` | `[EDIT]` *(Ph. 27A Track B)* | Append `'tests/mechanisms/planar-kinematics.test.ts'` and `'tests/mechanisms/bolted-joint-and-shaft-keyway.test.ts'` to the explicit `include` array at `L11-18` (required because `@sjcad/assembly` lists files explicitly rather than a glob; zero conflict with Track A!). |
| `@sjcad/assembly` | `packages/assembly/tests/mechanisms/planar-kinematics.test.ts` | `[NEW]` *(Ph. 27A Track B)* | Pure-TS Node test suite (`0` OCCT imports) covering `EQ-ASSY-006`, `Trap M4`–`M6`, Grashof 6-class matrix, finite-difference velocity/acceleration parity `<= 1e-7`, offset crank-slider `S = 61.370286 mm` & `Q_R = 1.090006` & lockup rejection, cycloidal/harmonic/poly345 cam laws, offset `e = +8 mm` curvature exactness, `Rb=18, rf=14, h=20, beta=45°` true undercut `rho_cam = -2.004599 mm < 0`, `>= 92%` V8 line cov, `>= 78%` local Stryker. |
| `@sjcad/assembly` | `packages/assembly/tests/mechanisms/bolted-joint-and-shaft-keyway.test.ts` | `[NEW]` *(Ph. 27A Track B)* | Pure-TS Node test suite (`0` OCCT imports) covering `EQ-ASSY-007`, `Trap M7`–`M9`, M10×1.5 Class 10.9 exact $A_t, k_b, k_m, C, n_0, n_p, n_{f,\text{Goodman}}, n_{f,\text{Soderberg}}$, dry-vs-moly `125.00%` over-yield trap, 6061-T6 tapped-hole stripping `Le_min = 14.301159 mm` (`SF = 0.6992` at `1D`), `25 mm` shaft `2.260845 deg/m` stiffness failure & `8×7` key `2.3736×` aluminum-hub crushing governance, `K-08 3×` LF-only Markdown/JSON determinism, `>= 92%` V8 line cov, `>= 78%` local Stryker. |
| `Q-01` | `packages/leather/stryker.config.json`, `[conditional per A23] scripts/run-mutation-summary.mjs`, `[conditional per A23] .github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 27A Track A)* | Lock Hamilton `A23` upward `@sjcad/leather` (`L55`: `42 -> 44` [or binding `A23` floor]) `Q-01` floor + CLI negative fail control (`w11-group-q-tools.test.ts:525,1533`); apply proactive `cam-probing-pickup` blank-line `@anchor` split ONLY IF locked by `@hamilton` `A23`. **`Writable(Track A) ∩ Writable(Track B) = ∅`!** |
| `@sjcad/assembly` & `Q-01` | `packages/assembly/src/index.ts`, `packages/assembly/stryker.config.json`, `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Ph. 27B Track C)* | Wire `export * from './mechanisms/index.js';` right after `packages/assembly/src/index.ts:96` (`0` `TS2308` collisions verified across all `56` symbols!); append `"src/mechanisms/planar-kinematics.ts"` & `"src/mechanisms/bolted-joint-and-shaft-keyway.ts"` to `packages/assembly/stryker.config.json` (`L23`, holding `L28` `"break": 61`); add `assembly-mechanisms-kinematics` & `assembly-mechanisms-joints` across `run-mutation-summary.mjs:139`, `mutation.yml:1,12,465,684`, and `w11-group-q-tools.test.ts` (`107 -> 109` [or `108 -> 110` if Track A split `cam-probing-pickup`], `104 -> 106` Ph. 2A modules, `121 -> 123` total mutated files). |
| `@sjcad/app` | `packages/app/src/worker/protocol.ts`, `packages/app/src/worker/cad.worker.ts` | `[EDIT]` *(Ph. 27B Track C)* | Add `'mechanisms-bench'` to `HlrSourceKind` (`protocol.ts:768`), additive optional `mechanisms?` (`L817`) & `mechanismsReport?` (`L857`) (**`52 -> 52` unchanged RPCs!**); short-circuit `if (params.source === 'mechanisms-bench')` inside `handleGenerateHlrPreview` (`cad.worker.ts:3974`) and `handleExportHlrOrSetupPackage` (`cad.worker.ts:4079`) feeding inline SVG schematic, 1:1 AC1015 DXF / LightBurn SVG cam/linkage export, and `K-08 3×` Markdown engineering calc sheet (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` extra WebGL draw calls, Single-Side Worker Guard clean!). |
| `@sjcad/app` | `packages/app/src/ui/machinery-panel.ts`, `packages/app/src/styles.css` | `[EDIT]` *(Ph. 27B Track C)* | Mount `[hidden]` `data-testid="mach-mechanisms-controls"` right after `this.#hlrSourceSelect` row (`machinery-panel.ts:810`), toggled ONLY when `mach-hlr-source === 'mechanisms-bench'`, syncing `mach-mech-shaft-dia-mm` in `#applyDisplayUnit` (`L858-902`, `0.000 µm` `mm`/`µm`/`in` parity), rendering `mechanismsReport` diagnostics (`0` runtime `@sjcad/assembly` imports, `0` `M*` jargon, **`0.0000%` drift on `29/29` goldens `01`–`29`**!); add `.mach-mechanisms-controls[hidden] { display: none; }` alongside `styles.css:1646`. |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 27B Track C)* | Append `{ value: 'mechanisms-bench', label: 'Mechanisms, Cam & Bolted-Joint / Shaft-Keyway Bench' }` to `uiSelectOptions['mach-hlr-source']` + add `uiSelectOptions['mach-mech-mode']`, `['mach-mech-cam-law']`, `['mach-mech-bolt-class']`, `['mach-mech-bolt-lube']` (`+0 B` prod JS!) + mandatory two-pass `chunkCopyBlocksMain`/`chunkCopyBlocksWorker` refresh (`0` rogue keys, `0` unused, `0` OOB, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`); add `8` static lexicographic `OR-14` entries (`732 -> 740`, `33` prefixes unchanged, `0` collisions, `0` `M*` jargon). |
| `@sjcad/app` & Docs | `packages/app/tests/{w26-leather-production-studio,w27-machinery-mechanisms-bench,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w27-machinery-mechanisms-bench}.spec.ts`, `packages/app/handson/scripts/30-w27-machinery-mechanisms-bench.handson.ts`, `docs/handson/scripts/30-w27-machinery-mechanisms-bench.md`, `docs/manual/{README,04-assemblies-machinery-and-sheet-metal.md,06-interchange-and-physical-manufacturing.md,formula-registry.json}` | `[NEW]`/`[EDIT]` *(Ph. 27B Track C)* | Relax `w26-leather-production-studio.test.ts:154` (`toBeGreaterThanOrEqual(732)`); new `w27-machinery-mechanisms-bench.test.ts` locking `740/33`, `52 -> 52`, Single-Side Guard & `0` `main.ts`/`cad-client.ts`/`viewport` edits; `OR-18` `77 -> 79` (`EQ-ASSY-006`/`EQ-ASSY-007`, `"1.16.0"`, strictly preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`, `25 -> 26` `manual:audit`); Playwright E2E (`57 -> 58`) + `hover-help.spec.ts:185-187`; Layer 2 Script `30` (`127 -> 131`, `4/4 PROVED_FAIL`, `0` hooks, **`29/29` historical golden dirs `01`–`29` untouched!**). |

### 3.2 Exact Pure-TS Contracts — Module 1 (`packages/assembly/src/mechanisms/planar-kinematics.ts`, `EQ-ASSY-006`, Canonical IEEE-754 `mm` & `rad`)

Verified **`0` `TS2308` collisions** across all `56` proposed exported symbols (`27` in Module 1 + `29` in Module 2) against all `13` existing files in `packages/assembly/src/**`:

```ts
export type MechanismErrorCode =
  | 'INVALID_FOUR_BAR_PARAMS'
  | 'NON_ASSEMBLABLE_LINKAGE'
  | 'FOUR_BAR_POSITION_UNREACHABLE'
  | 'INVALID_CRANK_SLIDER_PARAMS'
  | 'CRANK_SLIDER_LOCKUP'
  | 'INVALID_CAM_PARAMS'
  | 'INVALID_BOLTED_JOINT_PARAMS'
  | 'INVALID_SHAFT_KEYWAY_PARAMS';

export class MechanismError extends RangeError {
  readonly code: MechanismErrorCode;

  constructor(code: MechanismErrorCode, message: string) {
    super(message);
    this.name = 'MechanismError';
    this.code = code;
  }
}

export type MechanismSourceTag = 'reference-default' | 'owner-measured';

export type GrashofLinkageClass =
  | 'crank-rocker'
  | 'double-crank'
  | 'rocker-crank'
  | 'grashof-double-rocker'
  | 'change-point'
  | 'triple-rocker';

export type FourBarAssemblyBranch = 'open' | 'crossed';

export interface FourBarLinkageInput {
  /** Fixed ground link L1 (O2 -> O4) in mm. */
  readonly groundMm: number;
  /** Input crank link L2 (O2 -> A) in mm. */
  readonly crankMm: number;
  /** Coupler link L3 (A -> B) in mm. */
  readonly couplerMm: number;
  /** Output rocker/follower link L4 (O4 -> B) in mm. */
  readonly rockerMm: number;
  /** Optional coupler tracer point offset from joint A along/relative to AB (default r = L3/2, angle = 0). */
  readonly couplerPointRadiusMm?: number | undefined;
  readonly couplerPointAngleRad?: number | undefined;
  readonly branch?: FourBarAssemblyBranch | undefined;
}

export interface FourBarClassification {
  readonly linkageClass: GrashofLinkageClass;
  readonly shortestMm: number;
  readonly longestMm: number;
  readonly grashofMarginMm: number; // (P + Q) - (S + L)
  readonly inputFullRotation: boolean;
  readonly isChangePoint: boolean;
  /** Exact analytical min/max effective transmission angle mu in [0, 90] deg for full-rotation inputs (null if non-full). */
  readonly analyticMinTransmissionDeg: number | null;
  readonly analyticMaxTransmissionDeg: number | null;
  readonly warnings: readonly string[];
}

export interface FourBarPoseResult {
  readonly theta2Rad: number;
  readonly theta3Rad: number;
  readonly theta4Rad: number;
  readonly omega3RadPerS: number;
  readonly omega4RadPerS: number;
  readonly alpha3RadPerS2: number;
  readonly alpha4RadPerS2: number;
  readonly jointAMm: readonly [number, number];
  readonly jointBMm: readonly [number, number];
  readonly couplerPointMm: readonly [number, number];
  readonly transmissionAngleDeg: number; // acute mu_eff in [0, 90]
  readonly mechanicalAdvantage: number | null; // w2 / w4, null at rocker dead-center |w4| < 1e-12
  readonly closureResidualMm: number;
  readonly singular: boolean;
}

export interface FourBarCycleSweepResult {
  readonly classification: FourBarClassification;
  readonly samples: readonly FourBarPoseResult[];
  readonly couplerLocusMm: readonly (readonly [number, number])[];
  readonly minTransmissionAngleDeg: number;
  readonly maxTransmissionAngleDeg: number;
  readonly peakAbsOmega4RadPerS: number;
  readonly peakAbsAlpha4RadPerS2: number;
  readonly transmissionStatus: 'ok' | 'warning-below-40deg' | 'critical-jamming-below-25deg';
  readonly warnings: readonly string[];
}

export interface CrankSliderInput {
  /** Crank radius r in mm (> 0). */
  readonly crankRadiusMm: number;
  /** Connecting-rod length l in mm (> 0; requires |e| + r < l for full rotation). */
  readonly rodLengthMm: number;
  /** Signed slider line-of-action offset e in mm (default 0). */
  readonly offsetMm?: number | undefined;
}

export interface CrankSliderPoseResult {
  readonly theta2Rad: number;
  readonly sliderPositionMm: number;
  readonly rodAngleRad: number;
  readonly rodAngularVelocityRadPerS: number;
  readonly sliderVelocityMmPerS: number;
  readonly sliderAccelMmPerS2: number;
  readonly crankPinMm: readonly [number, number];
  readonly sliderPinMm: readonly [number, number];
}

export interface CrankSliderCycleSweepResult {
  readonly rodRatioLambda: number; // r / l
  readonly xMinMm: number;
  readonly xMaxMm: number;
  readonly strokeMm: number; // exact sqrt((l+r)^2 - e^2) - sqrt((l-r)^2 - e^2)
  readonly naiveInlineStrokeMm: number; // 2 * r (proves Trap M5 delta when e != 0)
  readonly strokeDeltaOverInlineMm: number;
  readonly extendedDeadCenterDeg: number;
  readonly retractedDeadCenterDeg: number;
  readonly quickReturnRatio: number; // Q_R >= 1.0
  readonly maxAbsRodAngleDeg: number;
  readonly peakAbsVelocityMmPerS: number;
  readonly peakAbsAccelMmPerS2: number;
  readonly samples: readonly CrankSliderPoseResult[];
  readonly warnings: readonly string[];
}

export type RadialCamMotionLaw = 'dwell' | 'cycloidal' | 'harmonic' | 'poly345';

export interface RadialCamSegmentSpec {
  readonly law: RadialCamMotionLaw;
  /** Angular duration beta_k in degrees (> 0; all segments must sum to exactly 360 deg within 1e-6 deg). */
  readonly spanDeg: number;
  /** Net lift delta h_k in mm (+ for rise, - for return, 0 for dwell). */
  readonly liftDeltaMm: number;
}

export interface RadialCamInput {
  /** Base circle radius R_b in mm (> 0). */
  readonly baseRadiusMm: number;
  /** Roller follower radius r_f in mm (>= 0; 0 = knife-edge). Prime circle R_p = R_b + r_f. */
  readonly rollerRadiusMm: number;
  /** Translating follower offset e in mm (+e reduces rise pressure angle for CCW cam; requires |e| < R_p). */
  readonly offsetMm?: number | undefined;
  /** Cam angular speed omega in rad/s (> 0). */
  readonly omegaRadPerS: number;
  /** Piecewise [0, 360] deg schedule returning smoothly to 0 lift at 360 deg. */
  readonly segments: readonly RadialCamSegmentSpec[];
  /** Number of discrete profile samples around 360 deg (default 180, range [36, 720]). */
  readonly sampleCount?: number | undefined;
}

export interface RadialCamSamplePoint {
  readonly thetaDeg: number;
  readonly displacementMm: number;
  readonly velocityMmPerS: number;
  readonly accelMmPerS2: number;
  readonly jerkMmPerS3: number;
  readonly pressureAngleDeg: number;
  readonly pitchRadiusOfCurvatureMm: number;
  readonly camRadiusOfCurvatureMm: number;
  readonly pitchPointMm: readonly [number, number];
  readonly camProfilePointMm: readonly [number, number];
}

export interface RadialCamSynthesisResult {
  readonly baseRadiusMm: number;
  readonly primeRadiusMm: number;
  readonly rollerRadiusMm: number;
  readonly offsetMm: number;
  readonly maxLiftMm: number;
  readonly maxAbsPressureAngleDeg: number;
  readonly minConvexPitchRadiusMm: number;
  readonly minConvexCamRadiusMm: number;
  readonly peakAbsVelocityMmPerS: number;
  readonly peakAbsAccelMmPerS2: number;
  readonly peakAbsJerkMmPerS3: number;
  readonly hasUndercutOrCusp: boolean;
  readonly exceedsPressureAngleLimit: boolean;
  readonly passed: boolean;
  readonly pitchCurvePointsMm: readonly (readonly [number, number])[];
  readonly camProfilePointsMm: readonly (readonly [number, number])[];
  readonly samples: readonly RadialCamSamplePoint[];
  readonly warnings: readonly string[];
}

export type PlanarMechanismPresetId =
  | 'grashof-crank-rocker'
  | 'offset-crank-slider'
  | 'radial-disc-cam';

export interface PlanarMechanismPreset {
  readonly id: PlanarMechanismPresetId;
  readonly label: string;
  readonly sourceTag: 'reference-default';
  readonly fourBar: FourBarLinkageInput;
  readonly crankSlider: CrankSliderInput;
  readonly radialCam: RadialCamInput;
}

export const PLANAR_MECHANISM_PRESETS: Readonly<Record<PlanarMechanismPresetId, PlanarMechanismPreset>> = /* ... */;

export function classifyGrashofFourBar(input: FourBarLinkageInput): FourBarClassification;
export function solveFourBarPose(
  input: FourBarLinkageInput,
  theta2Rad: number,
  omega2RadPerS?: number,
  alpha2RadPerS2?: number,
): FourBarPoseResult;
export function sweepFourBarCycle(
  input: FourBarLinkageInput,
  options?: { readonly omega2RadPerS?: number; readonly alpha2RadPerS2?: number; readonly stepCount?: number },
): FourBarCycleSweepResult;
export function solveCrankSliderPose(
  input: CrankSliderInput,
  theta2Rad: number,
  omega2RadPerS?: number,
  alpha2RadPerS2?: number,
): CrankSliderPoseResult;
export function sweepCrankSliderCycle(
  input: CrankSliderInput,
  options?: { readonly omega2RadPerS?: number; readonly alpha2RadPerS2?: number; readonly stepCount?: number },
): CrankSliderCycleSweepResult;
export function evaluateRadialCamMotionLaw(
  law: RadialCamMotionLaw,
  u: number,
  liftDeltaMm: number,
  spanRad: number,
): { readonly s: number; readonly dsDTheta: number; readonly d2sDTheta2: number; readonly d3sDTheta3: number };
export function synthesizeRadialDiscCam(input: RadialCamInput): RadialCamSynthesisResult;
```

### 3.3 Exact Pure-TS Contracts — Module 2 (`packages/assembly/src/mechanisms/bolted-joint-and-shaft-keyway.ts`, `EQ-ASSY-007`, Canonical IEEE-754 `mm`, `N`, `MPa`, `N·m`)

```ts
import type { MechanismSourceTag } from './planar-kinematics.js';

export type BoltPropertyClassId = '4.6' | '8.8' | '10.9' | '12.9' | 'A2-70' | 'A4-80';

export interface BoltPropertyClassSpec {
  readonly id: BoltPropertyClassId;
  readonly label: string;
  readonly proofStrengthMpa: number;
  readonly yieldStrengthMpa: number;
  readonly ultimateStrengthMpa: number;
  readonly enduranceLimitMpa: number; // rolled-thread reference default (Shigley class)
  readonly elasticModulusMpa: number;
  readonly sourceTag: 'reference-default';
}

export type BoltLubricationPresetId =
  | 'dry-black-oxide'
  | 'zinc-plated-dry'
  | 'oiled-steel'
  | 'moly-anti-seize'
  | 'waxed-ptfe'
  | 'stainless-dry-galling-risk';

export interface BoltLubricationPreset {
  readonly id: BoltLubricationPresetId;
  readonly label: string;
  readonly nutFactorK: number;
  readonly gallingWarning: boolean;
  readonly sourceTag: 'reference-default';
}

export type ClampedMemberMaterialId =
  | 'steel-1018'
  | 'steel-4140'
  | 'cast-iron-class30'
  | 'aluminum-6061-t6'
  | 'brass-c36000';

export interface ClampedMemberMaterialSpec {
  readonly id: ClampedMemberMaterialId;
  readonly label: string;
  readonly elasticModulusMpa: number;
  readonly yieldStrengthMpa: number;
  readonly ultimateStrengthMpa: number;
  readonly sourceTag: 'reference-default';
}

export interface ClampedLayerSpec {
  readonly thicknessMm: number;
  readonly elasticModulusMpa: number;
}

export interface BoltedJointInput {
  /** Nominal metric major diameter d in mm (e.g. 10 for M10). */
  readonly nominalDiameterMm: number;
  /** Thread pitch p in mm (e.g. 1.5 for M10x1.5). */
  readonly pitchMm: number;
  readonly propertyClass: BoltPropertyClassId;
  /** Total clamped grip length L_grip in mm (sum of layers if layers supplied). */
  readonly gripLengthMm: number;
  /** Unthreaded shank length within grip l_d in mm (default L_grip / 2; threaded l_t = L_grip - l_d). */
  readonly unthreadedGripLengthMm?: number | undefined;
  /** Washer / under-head bearing diameter D_w in mm (default 1.5 * d). */
  readonly washerBearingDiameterMm?: number | undefined;
  /** Clamped member material preset (or explicit multi-layer stack). */
  readonly memberMaterial: ClampedMemberMaterialId;
  readonly clampedLayers?: readonly ClampedLayerSpec[] | undefined;
  /** Target preload fraction of proof load F_p (default 0.75 reusable / 0.90 permanent). */
  readonly preloadFractionOfProof?: number | undefined;
  /** Actual lubrication state during assembly. */
  readonly lubrication: BoltLubricationPresetId;
  /** Optional explicit applied wrench torque in N*m (exposes Trap M7 dry-torque-on-lubed-bolt over-yield!). */
  readonly appliedTorqueNm?: number | undefined;
  /** External fluctuating tensile load P (0 -> P) per bolt in N (>= 0). */
  readonly externalTensileLoadN: number;
  /** Optional tapped-hole host material & engaged thread length L_e in mm (Trap M8 stripping audit). */
  readonly tappedHostMaterial?: ClampedMemberMaterialId | undefined;
  readonly threadEngagementLengthMm?: number | undefined;
}

export interface BoltedJointResult {
  readonly tensileStressAreaMm2: number;
  readonly nominalShankAreaMm2: number;
  readonly boltStiffnessNPerMm: number;
  readonly memberStiffnessNPerMm: number;
  readonly jointStiffnessFactorC: number;
  readonly proofLoadN: number;
  readonly targetPreloadN: number;
  readonly actualPreloadN: number;
  readonly proofUtilizationPct: number;
  readonly recommendedTorqueNm: number;
  readonly appliedTorqueNm: number;
  readonly drySpecTorqueNm: number;
  readonly boltTensionUnderLoadN: number;
  readonly remainingClampForceN: number;
  readonly separationSafetyFactorN0: number;
  readonly proofSafetyFactorNp: number;
  readonly overloadFactorNl: number;
  readonly preloadStressMpa: number;
  readonly alternatingStressMpa: number;
  readonly meanStressMpa: number;
  readonly goodmanFatigueFactor: number;
  readonly soderbergFatigueFactor: number;
  readonly minThreadEngagementMm: number | null;
  readonly threadStrippingSafetyFactor: number | null;
  readonly preloadStatus: 'ok' | 'over-yield-trap' | 'under-preloaded';
  readonly separationStatus: 'clamped' | 'joint-separated';
  readonly threadStripStatus: 'not-applicable' | 'ok' | 'stripping-risk';
  readonly passed: boolean;
  readonly sourceTag: MechanismSourceTag;
  readonly warnings: readonly string[];
}

export interface ParallelKeySpec {
  readonly minShaftDiaMm: number;
  readonly maxShaftDiaMm: number;
  readonly widthBMm: number;
  readonly heightHMm: number;
  readonly shaftGrooveDepthT1Mm: number;
  readonly hubGrooveDepthT2Mm: number;
  readonly sourceTag: 'reference-default';
}

export type ShaftMaterialId = 'steel-1045-cd' | 'steel-4140-ht' | 'stainless-304' | 'aluminum-6061-t6' | 'bronze-c93200';

export interface ShaftMaterialSpec {
  readonly id: ShaftMaterialId;
  readonly label: string;
  readonly shearModulusMpa: number;
  readonly yieldStrengthMpa: number;
  readonly ultimateStrengthMpa: number;
  readonly sourceTag: 'reference-default';
}

export interface ShaftKeywayInput {
  readonly outerDiameterMm: number;
  readonly innerDiameterMm?: number | undefined; // 0 for solid shaft
  readonly unsupportedLengthMm: number;
  readonly torqueNm: number;
  readonly bendingMomentNm?: number | undefined;
  readonly shaftMaterial: ShaftMaterialId;
  readonly hubMaterial?: ClampedMemberMaterialId | undefined;
  readonly keyYieldStrengthMpa?: number | undefined; // default 370 MPa (1018 cold-drawn keystock)
  readonly keyEffectiveLengthMm?: number | undefined; // default 1.25 * d_o
  readonly hasKeyway?: boolean | undefined; // default true
  readonly bendingKf?: number | undefined; // default 2.14 profiled keyseat
  readonly torsionKfs?: number | undefined; // default 3.00 profiled keyseat
  readonly stiffnessTier?: 'precision-0.25-deg-m' | 'general-1.00-deg-m' | undefined;
}

export interface ShaftKeywayResult {
  readonly polarMomentJmm4: number;
  readonly areaMomentImm4: number;
  readonly nominalTorsionalShearMpa: number;
  readonly nominalBendingStressMpa: number;
  readonly vonMisesNominalMpa: number;
  readonly vonMisesKeyseatMpa: number;
  readonly shaftYieldFactorNominal: number;
  readonly shaftYieldFactorKeyseat: number;
  readonly keywayWeakeningFactorKw: number;
  readonly twistAngleRad: number;
  readonly twistAngleDeg: number;
  readonly twistDegPerMeter: number;
  readonly stiffnessLimitDegPerMeter: number;
  readonly stiffnessStatus: 'ok' | 'exceeds-stiffness-limit';
  readonly keySpec: ParallelKeySpec | null;
  readonly keyEffectiveLengthMm: number;
  readonly tangentialForceN: number;
  readonly keyShearStressMpa: number;
  readonly keyCrushingStressMpa: number;
  readonly keyShearSafetyFactor: number;
  readonly keyCrushingSafetyFactor: number;
  readonly governingKeyMode: 'crushing' | 'shear' | 'none';
  readonly governingCrushingYieldMpa: number;
  readonly passed: boolean;
  readonly sourceTag: MechanismSourceTag;
  readonly warnings: readonly string[];
}

export interface MachineryBenchReportInput {
  readonly title: string;
  readonly mode: 'four-bar' | 'crank-slider' | 'radial-cam' | 'bolted-joint-shaft';
  readonly boltedJoint?: BoltedJointResult | undefined;
  readonly shaftKeyway?: ShaftKeywayResult | undefined;
  readonly kinematicsSummaryLines?: readonly string[] | undefined;
}

export interface MachineryBenchReportResult {
  readonly schemaVersion: '1.0.0';
  readonly title: string;
  readonly mode: MachineryBenchReportInput['mode'];
  readonly passed: boolean;
  readonly warnings: readonly string[];
  /** Deterministic K-08 3x byte-identical LF-only zero-timestamp Markdown engineering calc sheet. */
  readonly calculationSheetMarkdown: string;
  /** Deterministic K-08 3x byte-identical JSON report. */
  readonly reportJson: string;
}

export const BOLT_PROPERTY_CLASS_CATALOG: Readonly<Record<BoltPropertyClassId, BoltPropertyClassSpec>> = /* ... */;
export const BOLT_LUBRICATION_CATALOG: Readonly<Record<BoltLubricationPresetId, BoltLubricationPreset>> = /* ... */;
export const CLAMPED_MEMBER_MATERIAL_CATALOG: Readonly<Record<ClampedMemberMaterialId, ClampedMemberMaterialSpec>> = /* ... */;
export const PARALLEL_KEY_CATALOG: readonly ParallelKeySpec[] = /* ... */;
export const SHAFT_MATERIAL_CATALOG: Readonly<Record<ShaftMaterialId, ShaftMaterialSpec>> = /* ... */;

export function computeMetricTensileStressAreaMm2(nominalDiameterMm: number, pitchMm: number): number;
export function computeFrustumMemberStiffnessNPerMm(
  elasticModulusMpa: number,
  boltDiameterMm: number,
  bearingDiameterMm: number,
  thicknessMm: number,
): number;
export function evaluateBoltedJoint(input: BoltedJointInput): BoltedJointResult;
export function selectParallelKeyForShaft(outerDiameterMm: number): ParallelKeySpec;
export function evaluateShaftKeyway(input: ShaftKeywayInput): ShaftKeywayResult;
export function buildMachineryMechanismsBenchReport(input: MachineryBenchReportInput): MachineryBenchReportResult;
export function renderMachineryBenchMarkdown(
  report: Omit<MachineryBenchReportResult, 'calculationSheetMarkdown' | 'reportJson'>,
  details: MachineryBenchReportInput,
): string;
export function serializeMachineryBenchJson(
  report: Omit<MachineryBenchReportResult, 'calculationSheetMarkdown' | 'reportJson'>,
  details: MachineryBenchReportInput,
): string;
```

### 3.4 Undo/Redo Model, Off-Thread Worker (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`/`cad-client.ts`/`viewport/**`) & Zero-Drift `MachineryPanel` Contract (`@sjcad/app`)

1. **Undo/Redo & Memory Hygiene Model:**
   - All planar kinematics sweeps (4-bar, crank-slider, radial disc cam) and bolted-joint / shaft-keyway structural evaluations are **100% pure, stateless, off-thread computations** routed through existing **`GENERATE_HLR_PREVIEW` (`protocol.ts:1631`)** and **`EXPORT_HLR_OR_SETUP_PACKAGE` (`protocol.ts:1636`)**.
   - Does **not** mutate the parametric 3D feature tree or OCCT B-Rep arena, does **not** pollute the document undo/redo stack, allocates **zero** WASM handles (`P-13 = 0`), and adds **zero** WebGL draw calls (`result.pmi3dScene === undefined` in `main.ts:2608-2616`).
   - Reuses existing `exportAc1015Dxf` (`hlr-dxf`), `exportLightburnSvg` (`hlr-svg`), and `makeHlrTextArtifact` (`machining-setup-package` -> deterministic LF-only `.md` engineering calculation sheet) right inside `cad.worker.ts:4079`!
2. **Exact Additive `protocol.ts` Interfaces (`52 -> 52` Unchanged `WorkerRequest` Variants at `L1454-1725`):**
   - Extend `HlrSourceKind` (`protocol.ts:768`):
     `export type HlrSourceKind = 'active-document' | 'active-sheet-metal' | 'active-assembly' | 'mechanisms-bench';`
   - Extend `HlrPreviewRequestParams` (`protocol.ts:811-817`) with:
     `readonly mechanisms?: MachineryMechanismsRequestParams | undefined;`
   - Extend `HlrPreviewPayload` (`protocol.ts:841-857`) with:
     `readonly mechanismsReport?: MachineryMechanismsReportPayload | undefined;`
   - Exact compact payloads:
     ```ts
     export type MachineryMechanismsMode =
       | 'four-bar'
       | 'crank-slider'
       | 'radial-cam'
       | 'bolted-joint-shaft';

     export interface MachineryMechanismsRequestParams {
       readonly mode: MachineryMechanismsMode;
       readonly camLaw: RadialCamMotionLaw;
       readonly crankRpm: number;
       readonly boltClass: BoltPropertyClassId;
       readonly boltLubrication: BoltLubricationPresetId;
       readonly boltExternalLoadN: number;
       readonly shaftDiameterMm: number;
       readonly shaftTorqueNm: number;
     }

     export interface MachineryMechanismsReportPayload {
       readonly mode: MachineryMechanismsMode;
       readonly passed: boolean;
       readonly grashofClass: GrashofLinkageClass | null;
       readonly minTransmissionAngleDeg: number | null;
       readonly crankSliderStrokeMm: number | null;
       readonly quickReturnRatio: number | null;
       readonly camMaxPressureAngleDeg: number | null;
       readonly camMinConvexRadiusMm: number | null;
       readonly camHasUndercut: boolean;
       readonly boltStiffnessFactorC: number | null;
       readonly boltSeparationFactorN0: number | null;
       readonly boltProofUtilizationPct: number | null;
       readonly boltMinEngagementAlMm: number | null;
       readonly shaftTwistDegPerM: number | null;
       readonly keyShearSafetyFactor: number | null;
       readonly keyCrushingSafetyFactor: number | null;
       readonly governingKeyMode: 'crushing' | 'shear' | 'none';
       readonly warnings: readonly string[];
       readonly calculationSheetMarkdown: string;
     }
     ```
3. **Zero-Drift `MachineryPanel` Contextual Mount (`packages/app/src/ui/machinery-panel.ts`):**
   - Add `onChange` callback to `this.#hlrSourceSelect` (`L646`) toggling `this.#mechanismsControlsEl.hidden = this.#hlrSourceSelect.value !== 'mechanisms-bench'`.
   - Mount `this.#mechanismsControlsEl` (`data-testid="mach-mechanisms-controls"`, initialized `hidden = true`) inside the first `createPanelSection` of `this.#hlrPane` (`L810`), right after `createStudioRow(this.#hlrSourceSelect)`.
   - Sync `mach-mech-shaft-dia-mm` inside `#applyDisplayUnit` (`L858-902`, `0.000 µm` `mm`/`µm`/`in` round-trip parity).
   - Inside `#collectHlrParams` (`L904-970`), when `this.#hlrSourceSelect.value === 'mechanisms-bench'`, attach `mechanisms: { ... }` (and ensure `views: views.length > 0 ? views : ['front']` so `validateHlrViewSelection` in `main.ts:2486` always passes!).
   - Render `hlr.mechanismsReport` summary & status badges inside `render()` (`L1244-1327`); Single-Side Worker Guard keeps **zero** runtime `@sjcad/assembly` imports in `machinery-panel.ts` (`type`-only imports!).

---

## 4. Standards, Governing Equations, `Trap M4`–`M9`, `Q-01` Fleet, `OR-14` & `OR-18`

### 4.1 Governing Equations & Exact Node.js-Verified IEEE-754 Worked Examples (`EQ-ASSY-006` & `EQ-ASSY-007`)

All reference numerical values below were computed directly in Node.js (`IEEE-754` double precision) and verified against central finite-difference derivatives (`<= 1e-9` on 4-bar / `<= 1e-6` on offset cam):

#### `EQ-ASSY-006` — Planar Mechanism Kinematics: Grashof 4-Bar Linkage, Offset Crank-Slider & Radial Disc Cam-Follower Synthesis
1. **Grashof 4-Bar Linkage (`Trap M4`):**
   - Sorted lengths $S \le P \le Q \le L$; Grashof margin $\Delta_G = (P + Q) - (S + L)$.
   - Vector-loop closure $L_2 e^{i\theta_2} + L_3 e^{i\theta_3} = L_1 + L_4 e^{i\theta_4}$, diagonal $s = \sqrt{(L_1 - L_2\cos\theta_2)^2 + (L_2\sin\theta_2)^2}$, acute transmission angle:
     $$\mu_{\text{eff}} = \arccos\!\left(\left|\frac{L_3^2 + L_4^2 - s^2}{2 L_3 L_4}\right|\right) \in [0, \pi/2]$$
   - Closed-form velocity & acceleration ($\det \propto \sin(\theta_4 - \theta_3) = \pm\sin\mu$):
     $$\omega_3 = \frac{L_2 \omega_2 \sin(\theta_4 - \theta_2)}{L_3 \sin(\theta_3 - \theta_4)}, \qquad \omega_4 = \frac{L_2 \omega_2 \sin(\theta_3 - \theta_2)}{L_4 \sin(\theta_3 - \theta_4)}$$
     $$R_x = L_2\alpha_2\sin\theta_2 + L_2\omega_2^2\cos\theta_2 + L_3\omega_3^2\cos\theta_3 - L_4\omega_4^2\cos\theta_4$$
     $$R_y = -L_2\alpha_2\cos\theta_2 + L_2\omega_2^2\sin\theta_2 + L_3\omega_3^2\sin\theta_3 - L_4\omega_4^2\sin\theta_4$$
     $$\alpha_3 = \frac{R_x\cos\theta_4 + R_y\sin\theta_4}{L_3 \sin(\theta_4 - \theta_3)}, \qquad \alpha_4 = \frac{R_x\cos\theta_3 + R_y\sin\theta_3}{L_4 \sin(\theta_4 - \theta_3)}$$
   - **Exact Worked Example (`L1 = 100`, `L2 = 40`, `L3 = 90`, `L4 = 70 mm`, `open`, $\theta_2 = 60^\circ$, $\omega_2 = 10\text{ rad/s}$, $\alpha_2 = 0$):**
     - Grashof: $S + L = 140 < P + Q = 160 \implies \Delta_G = +20\text{ mm}$ (**`'crank-rocker'`**), analytic $\mu(0) = \mathbf{41.752205202^\circ}$, $\mu(\pi) = \mathbf{58.411864495^\circ}$, $\mu_{\min} = \mathbf{41.752205202^\circ}$ (`>= 40°` PASS!).
     - At $\theta_2 = 60^\circ$: $s = \mathbf{87.177978871\text{ mm}}$, $\theta_3 = \mathbf{23.095256209^\circ}$, $\theta_4 = \mathbf{87.718322683^\circ}$, $B = (\mathbf{102.786857987}, \mathbf{69.944502447})\text{ mm}$ (`closureResidual = 0.000e+0 mm`), $\mu = \mathbf{64.623066475^\circ}$, $\omega_3 = \mathbf{-2.287996530\text{ rad/s}}$, $\omega_4 = \mathbf{3.797809665\text{ rad/s}}$, $\alpha_3 = \mathbf{33.612978953\text{ rad/s}^2}$, $\alpha_4 = \mathbf{51.181188176\text{ rad/s}^2}$, $MA = \omega_2/\omega_4 = \mathbf{2.633096675}$.
     - **`Trap M4` Negative Control (`L1 = 100`, `L2 = 45`, `L3 = 80`, `L4 = 70 mm`):** Grashof ($145 < 150\text{ mm}$), YET $\mu(\pi) = \mathbf{29.737902^\circ < 40^\circ}$ (warning; raw $150.262098^\circ$) — Grashof satisfaction alone does NOT prevent linkage jamming!

2. **Offset Crank-Slider Kinematics (`Trap M5`):**
   - Full-rotation feasibility: strictly $|e| + r < l$; rod-length ratio $\lambda = r / l$; $\sin\beta = (r\sin\theta_2 - e)/l$, $\cos\beta = \sqrt{1 - \sin^2\beta} > 0$:
     $$x(\theta_2) = r\cos\theta_2 + l\cos\beta, \qquad S = \sqrt{(l+r)^2 - e^2} - \sqrt{(l-r)^2 - e^2} > 2r \;\;(e \ne 0)$$
     $$\theta_{\text{ext}} = \arcsin\!\left(\frac{e}{l+r}\right), \qquad \theta_{\text{ret}} = \pi + \arcsin\!\left(\frac{e}{l-r}\right), \qquad Q_R = \frac{\max(\Delta\theta_1, \Delta\theta_2)}{\min(\Delta\theta_1, \Delta\theta_2)}$$
     $$\dot{\beta} = \frac{r\omega_2\cos\theta_2}{l\cos\beta}, \qquad v_x = -r\omega_2\sin\theta_2 - l\dot{\beta}\sin\beta, \qquad a_x = -r\alpha_2\sin\theta_2 - r\omega_2^2\cos\theta_2 - l\ddot{\beta}\sin\beta - l\dot{\beta}^2\cos\beta$$
   - **Exact Worked Example (`r = 30`, `l = 100`, `e = 20 mm`, $\omega_2 = 20\text{ rad/s}$, $\alpha_2 = 0$):**
     - $x_{\max} = \mathbf{128.452325787\text{ mm}}$ at $\theta_{\text{ext}} = \mathbf{8.849883^\circ}$, $x_{\min} = \mathbf{67.082039325\text{ mm}}$ at $\theta_{\text{ret}} = \mathbf{196.601550^\circ}$, exact stroke $S = \mathbf{61.370286462\text{ mm}}$ (`+1.370286 mm` LONGER than naive $2r = 60\text{ mm}$!), quick-return ratio $Q_R = \mathbf{1.090005707}$.
     - At $\theta_2 = 45^\circ$: $x = \mathbf{121.205843852\text{ mm}}$, $\beta = \mathbf{0.695131419^\circ}$, $v_x = \mathbf{-429.411633809\text{ mm/s}}$, $a_x = \mathbf{-10{,}182.727548322\text{ mm/s}^2}$.
     - **`Trap M5` Lockup Negative Control:** `r = 30, l = 100, e = 70 mm` ($|e| + r = 100 \ge l$) -> throws `MechanismError('CRANK_SLIDER_LOCKUP')`!

3. **Radial Disc Cam-Follower Synthesis (`Trap M6`):**
   - Prime circle $R_p = R_b + r_f$, $s_0 = \sqrt{R_p^2 - e^2}$, $R(\theta) = s_0 + s(\theta)$, CCW cam with $+e$ offset reducing rise pressure angle:
     $$\alpha(\theta) = \arctan\!\left(\frac{s'(\theta) - e}{R(\theta)}\right), \qquad \rho_{\text{pitch}}(\theta) = \frac{\big(R^2 + (s' - e)^2\big)^{3/2}}{R^2 + (s' - e)(2s' - e) - R\,s''}, \qquad \rho_{\text{cam}}(\theta) = \rho_{\text{pitch}}(\theta) - r_f$$
   - Pitch curve & inward-offset cam profile coordinates in cam-fixed frame:
     $$(x_p, y_p) = \big(e\cos\theta + R\sin\theta,\; -e\sin\theta + R\cos\theta\big), \qquad (x_c, y_c) = (x_p, y_p) + r_f \frac{(y_p', -x_p')}{\sqrt{x_p'^2 + y_p'^2}}$$
   - **Exact Worked Example (`Rb = 40`, `rf = 10` $\implies$ `Rp = 50 mm`, `e = 0`, rise `h = 20 mm` over $\beta = 120^\circ$, $\omega = 10\text{ rad/s}$):**
     - `cycloidal`: $|\alpha_{\max}| = \mathbf{17.846592^\circ}$, $\rho_{\text{pitch,min}} = \mathbf{47.774146\text{ mm}}$, $\rho_{\text{cam,min}} = \mathbf{37.774146\text{ mm}}$ (`u = 0.5`: $s = 10.0$, $s' = 19.098593\text{ mm/rad}$, $\alpha = 17.656787^\circ$, $\rho_p = 57.661474\text{ mm}$).
     - `harmonic`: $|\alpha_{\max}| = \mathbf{14.227312^\circ}$, $\rho_{\text{pitch,min}} = \mathbf{52.972973\text{ mm}}$, $\rho_{\text{cam,min}} = \mathbf{42.972973\text{ mm}}$.
     - `poly345`: $|\alpha_{\max}| = \mathbf{16.811144^\circ}$, $\rho_{\text{pitch,min}} = \mathbf{49.368971\text{ mm}}$, $\rho_{\text{cam,min}} = \mathbf{39.368971\text{ mm}}$.
     - Offset verification (`e = +8 mm`, `cycloidal`, `u = 0.35`): $\alpha = \mathbf{7.585721^\circ}$, $\rho_{\text{pitch}} = \mathbf{88.442635\text{ mm}}$; dwell check $|p_{\text{pitch}}| = \mathbf{50.000000\text{ mm}}$, $|p_{\text{cam}}| = \mathbf{40.000000\text{ mm}}$.
     - **`Trap M6` True Undercut / Cusp Negative Control (`Rb = 18`, `rf = 14` $\implies$ `Rp = 32 mm`, `e = 0`, `h = 20 mm`, $\beta = 45^\circ$, `cycloidal`):** $|\alpha_{\max}| = \mathbf{51.151272^\circ > 30^\circ}$ AND convex nose $\rho_{\text{pitch,min}} = \mathbf{11.995401\text{ mm} < r_f = 14\text{ mm}} \implies \rho_{\text{cam,min}} = \mathbf{-2.004599\text{ mm} < 0}$ (**`hasUndercutOrCusp = true`, `exceedsPressureAngleLimit = true`, `passed = false`**)!

#### `EQ-ASSY-007` — Bolted Joint Preload/Stiffness/Separation/Fatigue/Stripping & Shaft-Keyway Torque/Deflection/Crushing Mechanics
1. **Bolted Joint Mechanics (`Trap M7`, `Trap M8`):**
   $$A_t = \frac{\pi}{4}(d - 0.938194\,p)^2, \quad k_b = \frac{A_d A_t E_b}{A_d l_t + A_t l_d}, \quad k_{\text{frustum}}(E, d, D, t) = \frac{\pi E d \tan 30^\circ}{\ln\!\left(\frac{(2 t\tan 30^\circ + D - d)(D + d)}{(2 t\tan 30^\circ + D + d)(D - d)}\right)}$$
   $$C = \frac{k_b}{k_b + k_m}, \quad T_{\text{N}\cdot\text{m}} = \frac{K F_i d}{1000}, \quad F_b = F_i + C P, \quad F_m = F_i - (1-C)P, \quad n_0 = \frac{F_i}{(1-C)P}, \quad n_p = \frac{S_p A_t}{F_b}$$
   $$n_f^{\text{Goodman}} = \frac{S_e (S_{ut} - \sigma_i)}{\sigma_a (S_{ut} + S_e)}, \qquad n_f^{\text{Soderberg}} = \frac{S_e (S_y - \sigma_i)}{\sigma_a (S_y + S_e)}, \qquad L_{e,\min} = \frac{\sqrt{3}\,S_{ut,\text{bolt}} A_t}{0.75\,\pi\,d\,S_{ut,\text{host}}}$$
   - **Exact Worked Example (`M10×1.5` Class `10.9` [$S_p=830, S_y=940, S_{ut}=1040, S_e=162\text{ MPa}$], $L_{\text{grip}} = 30\text{ mm}$, $l_d = l_t = 15\text{ mm}$, $E_b = E_m = 207{,}000\text{ MPa}$, $D_w = 15\text{ mm}$, $F_i = 0.75\,F_p$, $P = 20{,}000\text{ N}$):**
     - $A_t = \mathbf{57.989597\text{ mm}^2}$, $A_d = \mathbf{78.539816\text{ mm}^2}$, $k_b = \mathbf{460{,}354.968\text{ N/mm}}$, $k_m = \mathbf{1{,}935{,}997.227\text{ N/mm}}$, $C = \mathbf{0.192106556}$.
     - $F_p = \mathbf{48{,}131.365\text{ N}}$, $F_i = \mathbf{36{,}098.524\text{ N}}$, $T_{\text{dry}}(K=0.20) = \mathbf{72.197048\text{ N}\cdot\text{m}}$, $T_{\text{moly}}(K=0.12) = \mathbf{43.318229\text{ N}\cdot\text{m}}$.
     - **`Trap M7` Negative Control (dry torque `72.197048 N·m` applied to moly-lubed bolt `K = 0.12`):** $F_{i,\text{actual}} = \mathbf{60{,}164.207\text{ N}} = \mathbf{125.0000\%\,F_p}$ -> `preloadStatus = 'over-yield-trap'`, `passed = false`!
     - Under $P = 20\text{ kN}$ (properly tightened to $75\%\,F_p$): $F_b = \mathbf{39{,}940.655\text{ N}}$, $F_m = \mathbf{19{,}940.655\text{ N}}$, $n_0 = \mathbf{2.234114}$, $n_p = \mathbf{1.205072}$, $n_L = \mathbf{3.131814}$, $\sigma_i = \mathbf{622.5000\text{ MPa}}$, $\sigma_a = \mathbf{33.1278\text{ MPa}}$, $n_f^{\text{Goodman}} = \mathbf{1.698537}$, $n_f^{\text{Soderberg}} = \mathbf{1.408916}$.
     - **`Trap M8` Thread-Stripping Control:** $L_{e,\min} = \mathbf{14.301159\text{ mm}}$ (`1.4301D`) in 6061-T6 Al (`310 MPa`), `10.075816 mm` in 1018 Steel (`440 MPa`), `5.215717 mm` in 4140 Steel (`850 MPa`). Tapping only `1D = 10 mm` in 6061-T6 yields `threadStrippingSafetyFactor = 0.699244 < 1.0` -> `threadStripStatus = 'stripping-risk'`!

2. **Shaft-Keyway Torque, Combined Bending-Torsion, Wind-Up & Crushing Mechanics (`Trap M9`):**
   $$J = \frac{\pi}{32}(d_o^4 - d_i^4), \quad \tau_{\text{nom}} = \frac{16\,T_{\text{Nmm}}\,d_o}{\pi(d_o^4 - d_i^4)}, \quad \sigma_b = \frac{32\,M_{\text{Nmm}}\,d_o}{\pi(d_o^4 - d_i^4)}, \quad \theta_{\text{rad}} = \frac{T_{\text{Nmm}} L}{G J}, \quad \theta_{\text{deg/m}} = \theta_{\text{rad}}\frac{180}{\pi}\frac{1000}{L}$$
   $$\sigma'_{\text{conc}} = \sqrt{(K_f \sigma_b)^2 + 3(K_{fs}\tau_{\text{nom}})^2}, \quad k_w = 1 - 0.2\frac{b}{d_o} - 1.1\frac{t_1}{d_o}, \quad \tau_{\text{key}} = \frac{2\,T_{\text{Nmm}}}{d_o b L_{\text{eff}}}, \quad \sigma_{\text{crush}} = \frac{2\,T_{\text{Nmm}}}{d_o h_{\text{eff}} L_{\text{eff}}}$$
   - **Exact Worked Example (Solid `1045 CD` shaft $d_o = 25\text{ mm}$, $d_i = 0$, $L = 500\text{ mm}$, $T = 120\text{ N}\cdot\text{m}$, $M = 60\text{ N}\cdot\text{m}$, $G = 79{,}300\text{ MPa}$, $S_{y,\text{shaft}} = 530\text{ MPa}$, DIN-class `8×7` key [$b=8, h=7, t_1=4.0, h_{\text{eff}} = \min(4.0, 3.0) = 3.0\text{ mm}$], $L_{\text{eff}} = 32\text{ mm}$, $S_{y,\text{key}} = 370\text{ MPa}$, `6061-T6` hub $S_{y,\text{hub}} = 240\text{ MPa}$):**
     - $J = \mathbf{38{,}349.519697\text{ mm}^4}$, $I = \mathbf{19{,}174.759849\text{ mm}^4}$, $\tau_{\text{nom}} = \mathbf{39.113919\text{ MPa}}$, $\sigma_b = \mathbf{39.113919\text{ MPa}}$.
     - $\sigma'_{\text{nom}} = \mathbf{78.227838\text{ MPa}}$ ($n_y = \mathbf{6.775082}$), $\sigma'_{\text{conc}} = \mathbf{219.803520\text{ MPa}}$ ($n_{y,\text{keyseat}} = \mathbf{2.411244}$), $k_w = \mathbf{0.760000}$ (`-24.0%` torsional shaft weakening!).
     - **`Trap M9` Part A (Stiffness Governance):** $\theta = \mathbf{0.019729593\text{ rad}} = \mathbf{1.130422^\circ} \implies \theta_{\text{deg/m}} = \mathbf{2.260845^\circ/\text{m}}$ — **EXCEEDS BOTH `1.00°/m` general (`2.26×`) AND `0.25°/m` precision (`9.04×`) caps despite huge `6.78` static yield factor!**
     - **`Trap M9` Part B (Hub Keyway Crushing Governance):** $F_t = \mathbf{9{,}600.000\text{ N}}$, $\tau_{\text{key}} = \mathbf{37.500000\text{ MPa}}$ ($n_{\text{shear}} = \mathbf{5.696523}$), $\sigma_{\text{crush}} = \mathbf{100.000000\text{ MPa}}$ ($n_{\text{crush,steel}} = \mathbf{3.700000}$, **`n_crush_AlHub = 2.400000`** -> **hub crushing governs over key shear by `2.3736×`**!).

### 4.2 Exact Physical Metrology & Shop Conversion Traps (`Trap M4`–`Trap M9`, Continuing `Trap M1`–`M3`)

| Trap ID | Physical / Unit Failure Mode | Exact Failure Magnitude if Violated | Programmatic Guardrail & Negative Control |
| :--- | :--- | :--- | :--- |
| **`Trap M4`** | **Grashof Linkage Transmission-Angle Jamming & Change-Point Folding Trap:** Assuming any Grashof 4-bar ($S + L \le P + Q$) drives smoothly across $360^\circ$, ignoring low $\mu_{\min}$ or $S+L = P+Q$ collinear branch-flip singularities. | Linkage binds under pin friction (`100/45/80/70` Grashof linkage hits $\mu_{\min} = 29.74^\circ < 40^\circ$!) or snaps onto opposite branch at change-point toggle ($\sin\mu = 0$). | Compute exact analytic $\mu_{\min}$ at $\theta_2 = 0, \pi$; warn `< 40°`, fail `< 25°` or `isChangePoint`; flag `singular: true` when $|\sin(\theta_4 - \theta_3)| < 10^{-6}$ (never emit `NaN`/`Infinity`). |
| **`Trap M5`** | **Offset Crank-Slider Stroke Understatement & Lockup Trap:** Assuming stroke $S = 2r$ on an offset slider ($e \ne 0$) or allowing $|e| + r \ge l$. | Understates stroke by `1.370 mm` (`60` vs `61.370 mm`) and misses `Q_R = 1.090` quick-return asymmetry on `r=30, l=100, e=20`; mechanical lockup / bent rod when $|e| + r \ge l$. | Enforce strict $|e| + r < l$ (`MechanismError('CRANK_SLIDER_LOCKUP')`), compute exact $S = \sqrt{(l+r)^2 - e^2} - \sqrt{(l-r)^2 - e^2}$ & $Q_R$, and expose `strokeDeltaOverInlineMm`. |
| **`Trap M6`** | **Radial Disc Cam Prime-Circle Pressure Angle & Convex-Nose Undercutting/Cusp Trap:** Using $R_b$ instead of prime circle $R_p = R_b + r_f$, ignoring $|\alpha_{\max}| > 30^\circ$, or milling a roller cam where convex pitch radius $\rho_{\text{pitch}} \le r_f$. | Self-intersecting cam cusp / undercut destroying follower lift law (`Rb=18, rf=14, h=20, beta=45°` hits $\rho_{\text{cam}} = -2.005\text{ mm} < 0$ & $|\alpha_{\max}| = 51.15^\circ$!) or follower stem binding. | Use exact prime circle $R_p = R_b + r_f$, exact offset $\alpha(\theta)$ & $\rho_{\text{pitch}}(\theta)$, verify dwell $|p_{\text{cam}}| = R_b$ to `<= 1e-9 mm`, flag `hasUndercutOrCusp` whenever $\rho_{\text{pitch}} > 0 \land \rho_{\text{pitch}} \le r_f$ and `exceedsPressureAngleLimit` when $|\alpha_{\max}| > 30^\circ$. |
| **`Trap M7`** | **Dry vs Lubricated Nut-Factor ($K$) Torque-Preload Over-Yield Trap:** Applying dry-spec wrench torque ($K = 0.20$) to a bolt coated with anti-seize / moly / oil ($K = 0.12$). | Multiplies actual preload by `1.667×` (`+66.7%`!), driving a `75% F_p` M10 Class 10.9 bolt (`72.20 N·m`) to **`125.00%` of proof load** — immediate plastic yielding or snap-off! | Track `recommendedTorqueNm`, `drySpecTorqueNm`, and `appliedTorqueNm` explicitly; flag `preloadStatus = 'over-yield-trap'` (`passed = false`) whenever `proofUtilizationPct > 100%` and emit galling warning for dry stainless (`K = 0.30`). |
| **`Trap M8`** | **Tapped-Hole Thread-Stripping Trap (Aluminum / Cast Iron vs Steel Host):** Applying the shop `"1×D engagement"` rule to high-strength steel bolts (`10.9`/`12.9`) threaded into 6061-T6 aluminum fixture plates (`MG-3`) or cast-iron housings (`MG-2`). | Strips aluminum internal threads at **`SF = 0.699 < 1.0`** (`10 mm` engaged vs `14.301 mm` minimum required for M10 Class 10.9 in 6061-T6!) before reaching bolt tensile capacity. | Compute exact $L_{e,\min} = \frac{\sqrt{3} S_{ut,\text{bolt}} A_t}{0.75\pi d S_{ut,\text{host}}}$; emit `threadStripStatus = 'stripping-risk'` (`passed = false`) when $L_e < L_{e,\min}$ (`SF < 1.0`). |
| **`Trap M9`** | **Shaft Stiffness-Governed Wind-Up (`deg/m`) & Hub Keyway Crushing Governance Trap:** Sizing drive shafts (`MG-2`) on static von Mises yield alone, or sizing parallel keys on shear stress alone. | `25 mm` steel shaft @ `120 N·m` has `n_y = 6.78` YET twists **`2.261°/m`** (`9.04×` over `0.25°/m` precision / `2.26×` over `1.00°/m` general!); `8×7` key in 6061-T6 hub fails by **hub keyway crushing `2.374×` sooner than key shear** (`n_crush = 2.40` vs `n_shear = 5.70`)! | Compute BOTH `twistDegPerMeter` vs tier cap AND BOTH `keyShearSafetyFactor` & `keyCrushingSafetyFactor` against $\min(S_{y,\text{key}}, S_{y,\text{shaft}}, S_{y,\text{hub}})$, report `governingKeyMode`, and compute ASME keyway shaft weakening $k_w$. |

### 4.3 `Q-01` Pure-TS Fleet Expansion (`107 -> 109` or `110` Shards) & Line-Anchored Sync Map

Add exactly **`2`** fast pure-TS `@sjcad/assembly` shards in Phase 27B Track C:
1. **`assembly-mechanisms-kinematics`** (`pkg: assembly`, `workspace: '@sjcad/assembly'`, `mutate: 'src/mechanisms/planar-kinematics.ts'`)
2. **`assembly-mechanisms-joints`** (`pkg: assembly`, `workspace: '@sjcad/assembly'`, `mutate: 'src/mechanisms/bolted-joint-and-shaft-keyway.ts'`)

| File | Exact Verified Lines (`/tmp/sjcad-w27-plan`) | Wave 27 Sync Edit | Phase |
| :--- | :--- | :--- | :--- |
| `packages/leather/stryker.config.json` | `L55` (`"break": 42`) | Ratchet `"break": 42 -> <A23 binding floor, candidate 44>` | Ph. 27A Track A |
| `scripts/run-mutation-summary.mjs`, `.github/workflows/mutation.yml` | `run-mutation-summary.mjs:168`, `mutation.yml:1,12,571,684` | **Conditional ONLY IF `@hamilton` `A23` approves `cam-probing-pickup` proactive `@anchor` split:** split into `cam-probing-pickup-a` + `cam-probing-pickup-b` (`107 -> 108` shards, `18 -> 19` split files) | Ph. 27A Track A |
| `packages/kernel/tests/w11-group-q-tools.test.ts` | `L525, L1533` (+ `L519-520,731-751,931,943,967,1539,1602` if split) | Sync `leather` floor (`42 -> <A23>`), CLI negative fail control (`L1533`), & conditional `107 -> 108` / `18 -> 19` split assertions | Ph. 27A Track A |
| `packages/assembly/vitest.stryker.config.ts` | `L11-18` (explicit `6`-file array) | Append `'tests/mechanisms/planar-kinematics.test.ts'` & `'tests/mechanisms/bolted-joint-and-shaft-keyway.test.ts'` (`0` conflict with Track A!) | Ph. 27A Track B |
| `packages/assembly/stryker.config.json` | `L23` (after `"src/mate-solver.ts"`; hold `L28` `"break": 61`) | Append `"src/mechanisms/planar-kinematics.ts"` & `"src/mechanisms/bolted-joint-and-shaft-keyway.ts"` | Ph. 27B Track C |
| `scripts/run-mutation-summary.mjs` | `L138-139` (right after `'assembly-mate-solver-b'`) | Append `'assembly-mechanisms-kinematics'`, `'assembly-mechanisms-joints'` | Ph. 27B Track C |
| `.github/workflows/mutation.yml` | `L1, L12, L461-465, L684` | Append both assembly shards & update total (`107 -> 109` if `cam-probing-pickup` held, OR `108 -> 110` if Track A split it!) | Ph. 27B Track C |
| `packages/kernel/tests/w11-group-q-tools.test.ts` | `L519-520, 616, 733, 744, 751, 930, 1539, 1542, 1602` | Add both assembly shard IDs; update `104 -> 106` Ph. 2A modules, `121 -> 123` mutated files, and `109` (or `110`) total shards (preserve `10` `LINT_GROUPS` at `L337`!) | Ph. 27B Track C |

### 4.4 `OR-14` Hover-Help (`732 -> 740` / `33`) & `shop-catalogs-v1.json` Sync

- **8 New Lexicographic Static `OR-14` Entries** (all `category: "Machinery & Sheet Metal"`, `0` collisions verified, `33` prefixes unchanged, `0` `M*` jargon):
  1. `mach-mech-bolt-class` — ISO Metric Bolt Property Class (`4.6`, `8.8`, `10.9`, `12.9`, `A2-70`, `A4-80`)
  2. `mach-mech-bolt-load-n` — External Bolted-Joint Tensile Load (`N`)
  3. `mach-mech-bolt-lube` — Bolt Thread Lubrication / Nut Factor $K$ (Dry vs Oiled vs Moly Anti-Seize vs Stainless)
  4. `mach-mech-cam-law` — Radial Disc Cam Motion Law (`Cycloidal`, `Harmonic / SHM`, `3-4-5 Polynomial`)
  5. `mach-mech-crank-rpm` — Input Crank / Cam Rotational Speed (`RPM`)
  6. `mach-mech-mode` — Mechanisms & Machine Elements Analysis Mode (`Grashof 4-Bar`, `Offset Crank-Slider`, `Radial Disc Cam`, `Bolted Joint & Shaft-Keyway`)
  7. `mach-mech-shaft-dia-mm` — Shaft Outer Diameter (`mm` / `µm` / `in`)
  8. `mach-mech-shaft-torque-nm` — Transmitted Shaft Torque (`N·m`)
- **`shop-catalogs-v1.json` (`+0 B` prod JS):** Append `{ value: 'mechanisms-bench', label: 'Mechanisms, Cam & Bolted-Joint / Shaft-Keyway Bench' }` to `uiSelectOptions['mach-hlr-source']`, add `uiSelectOptions['mach-mech-mode']`, `['mach-mech-cam-law']`, `['mach-mech-bolt-class']`, `['mach-mech-bolt-lube']`, and run mandatory two-pass `SJCAD_DISABLE_CHUNK_BLOCKS=1` -> `collectUnifiedChunkCopyBlocks` writing strictly `chunkCopyBlocksMain` & `chunkCopyBlocksWorker` (`0` rogue keys, `0` unused, `0` OOB, `0` `_B[` in `18` `HOT_RAYCAST_METHODS`!).

### 4.5 `OR-18` Platform & Science Manual Sync (`77 -> 79` `EQ-*`, `"1.15.0" -> "1.16.0"`, `25 -> 26` Audit Tests, `+0 B` `P-18`)

- **`docs/manual/04-assemblies-machinery-and-sheet-metal.md`:** Append Section `## 7. Planar Mechanism Kinematics & Bolted-Joint / Shaft-Keyway Engineering (EQ-ASSY-006, EQ-ASSY-007, Trap M4–M9)` right after existing `## 6. Non-Destructive Parametric Assembly Exploded Views (EQ-ASSY-005)`.
- **`docs/manual/06-interchange-and-physical-manufacturing.md` & `docs/manual/README.md`:** Cross-link `EQ-ASSY-006` 1:1 radial disc cam DXF/SVG handoff and `EQ-ASSY-007` deterministic calculation sheets for `MG-2`/`MG-3`.
- **`docs/manual/formula-registry.json`:** Bump `"platformVersion": "1.15.0" -> "1.16.0"` (strictly preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`) and append **`EQ-ASSY-006`** & **`EQ-ASSY-007`** (`77 -> 79` formulas, `domain: "assembly"`, `chapter: "docs/manual/04-assemblies-machinery-and-sheet-metal.md"`).
- **`packages/app/tests/manual-science-audit.test.ts`:** Update `L365` (`'1.16.0'`) and `L368` (`79`), and add test `#26` executing `EQ-ASSY-006` & `EQ-ASSY-007` live (`Trap M4`–`M9`, `41.752205°` 4-bar $\mu_{\min}$, `61.370286 mm` offset stroke, `-2.004599 mm` cam undercut, `125.00%` dry-vs-lubed over-yield, `14.301159 mm` Al thread strip, `2.260845°/m` shaft wind-up & `2.3736×` Al hub crushing, `K-08 3×` determinism).

---

## 5. Golden Verification Strategy (Exact Tolerances)

| Verification Layer | Artifact / Test | Exact Pass Tolerance / Contract |
| :--- | :--- | :--- |
| **Pure-TS Unit (`EQ-ASSY-006`)** | `packages/assembly/tests/mechanisms/planar-kinematics.test.ts` | 4-bar `100/40/90/70` @ `60°` closure `<= 1e-12 mm`, $\theta_3 = 23.095256209^\circ$, $\theta_4 = 87.718322683^\circ$, $\omega_3 = -2.287996530$, $\omega_4 = 3.797809665$, $\alpha_3 = 33.612978953$, $\alpha_4 = 51.181188176$ (all `<= 1e-9` & FD parity `<= 1e-7`); `Trap M4` `100/45/80/70` flags $\mu_{\min} = 29.737902^\circ < 40^\circ$; offset crank-slider `30/100/20` $S = 61.370286462\text{ mm}$, $Q_R = 1.090005707$ (`<= 1e-9`) & `Trap M5` $|e|+r \ge l$ throws `CRANK_SLIDER_LOCKUP`; cam `Rb=40, rf=10, h=20, beta=120°` all `3` laws (`cycloidal`, `harmonic`, `poly345`) `<= 1e-6`, offset `e=+8` dwell $|p_{\text{cam}}| = 40.000000\text{ mm} \le 10^{-9}$, `Trap M6` `Rb=18, rf=14, h=20, beta=45°` flags `rho_cam = -2.004599 mm < 0` (`hasUndercutOrCusp: true`); `>= 92%` V8 line cov, `>= 78%` local Stryker. |
| **Pure-TS Unit (`EQ-ASSY-007`)** | `packages/assembly/tests/mechanisms/bolted-joint-and-shaft-keyway.test.ts` | M10×1.5 Class 10.9 $A_t = 57.989597\text{ mm}^2$, $k_b = 460{,}354.968$, $k_m = 1{,}935{,}997.227$, $C = 0.192106556$, $n_0 = 2.234114$, $n_p = 1.205072$, $n_f^{\text{Goodman}} = 1.698537$, $n_f^{\text{Soderberg}} = 1.408916$ (`<= 1e-6`); `Trap M7` dry torque on moly bolt `proofUtilizationPct = 125.0000%` (`over-yield-trap`); `Trap M8` 6061-T6 $L_{e,\min} = 14.301159\text{ mm}$ & `1D` `SF = 0.699244` (`stripping-risk`); `Trap M9` `25 mm` shaft @ `120 N·m` $\theta_{\text{deg/m}} = 2.260845^\circ/\text{m}$ (`exceeds-stiffness-limit`), $k_w = 0.760000$, `8×7` key in 6061-T6 hub $n_{\text{shear}} = 5.696523$ vs $n_{\text{crush}} = 2.400000$ (`governingKeyMode = 'crushing'`, `2.3736×`); `K-08 3×` byte-identical LF-only Markdown/JSON; `>= 92%` V8 line cov, `>= 78%` local Stryker. |
| **App / Worker / Protocol Unit** | `packages/app/tests/w27-machinery-mechanisms-bench.test.ts` | `WorkerRequest` strictly `52 -> 52`; Single-Side Worker Guard (`0` runtime `@sjcad/assembly` imports in `machinery-panel.ts` & `main.ts`); `0` production edits in `main.ts`/`cad-client.ts`/`viewport/**`; `OR-14` exact `740` entries / `33` prefixes (lexicographic, `0` `M*` jargon); `0.000 µm` `mm`/`µm`/`in` round-trip on `mach-mech-shaft-dia-mm`; full Worker round-trip across all `4` modes + DXF/SVG/Markdown export (`K-08 3×`, `P-13 = 0`); relax `w26-leather-production-studio.test.ts:154` (`>= 732`). |
| **Manual Audit (`OR-18`)** | `npm run manual:audit && npm run manual:build` | **`26 / 26`** PASS, `79` `EQ-*`, `"1.16.0"`, strictly preserving `"adr": "docs/decisions/024-platform-science-manual-and-calculation-audit.md"`, zero-CDN deterministic `dist/manual.html`. |
| **Playwright E2E (`57 -> 58`)** | `packages/app/e2e/w27-machinery-mechanisms-bench.spec.ts` + `hover-help.spec.ts` | Opens MachineryPanel -> Tab 3 (`mach-tab-hlr`) -> selects `mach-hlr-source = 'mechanisms-bench'` -> verifies `mach-mechanisms-controls` visible -> runs `four-bar`, `crank-slider`, `radial-cam` (cycloidal + DXF/SVG export), and `bolted-joint-shaft` (moly lubrication & aluminum hub crushing + `mm`/`µm`/`in` toggle + Markdown calc sheet export) -> resets `mach-hlr-source` to `'active-document'` verifying `mach-mechanisms-controls` hidden; `hover-help.spec.ts:185-187` visits `'mechanisms-bench'` (`740/33`, `0` console errors). |
| **Layer 2 Hands-On (`127 -> 131`)** | `packages/app/handson/scripts/30-w27-machinery-mechanisms-bench.handson.ts` (`4` steps `30-01`..`30-04`) | `30-01`: Open MachineryPanel -> `mach-tab-hlr` -> select `'mechanisms-bench'` -> generate `Grashof 4-Bar Linkage` showing SVG coupler locus & `41.75°` $\mu_{\min}$; `30-02`: Switch to `Radial Disc Cam (Cycloidal)` showing cam pitch + profile SVG schematic & undercut-free pass; `30-03`: Switch to `Bolted Joint & Shaft-Keyway Bench` showing M10 Class 10.9 separation/stripping + `25 mm` shaft wind-up/crushing calculation readout; `30-04`: Reset `mach-hlr-source` to `'active-document'` verifying `mach-mechanisms-controls` hidden. **`4/4 PROVED_FAIL`, `0` hooks, `29/29` historical golden dirs `01`–`29` untouched (`0.0000%` drift)!** |

---

## 6. Risks, Honest Unknowns, License Hygiene & Proposed `ADR 039` Outline

### 6.1 Risks, Honest Unknowns (`Unverified — needs spike`) & License/IP Hygiene

| ID | Risk / Unknown | Status & Mitigation |
| :--- | :--- | :--- |
| **R-01 (`P-18` Headroom & `P-01` Boot Time)** | `v1.15.0` App JS is **`490,237 B`** (`+237 B` above `490,000 B` soft target) and `P-01` is `421–474 ms` (`W26-R4` `.o` `+768 KB`). Wave 27 Option B projects `~+3.4–5.4 KB` gross Br11 JS. | **`Unverified — needs spike`** (owned by `@hamilton` `A23`). Mitigated by: (a) offloading all `4` new `<select>` lists + `'mechanisms-bench'` option to `shop-catalogs-v1.json` (`+0 B` prod JS), (b) reusing existing `MachineryPanel` SVG/DXF/SVG/Package pipeline (`0` edits to `main.ts`/`cad-client.ts`/`viewport/**`), and (c) executing sequential **Mandatory Stage 0A** (`LEATHER_FASTENER_CATALOG` + `HIDE_CUT_REGION_CATALOG` externalization + `W26-R4` `.o` deduplication restoring `P-18 <= 482–484 KB` & `P-01 <= 380 ms`) while strictly preserving `e8c435e` `18` `HOT_RAYCAST_METHODS` / `P-11 <= 0.90 ms`, `PROP_ACCESS_MIN_LEN = 5`, `e953436` two-pass keys, & `W25-R4`/`W26-R4` AST soundness! |
| **R-02 (`Q-01` `cam-probing-pickup` CI Wall Time)** | `cam-probing-pickup` trended `23.60 -> 30.20 -> 32.52 min` on live 2-vCPU CI (just `29 s` under `33.0 min` watch vs `38.0 min` cap). | Adjudicated by `@hamilton` `A23` (proactive contiguous blank-line `@anchor` split in Track A -> `107 -> 108` shards -> Track C `110` shards, OR hold -> Track C `109` shards); Wave 27's `2` new pure-TS `@sjcad/assembly` shards (`<= 580` / `<= 520` LOC) project fast `~6–12 min` CI runtime (`Unverified — needs spike` in Track B local Stryker). |
| **R-03 (`packages/assembly/vitest.stryker.config.ts` Explicit List)** | Unlike `@sjcad/leather` (`tests/**/*.test.ts`), `@sjcad/assembly` lists `6` explicit test files in `vitest.stryker.config.ts:11-18`. | Explicitly caught in startup audit: Track B appends both new `tests/mechanisms/*.test.ts` paths to `packages/assembly/vitest.stryker.config.ts:18` (zero overlap with Track A!). |
| **R-04 (Unmeasured Shop Fastener Friction & Material Lots)** | Actual nut factor $K$ varies `±25%` with surface finish/lubrication, and exact local bar-stock yield/hub grades remain shop-lot-specific. | All reference catalogs carry `sourceTag: 'reference-default'` + explicit `Trap M7`/`M8`/`M9` warnings; callers can pass exact measured $K$, $S_y$, $E$, and $L_e$ overrides without code edits. |
| **R-05 (License & IP Hygiene)** | Zero licensed ISO 898-1 / VDI 2230 / DIN 6885 / NIHS proprietary tables, zero `GPLv3` specimens, zero third-party copyrighted CAD/code committed. | **100% Clean** — textbook classical analytical kinematics & mechanics + public nominal reference defaults (`MIT`/`Apache-2.0` clean). |

### 6.2 Proposed `ADR 039` Outline (For `@adams`)

1. **Decision 1 (`Stage 0A` & `NO STAGE 0B`):** Lock `@hamilton` `A23` **Mandatory Sequential Stage 0A `P-18` Reclamation & `P-01` `.o` Deduplication** (`<= 482–484 KB` Target / `<= 484,500 B` Hard Cap, restoring `P-01 <= 380 ms`, externalizing `LEATHER_FASTENER_CATALOG` + `HIDE_CUT_REGION_CATALOG` [`72 -> 74+` tables], preserving `e8c435e` `18` `HOT_RAYCAST_METHODS` / `P-11 <= 0.90 ms`, `e953436` two-pass keys, and `W25-R4`/`W26-R4` AST soundness), **`NO STAGE 0B REQUIRED` (`+0 B` frozen `occt-wasm@5.18.6-sjcad.3`)**, and binding `P-18` Hard Cap Ladder.
2. **Decision 2 (Phase 27A Track A — `Q-01` `@sjcad/leather` Ratchet & Conditional `cam-probing-pickup` Split):** Lock `A23` binding upward `@sjcad/leather` `Q-01` floor (`42% -> 44%` [or binding `A23` floor]) + CLI negative control, conditional proactive `cam-probing-pickup` blank-line `@anchor` split per `A23`, `Q-04` `10`-group hold (`0` `run-lint.mjs` edits), zero-regression cached corpora, and `+0 B` `P-18`.
3. **Decision 3 (Phase 27A Track B — Headless Option B, `Writable(Track A) ∩ Writable(Track B) = ∅`):** Ship `packages/assembly/src/mechanisms/{planar-kinematics.ts, bolted-joint-and-shaft-keyway.ts, index.ts}` + `packages/assembly/tests/mechanisms/{planar-kinematics,bolted-joint-and-shaft-keyway}.test.ts` + `packages/assembly/vitest.stryker.config.ts:18` test append (`EQ-ASSY-006`, `EQ-ASSY-007`, `Trap M4`–`M9`, `0` edits to `packages/assembly/src/index.ts` -> **`+0 B` App JS**, `>= 92%` V8 lines, `>= 78%` local Stryker).
4. **Decision 4 (Phase 27B Track C — Sole Integrator w/ `27B-a`/`27B-b` 70% Valve):** Wire `packages/assembly/src/index.ts:96`, expand `Q-01` (`+2` `@sjcad/assembly` shards -> `109` or `110` total shards, `121 -> 123` pure modules), wire `52 -> 52` unchanged Worker RPCs (`GENERATE_HLR_PREVIEW` & `EXPORT_HLR_OR_SETUP_PACKAGE` via `HlrSourceKind = 'mechanisms-bench'`, `0` edits to `main.ts`/`cad-client.ts`/`viewport/**`, `0` extra WebGL draw calls), mount contextual `[hidden]` `mach-mechanisms-controls` in `MachineryPanel` Tab 3 (`0.0000%` drift on `29/29` goldens), sync `shop-catalogs-v1.json` (two-pass refresh), `OR-14` (`732 -> 740` / `33`), `OR-18` (`77 -> 79` `EQ-*`, `"1.16.0"`, `26/26` `manual:audit`), E2E (`57 -> 58`), and Layer 2 Script `30` (`127 -> 131`, `4/4 PROVED_FAIL`).
5. **Decision 5 (Stage Close & Queued Wave 28 `v1.17.0`):** Dual `@jay` + `@hamilton` Brief `H23` certification on every PR -> tag `v1.16.0`; capture `@sjcad/assembly`'s `6`-shard CI gain & evaluate next flagship vertical rotation (`Horology` or `CAM` / `Leathercraft`) for **Wave 28 (`v1.17.0`)**.
