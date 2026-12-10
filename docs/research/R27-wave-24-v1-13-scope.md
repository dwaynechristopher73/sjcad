# R27 — Wave 24 (`v1.13.0`) Research Specification: Option C — Multi-Setup Workholding (Kurt D688 Vise, Machinable Soft Jaws, Step Clamps, Modular Fixture Plates, 4-Axis Rotary Tombstone & `Op10 -> Op20` `SE(3)` Flip-Op Datum Transfer `G54..G59`) & CNC Probing / Bridgeport Series I Manual Edge-Finder Pickup Cycles (`G65 P9832..P9833` / `G38.2` + `G10 L20` / `OR-04` Zero-G-Code DRO Sheets), Unconditional `@sjcad/leather 40% -> 42%` `Q-01` Ratchet & `101 -> 103`-Shard Fleet, `Q-04` `8 -> 9` ESLint Split, and `OR-18` Manual Sync (`71 -> 73` `EQ-*`, `"1.13.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-10`
- **Target Release:** **Wave 24 (`v1.13.0`)** — branched cleanly off `origin/main` `77bb6d1` (annotated tag **`v1.12.0`**, integrated code `3c67e37`, uniform version bump `771de02`, Stage Close PR on `chore/wave-23-close`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md) *(Vertical Rank #2: Industrial Machinery; owned IN-USE Bridgeport Series I knee mill w/ 2/3-axis DRO `30 × 12 × 16 in` [`762 × 305 × 406 mm`] & incoming Haas Mini Mill `406 × 356 × 381 mm` / Tormach 1100MX `457 × 279 × 413 mm`; `OR-04`, `OR-08`, `OR-14`, `OR-15`, `OR-18`)*, [`ADR 008`](../decisions/008-manufacturing-and-cam.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` measured — `81/83` Parity + `25/25` Lead `100%`, `4` permanent non-software `DECLARED-GAP`s)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6 headless domain packages, acyclic workspace DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 018`](../decisions/018-m7-2-5axis-m7-3-posts-and-wave-8-architecture.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md) *(`OR-18`)*, and [`ADR 035`](../decisions/035-wave-23-v1-12-architecture.md) *(Wave 23 `v1.12.0` baseline)*
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 24 `P-18` headroom audit, binary Stage 0A vs No-Stage-0A verdict, binding `Q-01` floor lock, `Q-04` ESLint `8 -> 9` RSS/timing audit, and binding metrology veto brief (`docs/analysis/A20-wave-24-p18-headroom-and-v1-13-metrology.md`). At `v1.12.0` (`77bb6d1` / `771de02`), **`P-18 = 489,472 B / 500,000 B`** (`10,528 B` reserve across strictly `3` `.js` assets: `cad.worker-FKu0DlUP.js = 328,863 B`, `index-DbWckQhn.js = 137,736 B`, `occt-wasm-BEzDH1gU.js = 22,873 B` — **only `528 B` below the `490,000 B` Target**; **`4,633,543 B` WASM** `occt-wasm@5.18.6-sjcad.3` frozen `+0 B` [`166,457 B` below `4.800 MB` watch]; `dist/sw.js = 2,717 B < 5,000 B`). This specification is **100% Stage-0A-agnostic**: whether Hamilton locks **`MANDATORY STAGE 0A REQUIRED`** (strongly expected given `528 B` Target headroom, targeting `<= 482,000–484,000 B` upfront via untouched UI/worker/catalog-pack reclamation while preserving `DIALECT_DESCRIPTORS` & `ALL_ASSEMBLY_MATE_KINDS_V2` init-deref bans!) OR **`NO STAGE 0A REQUIRED`** (with standby trim valve), `Phase 24A (Track A || Track B)` -> `Phase 24B (Track C)` -> `Stage Close` executes with identical interfaces and zero cross-track overlap.
- **Immutable Locks Preserved (`100%` Untouched):** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM static Brotli `q=11`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts`, `packages/app/occt-wasm-vite-plugin.ts`, **all `26 / 26` historical Layer 2 golden directories (`01`–`26`, `0.0000%` drift!)**, **`+0 B` WASM freeze (`occt-wasm@5.18.6-sjcad.3` = `4,633,543 B`, `0` edits to `wasm/**` or `packages/kernel/src/adapter/occt-wasm-kernel.ts`)**, `P-07 <= 475.0 ms` watch / `<= 500.0 ms` hard (`457.289 ms` verified at `v1.12.0`), `P-09 >= 60 FPS`, `P-10 >= 30 FPS`, `P-13 = 0`, `P-17 = 0`, Single-Side Worker Guard (`0` main-thread runtime imports of `@sjcad/{interchange,leather,horology,assembly,cam}`), `0` edits to `packages/app/src/main.ts` or `packages/app/src/viewport/**`, `0` extra WebGL draw calls, `0` `.corpus-cache/` files tracked in Git, and `0` PR CI network calls.

---

## 1. Executive Recommendation & Empirical `v1.12.0` Ground-Truth Audit

### 1.1 Verified `v1.12.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w24-plan`)

| Dimension | Verified `v1.12.0` (`77bb6d1` / `3c67e37` / `771de02`) Ground Truth | Wave 24 Implication |
| :--- | :--- | :--- |
| **Workspace Dependency DAG (`packages/*/package.json`)** | • `@sjcad/kernel` -> `occt-wasm@5.18.6-sjcad.3`<br>• `@sjcad/interchange` -> `@sjcad/kernel`, `clipper2-ts`<br>• `@sjcad/assembly` -> `@sjcad/kernel`<br>• `@sjcad/leather` -> `@sjcad/interchange`, `@sjcad/kernel`<br>• **`@sjcad/cam` -> `@sjcad/interchange`, `@sjcad/kernel`** (`packages/cam/package.json:18-21`)<br>• `@sjcad/horology` -> `@sjcad/assembly`, `@sjcad/interchange`, `@sjcad/kernel`<br>• `@sjcad/app` -> all `6` headless packages + `three` | **100% Acyclic (`0` new deps):** Placing both new pure-TS modules inside `packages/cam/src/workholding/` (`multi-setup-workholding.ts` + `probing-and-pickup.ts`) lets them directly reuse `@sjcad/interchange`'s `BRIDGEPORT_SERIES_I_TRAVEL_MM` (`setup-sheet.ts:36`) and `findForbiddenCncCodeTokens` (`setup-sheet.ts:249`), plus `@sjcad/cam`'s existing `CamWcsOffset`, `CamWcsFrame`, `CamFixtureKeepOutBox`, `CamStockDefinition`, `CamMachineEnvelopePreset`, `CamValidationError`, and `HolderCollisionDetector` with **zero circular dependencies**, **zero symbol duplication**, and **zero edits to `packages/kernel/src/**`**! |
| **Vertical Inventory & Unwired Gap Truth (Zero Duplication Audit)** | • **Machinery / CAM (`OWNER` Rank #2 — IN-USE Bridgeport Series I DRO + Incoming Haas Mini Mill / Tormach 1100MX):** Ships 2.5D/3D/3+2/4/5-axis milling, 2-axis/Swiss turning, C/Y live-tooling mill-turn, Tri-Dexel/BVH collision, 8 post dialects, `D-02` GD&T drawings, `X-04` AP242 PMI, and 3D PMI MBD. **EMPIRICAL DISK AUDIT:** `packages/cam/src/` has **ZERO** multi-setup workholding fixture generators (only a hard-coded seeded demo box at `cad.worker.ts:6605-6609`), **ZERO** soft-jaw step/parallel Z-stackup math, **ZERO** `SE(3)` `Op10 -> Op20` flip-op datum transfer (`G54..G59`), **ZERO** Haas NGC Renishaw Inspection Plus (`G65 P9832/P9810/P9811/P9812/P9814/P9823/P9833`) or PathPilot LinuxCNC (`G38.2` + `G10 L20 P1..P6`) probe emitters/back-plotters, and **ZERO** Bridgeport Series I manual edge-finder (`0.200 in` / `Ø10.000 mm`) pickup & flip-datum DRO sheets!<br>• **Horology (`OWNER` Rank #3):** Ships ISO 53 involute + epicycloidal/ogival watch gears, ISO 286 fits, friction jewels, micro-screws, 3D escapement geometry (`escapements.ts` — `0` app refs), perpetual calendar, `HG-3` movement, and `PMI -> H-04` link. Missing: mainspring torque/power-reserve & balance-hairspring isochronism/COSC chronometry physics + escapement UI. | **Zero-Duplication Rule Enforced:** Compose `BRIDGEPORT_SERIES_I_TRAVEL_MM` & `findForbiddenCncCodeTokens` from `@sjcad/interchange` (`setup-sheet.ts:36,249`) and `CamWcsOffset`/`CamWcsFrame`/`CamFixtureKeepOutBox`/`CamMachineEnvelopePreset`/`CamValidationError` from `@sjcad/cam` (`cam-ir.ts:20-106`, `tool-library.ts:19-107`). Delivers SJ Cad's highest-impact day-1 machining shop feature serving **BOTH** the owner's IN-USE Bridgeport Series I DRO (`MG-3`) and incoming Haas Mini Mill / Tormach 1100MX (`MG-2`, `HG-1`)! |
| **Bundle & WASM (`P-18` @ `771de02`)** | App JS: **`489,472 B / 500,000 B`** (`10,528 B` reserve across strictly `3` `.js` assets: `cad.worker-FKu0DlUP.js 328,863 B`, `index-DbWckQhn.js 137,736 B`, `occt-wasm-BEzDH1gU.js 22,873 B`; **only `528 B` below `490,000 B` Target!**); WASM: **`4,633,543 B`** (`occt-wasm@5.18.6-sjcad.3`, frozen `+0 B`, `166,457 B` below `4.800 MB` watch); `dist/sw.js = 2,717 B`. | Option C projects **`~+3.2–5.0 KB` gross Br11 JS** (`cad.worker ~+2.2–3.4 KB`, `index ~+1.0–1.6 KB`, **`+0 B` in `main.ts`**, **`+0 B` on catalog selects**). Because entry sits only `528 B` below `490,000 B` Target, Hamilton `A20` is expected to lock **Mandatory Stage 0A `P-18` Reclamation** (`<= 482–484 KB` entry) while keeping **`NO STAGE 0B REQUIRED`** (`+0 B` WASM frozen!). |
| **Worker RPCs (`protocol.ts:1328-1599`)** | Strictly **`52` `WorkerRequest` variants** (locked by `w20-step-ap242-pmi.test.ts`, `w22-3d-pmi-mbd-stackup.test.ts`, `w23-leather-specialty-construction.test.ts:56`). `GENERATE_CAM_TOOLPATH` (`L1549`), `RUN_CAM_SIMULATION` (`L1554`), and `POST_PROCESS_CAM_PROGRAM` (`L1559`) are already wired end-to-end through `main.ts:2781-2830` (`onGenerateToolpath`, `onPostProcess`, `onDownloadPost`, `onClearOverlay`)! | **`52 -> 52` UNCHANGED `WorkerRequest` RPCs & `0` EDITS TO `main.ts`!** Extend `CamUiStrategyId` (`protocol.ts:1094`) with `'workholding-and-probing'`, add strictly optional `workholding?` / `workholdingMeta?` on `CamGenerateRequestParams` (`L1137`) / `CamGenerateResultPayload` (`L1162`), and strictly optional `probingTarget?` / `probingBackPlot?` on `CamPostRequestParams` (`L1212`) / `CamPostResultPayload` (`L1221`)! |
| **Mutation Testing (`Q-01`, Run `48532861364` @ `3c67e37`)** | **`101 / 101` live 2-vCPU CI PASS on attempt 1**, **max shard `28.42 min <= 38.0 min`** (`1,705 s`), `0` timeouts, `0` fallbacks, `0` `RuntimeError`s, `94,228` mutants, `115` pure modules (`98` Ph. 2A + `17` Ph. 1), `18` split files; combined **`50.66%`** (`+0.48 pp`): `kernel 60.62%` (`60%`), `interchange 51.66%` (`50%`), **`leather 43.89%`** (`+2.81 pp`!, `40%`, **`+294.22` muts = `1.1019× >= 1.00×` TO @ `42%` & `killed`-only `42.1749% > 42%`!**), `horology 42.81%` (`41%`), `assembly 62.53%` (`61%`), **`cam 43.66%`** (`42%`, `0.625×` @ `43%`). | **Dual `Q-01` Win:** (1) Track A unconditionally ratchets **`@sjcad/leather 40% -> 42%`** (`+2 pp`, `1.1019×` TO, `killed`-only `42.17% > 42%`), locking **`60 / 50 / 42 / 41 / 61 / 42`** + CLI negative control (`41/59` -> `'thresholds.break 42.00%'`). (2) Track C adds **2 high-kill pure-TS shards in `@sjcad/cam`** (`cam-workholding-setups` & `cam-probing-pickup`, **`101 -> 103` shards**, `115 -> 117` pure modules, **`98 -> 100` Ph. 2A**, **`18` split files unchanged**), lifting `@sjcad/cam` from `43.66% -> ~46.0%–46.8%` to unlock a safe `42% -> 43%` (or `44%`) ratchet in Wave 25! |
| **ESLint (`Q-04`, `scripts/run-lint.mjs:19-75`)** | **`10.63 s` warm / `10.93 s` bench `< 11.8 s`** across `8` groups (`573` files, `0` warnings). Live Stage Close timings: **`domain-horology-asm-cam = 10,653 ms`** (**#1 slowest**, `42` horology + `24` assembly + `46` cam = `112` walked / `106` linted — **AND grows `+4` CAM files in Wave 24!**), `app-src = 10,484 ms` (`53` files), `domain-interchange = 7,204 ms` (`94`), `domain-leather = 6,198 ms` (`77`). | Split **`domain-horology-asm-cam`** (`112 -> 116` walked) into **`domain-horology-asm`** (`66` walked) + **`domain-cam`** (`46 -> 50` walked), expanding `LINT_GROUPS` **`8 -> 9`** (`w11-group-q-tools.test.ts:337,343` synced) — eliminating the `#1` growing critical-path bucket while `run-lint.mjs:134`'s `availableParallelism()` cap protects 2-vCPU CI PSS (`<< 5.5 GB`)! |
| **Suites, Goldens, `OR-14` & `OR-18`** | `1,243/1,243` Vitest (`210` files); `54/54` E2E; `115/115` Layer 2 (`01`–`26`, `maxDiff = 0.1347%`); `OR-14 = 708` entries + `33` prefixes (`100%`, locked at `w23-leather-specialty-construction.test.ts:127`!); `OR-18 = 71` `EQ-*` (`"1.12.0"`, `22/22` audit, `411,684 B` zero-CDN `dist/manual.html`, **highest `EQ-CAM-*` = `EQ-CAM-011`** at `formula-registry.json:2077`!). | Contextual `[hidden]` `cam-workholding-controls` inside `CamPanel` `tpPane` (visible ONLY when `cam-strategy-select === 'workholding-and-probing'`) guarantees **`0.0000%` drift across ALL `26 / 26` historical golden dirs (`01`–`26`)**! Ships `OR-14` `708 -> 716` entries / `33` prefixes (`0` orphans, `0` `M*` jargon), `OR-18` `71 -> 73` `EQ-*` (**`EQ-CAM-012`**, **`EQ-CAM-013`**, `"1.13.0"`, `23/23` audit), E2E `54 -> 55`, and Layer 2 Script `27` (`115 -> 119`, `4/4 PROVED_FAIL`, `0` hooks). |

### 1.2 Executive Recommendation (One Clear Wave 24 Architecture)

**Decisive Primary Recommendation:** Ship **Wave 24 (`v1.13.0`)** anchored on **Option C — Multi-Setup Workholding & CNC Probing / Bridgeport Series I Manual Edge-Finder Pickup Cycles** at **`+0 B` WASM** (`occt-wasm@5.18.6-sjcad.3` frozen), **`52 -> 52` unchanged Worker RPCs**, **`0` edits to `main.ts` or `viewport/**`**, **`0` extra WebGL draw calls**, and **`0.0000%` pixel drift across all `26 / 26` historical Layer 2 golden dirs (`01`–`26`)**, paired with 3 structural quality upgrades:

1. **Pure-TS Multi-Setup Workholding & Probing/Pickup Engine (`@sjcad/cam`, `+0 B` WASM, Acyclic):**
   - **`packages/cam/src/workholding/multi-setup-workholding.ts` (`[NEW]`, `<= 620 LOC`, `EQ-CAM-012`, shard `cam-workholding-setups`, `0` OCCT imports):** Models all **5 real shop workholding fixtures** (`kurt-d688-vise`, `soft-jaws`, `step-clamps`, `modular-fixture-plate`, `rotary-tombstone-4ax`), computes exact right-handed **`SE(3)` `Op10 -> Op20` flip-op datum transfers** (`single-setup-g54`, `flip-x-180-g55`, `flip-y-180-g55`, `rotary-a90-g55-g57` with strict `det(R) === +1` and `||R^T R - I|| <= 1e-12`), computes **soft-jaw step & parallel Z-stackup** (`h_grip`, jaw-top clearance, clearance plane $Z_{\text{clear}}$), emits deterministic `CamFixtureKeepOutBox[]` volumes for collision checking against tool/shank/holder envelopes & `HolderCollisionDetector` (`C-08`), and validates full setup bounds against the owner's **3 shop machine envelopes** (`Bridgeport Series I 762×305×406 mm` via `BRIDGEPORT_SERIES_I_TRAVEL_MM`, `Haas Mini Mill 406×356×381 mm`, `Tormach 1100MX 457×279×413 mm`).
   - **`packages/cam/src/workholding/probing-and-pickup.ts` (`[NEW]`, `<= 620 LOC`, `EQ-CAM-013`, shard `cam-probing-pickup`, `0` OCCT imports):** Generates and independently verifies **3 shop datum-pickup dialects**:
     1. **Haas NGC Renishaw Inspection Plus (`haas-renishaw`, `.nc`):** Deterministic emitter for `G65 P9832` (Probe ON), `G65 P9810` (Protected Move), `G65 P9811` (Single Surface X/Y/Z), `G65 P9812` (Web/Pocket), `G65 P9814` (Bore/Boss), `G65 P9823` (3-Point Bore/Boss), and `G65 P9833` (Probe OFF) mapped to `G54..G59` (`S1..S6`), paired with a **7/7 safety back-plot verifier** enforcing `M05` spindle-off interlock (`0` `M03`/`M04` tokens!), balanced `P9832`/`P9833`, protected positioning below `Z_clear`, and clean `G53 G00 Z0` + `M30`.
     2. **PathPilot / LinuxCNC (`linuxcnc-g38`, `.ngc`):** Deterministic two-stage fast/slow `G38.2` touch-off emitter using `#5061/#5062/#5063` contact latches, exact $\pm R_{\text{tip}}$ stylus-radius compensation sign law, analytic 3-point bore circumcenter math, and `G10 L20 P1..P6` (`G54..G59`) WCS assignment, verified by the independent back-plot verifier.
     3. **Bridgeport Series I Manual Edge-Finder Pickup & Flip-Datum DRO Sheet (`bridgeport-edge-finder-dro`, `.md`, `OR-04`):** Deterministic `K-08` zero-timestamp bench pickup sheet supporting `0.200 in` (`5.080 mm`) and `Ø10.000 mm` mechanical wiggler edge finders, exact half-tip offset sign law ($\pm R_{\text{ef}}$), dual `mm` (3dp) / `in` (4dp) Op10->Op20 flip-datum coordinate table, Acme leadscrew backlash approach rule, and **strictly `0` forbidden CNC G-code / M-code tokens** verified via `@sjcad/interchange::findForbiddenCncCodeTokens`!
2. **Off-Thread Worker (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`) & Zero-Drift Contextual `CamPanel` Integration (`@sjcad/app`):**
   - Extend `CamUiStrategyId` (`protocol.ts:1094`) with `'workholding-and-probing'` (hydrated from `shop-catalogs-v1.json::uiSelectOptions['cam-strategy-select']` at `+0 B` prod JS!), add strictly optional `workholding?` / `workholdingMeta?` on `CamGenerateRequestParams`/`CamGenerateResultPayload`, and strictly optional `probingTarget?` / `probingBackPlot?` on `CamPostRequestParams`/`CamPostResultPayload`.
   - Mount contextual `[hidden]` `cam-workholding-controls` inside `CamPanel` `tpPane` (visible ONLY when `cam-strategy-select === 'workholding-and-probing'`), guaranteeing **`0.0000%` drift across ALL `26 / 26` historical Layer 2 golden dirs (`01`–`26`)**, registering `8` static `OR-14` controls (`708 -> 716` entries, `33` prefixes, `0` orphans, `0` `M*` jargon), and keeping **`0` extra WebGL draw calls** (reusing existing `CamToolpathOverlay` line buffer).
3. **Unconditional `Q-01` `@sjcad/leather 40% -> 42%` Ratchet, `101 -> 103`-Shard Fleet Expansion (`0` New `@anchor` Splits) & `Q-04` `8 -> 9` ESLint Split:**
   - Track A ratchets **`@sjcad/leather` `40% -> 42%`** (`+2 pp`, `+294.22` muts = `1.1019× >= 1.00×` TO AND `killed`-only `42.1749% > 42%`), locking **`60 / 50 / 42 / 41 / 61 / 42`** + CLI negative control (`41/59` asserting `'thresholds.break 42.00%'`), and splits **`domain-horology-asm-cam`** (`10,653 ms`, #1 slowest & growing `+4` CAM files) into **`domain-horology-asm`** + **`domain-cam`** (`8 -> 9` groups, deferring final PSS/wall-clock confirmation to Hamilton `A20`).
   - Track C adds 2 fast pure-TS shards in `@sjcad/cam` (`cam-workholding-setups`, `cam-probing-pickup`), expanding **`101 -> 103` shards / `115 -> 117` pure modules** (`98 -> 100` Ph. 2A, **`18` split files unchanged**), lifting `@sjcad/cam` (`43.66% -> ~46.0%–46.8%`) to unlock a safe `42% -> 43%` (or `44%`) ratchet in Wave 25!
4. **`OR-18` Platform & Science Manual Sync (`71 -> 73` `EQ-*`, `"1.12.0" -> "1.13.0"`, `22 -> 23` Audit Tests, `+0 B` `P-18`):**
   - Append **`EQ-CAM-012`** & **`EQ-CAM-013`** (next verified sequential IDs after `EQ-CAM-011`!), update `docs/manual/{README,01-*,06-*,07-*,08-*}.md`, bump `manual-science-audit.test.ts` (`L308` `'1.13.0'`, `L311` `73`, Test `23 / 23`), ship E2E `w24-workholding-and-probing.spec.ts` (`54 -> 55`), and ship Layer 2 Script `27` (`115 -> 119`, `4/4 PROVED_FAIL`, `0` hooks).

*(Queue **Option B — Horology Mainspring Power Reserve, Balance-Hairspring Isochronism, Poise/Beat-Error Chronometry & Escapement Diagnostic Workbench** cleanly as #1 flagship for **Wave 25 (`v1.14.0`)**!)*

---

## 2. Candidate Evaluation Matrix

### 2.1 Wave 24 Flagship Vertical Evaluation Matrix (Option C vs Option B — Both `+0 B` Frozen WASM)

| Evaluation Criterion | **Option C (Machinery / CAM — Rank #2): Multi-Setup Workholding (Kurt D688 Vise, Soft Jaws, Step Clamps, Fixture Plates, 4-Axis Rotary Tombstone, `Op10 -> Op20` `SE(3)` Flip Transfer `G54..G59`) & CNC Probing / Bridgeport Series I Edge-Finder Pickup Cycles** *(RECOMMENDED)* | **Option B (Horology — Rank #3): Mainspring Torque/Power-Reserve, Balance-Hairspring Isochronism, Poise/Beat-Error Chronometry & Escapement Diagnostic Workbench** |
| :--- | :--- | :--- |
| **Owner Vertical Priority (`OWNER-INPUTS.md` §1)** | **#2 (`OWNER` Rank 2 — Industrial Machinery)** — Leathercraft (#1) just shipped its flagship in Wave 23 (`v1.12.0`); Machinery/CAM is next in owner priority order! | #3 (`OWNER` Rank 3 — Horology; `HG-3` explicitly marked `(later)`) |
| **Day-1 Owned Shop Hardware Value (`OWNER-INPUTS.md` §2)** | **HIGHEST IMMEDIATE SHOP UTILITY (`1` IN-USE + `2` Incoming):** Directly runs day-1 on the owner's **IN-USE Bridgeport Series I manual knee mill w/ DRO** (`OR-04` edge-finder pickup & Op10->Op20 flip-datum DRO card with `0` G/M tokens, serving **`MG-3`**!) AND immediately readies incoming **Haas Mini Mill (Renishaw WIPS `G65 P9811..P9823`)** and **Tormach 1100MX (PathPilot `G38.2` + `G10 L20`)** for **`MG-2`**, **`MG-3`**, and **`HG-1`** watch-case Op10/Op20 soft-jaw machining! | No watchmaker timegrapher or Swiss movement production hardware owned yet; targets `HG-2` / `HG-3 (later)` |
| **Empirical Codebase Gap Truth (`0` Duplication)** | **100% Verified Gap:** Zero fixture/soft-jaw/tombstone builders, zero `SE(3)` Op10->Op20 flip-datum transfers, zero CNC probing macro emitters/verifiers, zero Bridgeport edge-finder pickup cards anywhere in `packages/cam/` or `packages/interchange/`! | **100% Verified Gap:** Zero mainspring torque/power-reserve or balance-hairspring isochronism/COSC chronometry physics; `escapements.ts` has `0` app UI refs |
| **`Q-01` Mutation Synergy (`101 -> 103` Shards, `0` `@anchor` Splits)** | **HIGHEST FLEET-WIDE RATCHET VALUE:** `@sjcad/cam` currently sits at **`43.66%`** (`42%` floor, `0.625×` TO @ `43%` — blocked from ratcheting!). Adding 2 high-kill pure-TS shards (`cam-workholding-setups`, `cam-probing-pickup`) lifts `@sjcad/cam` toward **`~46.0%–46.8%`**, unlocking a variance-safe **`42% -> 43%` (or `44%`)** ratchet in Wave 25 while Track A simultaneously locks `@sjcad/leather 40% -> 42%`! | `@sjcad/horology` ALREADY ratcheted `+8 pp` (`33% -> 41%`) in Wave 23; lifting it further leaves `@sjcad/cam` stuck at `43.66%` (`42%` floor)! |
| **Worker RPCs & `main.ts` Footprint (`P-18`)** | **`52 -> 52` UNCHANGED RPCs, `0` edits to `main.ts` or `viewport/**`, `0` extra WebGL draw calls** — routes directly through existing `GENERATE_CAM_TOOLPATH`, `RUN_CAM_SIMULATION`, and `POST_PROCESS_CAM_PROGRAM`! Projected **`~+3.2–5.0 KB` gross Br11 JS** (`Unverified — needs spike`, cleanly absorbed after Hamilton's Stage 0A reclamation). | `52 -> 52` unchanged RPCs (extends `EVALUATE_HOROLOGY_FITS`); projected `~+3.0–4.8 KB` gross Br11 JS (`Unverified — needs spike`) |
| **Zero-Drift Contextual UI (`26 / 26` Goldens `01`–`26`)** | **100% Provably Zero-Drift:** 1 catalog option `'workholding-and-probing'` on `cam-strategy-select` (`+0 B` prod JS!) + `[hidden]` `cam-workholding-controls` inside `CamPanel` `tpPane` -> **`0.0000%` drift on `12-*`, `13-*`, `21-*`, `24-*`, and ALL `26/26` historical dirs!** | Clean `[hidden]` mode inside `HorologyPanel` (`0.0000%` drift on `11-*`, `15-02`) |
| **Workspace DAG (`ADR 012`)** | **`100%` Acyclic (`0` new deps):** `@sjcad/cam` -> `@sjcad/interchange`, `@sjcad/kernel` | `100%` Acyclic (`@sjcad/horology`) |
| **Verdict** | **DECISIVE WAVE 24 PRIMARY RECOMMENDATION (`v1.13.0`)** | Queue cleanly for **Wave 25 (`v1.14.0`)** |

### 2.2 Contextual UI Mounting & Zero-Golden-Drift Matrix (`26 / 26` Historical Goldens `01`–`26` Locked)

Direct inspection of `packages/app/handson/scripts/` confirmed that **4 historical scripts** screenshot `CamPanel`:
- `12-w8-cam-workbench.handson.ts`: screenshots `cam-toolpaths-pane` (`12-01`, default `2d-contour`), `cam-sim-pane` (`12-02`), and `cam-post-pane` (`12-03`).
- `13-w9-daily-shop-ux.handson.ts`: screenshots `cam-toolpaths-pane` (`3d-parallel`).
- `21-w18-turning-cam.handson.ts` & `24-w21-millturn-cy-subspindle.handson.ts`: keep `cam-strategy-select` on default `2d-contour` and expand `cam-turning-details` inside `cam-toolpaths-pane`.

| UI Mount Location | Impact on `12-01`, `13-*`, `21-*`, `24-*` (`tpPane`) | Impact on `12-02` (`simPane`) & `12-03` (`postPane`) | Impact on All Other `22` Scripts | `P-18` `index-*.js` Cost | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Add `'workholding-and-probing'` to `CAM_STRATEGY_OPTIONS` + `shop-catalogs-v1.json::uiSelectOptions['cam-strategy-select']` (`+0 B` prod JS!) + `[hidden]` `cam-workholding-controls` inside `tpPane` (`cam-panel.ts:538-552`)** *(RECOMMENDED)* | **`0.0000%` drift** (`12-01`, `21-*`, `24-*` use `'2d-contour'`; `13-*` uses `'3d-parallel'` -> `cam-workholding-controls.hidden = true` + `display: none`, `0` px height, `0` pixels changed!) | **`0.0000%` drift** (`simPane` and `postPane` untouched!) | **`0.0000%` drift** | **`~+1.0–1.6 KB` Br11** (`0` edits to `main.ts`; reuses existing `Generate`, `Clear`, `Download`, and `pre` preview patterns!) | **RECOMMENDED** |
| Add a new visible `<details>` section (`cam-workholding-details`) at bottom of `tpPane` beside `turningDetails` | **BREAKS `12-01`, `13-*`, `21-01..21-03`, `24-01..24-03`!** (Visible `<summary>` bar changes pixels in every CAM Toolpaths screenshot!) | `0.0000%` | `0.0000%` | `~+1.5 KB` | **Rejected (Violates `01`–`26` Lock!)** |
| Add a 4th tab (`Workholding & Probing`) to `CamPanel` tab strip (`cam-panel.ts:359-367`) | **BREAKS `12-01..12-04`, `13-*`, `21-*`, `24-*`!** (Tab strip visible on EVERY CAM screenshot!) | **BREAKS `12-02`, `12-03`!** | `0.0000%` | `~+1.3 KB` | **Rejected (Catastrophic Golden Break!)** |
| Mount visible controls inside `simPane` or `postPane` | `0.0000%` | **BREAKS `12-02` or `12-03`!** | `0.0000%` | `~+1.3 KB` | **Rejected (Violates `01`–`26` Lock!)** |

### 2.3 `Q-04` ESLint `8 -> 9` Parallel Group Split Evaluation Matrix (`scripts/run-lint.mjs`, `573` Files -> `577+` Files)

Direct audit of `/tmp/sjcad-w24-plan/scripts/run-lint.mjs:19-75` and Wave 23 Stage Close live per-group timings (`domain-horology-asm-cam = 10,653 ms` [#1 slowest!], `app-src = 10,484 ms`, `domain-interchange = 7,204 ms`, `domain-leather = 6,198 ms`; warm desktop `10.63 s` / bench `10.93 s < 11.8 s` hard; Max RSS `1.388 GiB` desktop / `4.151 GB << 5.5 GB` CI PSS):

| Split Option | Verified Walked File Counts (`v1.12.0` -> `+W24` CAM/App Files) | Live Critical Path & Projected Wall Clock (`< 10.8 s` Target / `< 11.8 s` Hard) | Concurrent Workers & CI PSS Guard (`run-lint.mjs:134`) | Verdict |
| :--- | :--- | :--- | :---: | :--- |
| **Split `domain-horology-asm-cam` (`112 -> 116` walked, `10,653 ms` #1 slowest!) -> `domain-horology-asm` (`66` walked: `42` horology + `24` assembly) + `domain-cam` (`46 -> 50` walked) (`8 -> 9` Groups)** *(RECOMMENDED — final binding PSS/timing confirmation by Hamilton `A20`)* | `domain-horology-asm: 66`, **`domain-cam: 50`**, `domain-interchange: 94`, `domain-leather: 77`, `app-src: 53`, ... | Eliminates the `#1` slowest AND growing bucket (`10,653 ms` -> each half `~6.0–7.5 s`), leaving `app-src` (`~10.48 s`) as clean bounded critical path -> **`~10.3–10.6 s < 10.8 s` target** *(Unverified — needs spike in Track A)* | Desktop `16c/32t`: `9` workers (`~1.6–1.9 GiB` RSS); **2-vCPU CI**: `Math.min(9, Math.max(4, availableParallelism())) = 4` concurrent workers -> **ZERO extra peak CI PSS (`~4.15 GB << 5.5 GB`)!** | **RECOMMENDED** |
| Hold `8` Groups Unchanged | `domain-horology-asm-cam` grows `112 -> 116` walked (`+4` Wave 24 CAM files directly onto the `#1` slowest `10,653 ms` bucket!) | Risks drifting to **`~10.9–11.3 s`**, breaching the `< 10.8 s` warm target and eroding `< 11.8 s` hard margin | `8` workers desktop / `4` CI | Inferior — Split proactively `8 -> 9` in Track A! |

---

## 3. Exact Headless `@sjcad/cam` Architecture, Data Contracts & Full-Stack Integration

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/`, `packages/app/src/main.ts`, `packages/app/src/viewport/**`, or `wasm/**` Edits!)

| Package | File Path | Status | Role / Pure-TS vs OCCT Boundary |
| :--- | :--- | :---: | :--- |
| `@sjcad/cam` | `packages/cam/src/workholding/multi-setup-workholding.ts` | `[NEW]` *(Ph. 24A Track B)* | Pure-TS Multi-Setup Workholding Engine (`kurt-d688-vise`, `soft-jaws`, `step-clamps`, `modular-fixture-plate`, `rotary-tombstone-4ax`), exact `SE(3)` `Op10 -> Op20` flip-op datum transfer (`G54..G59`, `det(R) === +1`), soft-jaw/parallel Z-stackup, `CamFixtureKeepOutBox[]` collision checks & 3 shop machine envelope validations (`EQ-CAM-012`, `Q-01` shard `cam-workholding-setups`, `<= 620 LOC`, `0` OCCT imports) |
| `@sjcad/cam` | `packages/cam/src/workholding/probing-and-pickup.ts` | `[NEW]` *(Ph. 24A Track B)* | Pure-TS CNC Touch-Probing & Manual Edge-Finder Engine: Haas NGC Renishaw Inspection Plus (`G65 P9832/P9810/P9811/P9812/P9814/P9823/P9833`), PathPilot/LinuxCNC (`G38.2` + `G10 L20 P1..P6` + $\pm R_{\text{tip}}$ + 3-pt circumcenter), 7/7 safety back-plot verifier (`M05` spindle-off interlock!), and Bridgeport Series I `0.200 in`/`Ø10.000 mm` edge-finder pickup & flip-datum DRO card (`0` G/M tokens via `findForbiddenCncCodeTokens`) (`EQ-CAM-013`, `Q-01` shard `cam-probing-pickup`, `<= 620 LOC`, `0` OCCT imports) |
| `@sjcad/cam` | `packages/cam/src/workholding/index.ts` | `[NEW]` *(Ph. 24A Track B)* | Clean barrel re-exporting `./multi-setup-workholding.js` and `./probing-and-pickup.js` (NOT yet re-exported from `packages/cam/src/index.ts` until Track C so Track B stays `+0 B` App JS!) |
| `@sjcad/cam` | `packages/cam/tests/workholding/multi-setup-workholding.test.ts` | `[NEW]` *(Ph. 24A Track B)* | Pure-TS closed-form `<= 1e-12 mm` `SE(3)` orthogonality/determinant/inverse round-trip, all 5 fixtures, Z-stackup grip/clearance hazards, tool/holder keep-out penetration, and 3 shop machine envelope tests (`0` OCCT imports, `>= 92%` V8 lines, `>= 75%` local Stryker) |
| `@sjcad/cam` | `packages/cam/tests/workholding/probing-and-pickup.test.ts` | `[NEW]` *(Ph. 24A Track B)* | Pure-TS Haas Renishaw `P9832..P9833`, PathPilot `G38.2`/`G10 L20`, 3-point bore circumcenter (`<= 1e-9 mm`), 7/7 back-plot safety interlocks + adversarial tamper traps (`M03` spindle-on crash, missing `P9833`, unprotected `G00` crash, wrong `S`/`P` register), and Bridgeport DRO `0` G/M-token & `0.000 µm` dual-unit parity tests (`0` OCCT imports) |
| `@sjcad/cam` | `packages/cam/vitest.stryker.config.ts` | `[EDIT]` *(Ph. 24A Track B — Exclusive!)* | **CRITICAL ANTI-DEFECT CATCH:** Append `'tests/workholding/multi-setup-workholding.test.ts'` and `'tests/workholding/probing-and-pickup.test.ts'` to explicit `include` array (`L11-22`) so StrykerJS executes both new pure-TS suites (Track A never touches this file -> `Track A ∩ Track B = ∅`!) |
| `@sjcad/cam` | `packages/cam/src/index.ts` | `[EDIT]` *(Ph. 24B Track C)* | Append `export * from './workholding/index.js';` right after `L96` (`0` `TS2308` collisions verified against all existing exports!) |
| `@sjcad/cam` | `packages/cam/stryker.config.json` | `[EDIT]` *(Ph. 24B Track C)* | Append `"src/workholding/multi-setup-workholding.ts"` & `"src/workholding/probing-and-pickup.ts"` to `mutate` (`L38`, `19 -> 21`, holding `break: 42`) |
| `@sjcad/leather` | `packages/leather/stryker.config.json` | `[EDIT]` *(Ph. 24A Track A)* | Unconditional upward ratchet `thresholds.break: 40 -> 42` (`L55`, `+2 pp`, `1.1019×` TO, `killed`-only `42.1749% > 42%`) |
| Root / CI / Group Q | `scripts/run-lint.mjs`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts` | `[EDIT]` *(Track A + Track C)* | Track A: `LINT_GROUPS` `8 -> 9` (`domain-horology-asm` + `domain-cam`, `run-lint.mjs:42-50`), `lockedFloors.leather: 40 -> 42` (`w11-group-q-tools.test.ts:521`) + CLI negative control (`41/59` -> `'thresholds.break 42.00%'`); Track C: `101 -> 103` shards (`117` pure modules, `100` Ph. 2A, `18` split files unchanged!) |
| `@sjcad/app` | `packages/app/src/worker/{protocol,cad.worker}.ts` | `[EDIT]` *(Ph. 24B Track C)* | Extend `CamUiStrategyId` (`protocol.ts:1094`) with `'workholding-and-probing'`, additive optional `workholding?`/`workholdingMeta?` (`L1137`/`L1162`) & `probingTarget?`/`probingBackPlot?` (`L1212`/`L1221`) (**`52 -> 52` unchanged RPCs!**); wire `handleGenerateCamToolpath` (`cad.worker.ts:6563`), `handleRunCamSimulation` (`L6587`, inheriting fixture keep-outs!), and `handlePostProcessCamProgram` (`L6699`) |
| `@sjcad/app` | `packages/app/src/ui/cam-panel.ts`, `packages/app/src/styles.css` | `[EDIT]` *(Ph. 24B Track C)* | Add `'workholding-and-probing'` to `CAM_STRATEGY_OPTIONS` (`cam-panel.ts:70`), mount contextual `[hidden]` `cam-workholding-controls` inside `tpPane` (`L538-552`) hidden unless `strategy === 'workholding-and-probing'`, `mm`/`µm`/`in` `0.000 µm` unit binding in `#applyDisplayUnit` (`L620-651`), `0` edits to `main.ts` or `viewport/**`, `0` extra WebGL draw calls! |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 24B Track C)* | Add `'workholding-and-probing'` to `uiSelectOptions['cam-strategy-select']` + `uiSelectOptions['cam-wh-fixture-kind']`, `['cam-wh-machine-select']`, `['cam-wh-flip-mode']`, `['cam-wh-probe-dialect']`, `['cam-wh-probe-cycle']` (`+0 B` prod JS!) + mandatory two-pass `collectUnifiedChunkCopyBlocks`; add `8` static `OR-14` entries (`708 -> 716`, `33` prefixes unchanged, `0` orphans, `0` `M*` jargon) |
| `@sjcad/app` & Docs | `packages/app/tests/{w8-ui,w18-turning-cam,w23-leather-specialty-construction,w24-workholding-and-probing,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w24-workholding-and-probing}.spec.ts`, `packages/app/handson/scripts/27-w24-workholding-and-probing.handson.ts`, `docs/handson/scripts/27-w24-workholding-and-probing.md`, `docs/manual/{README,01-*,06-*,07-*,08-*,formula-registry.json}` | `[NEW]`/`[EDIT]` *(Ph. 24B Track C)* | Legacy test syncs (`w8-ui.test.ts:52`, `w18-turning-cam.test.ts:44`, `w23-leather-specialty-construction.test.ts:127`), new `w24-workholding-and-probing.test.ts` locking `716/33` & `52->52`, `OR-18` `71 -> 73` (`EQ-CAM-012`/`EQ-CAM-013`, `"1.13.0"`, `23/23` audit), Playwright E2E (`54 -> 55`), Layer 2 Script `27` (`115 -> 119`, `4/4 PROVED_FAIL`, `0` hooks, **`26/26` historical golden dirs `01`–`26` untouched!**) |

### 3.2 Exact Pure-TS Multi-Setup Workholding Contracts (`packages/cam/src/workholding/multi-setup-workholding.ts`, `EQ-CAM-012`, Canonical IEEE-754 `mm`)

Zero symbol collisions with `cam-ir.ts` (`CamWcsOffset`, `CamWcsFrame`, `CamFixtureKeepOutBox`, `CamStockDefinition`, `CamSetupSpec`), `tool-library.ts` (`CamMachineEnvelopePreset`, `CamValidationError`), or `@sjcad/interchange` (`BRIDGEPORT_SERIES_I_TRAVEL_MM`):

```ts
import type { BoundingBox, Vec3 } from '@sjcad/kernel';
import { BRIDGEPORT_SERIES_I_TRAVEL_MM } from '@sjcad/interchange';
import type { CamFixtureKeepOutBox, CamWcsFrame, CamWcsOffset } from '../ir/cam-ir.js';
import type { CamSourceTag } from '../library/tool-library.js';

export type WorkholdingFixtureKind =
  | 'kurt-d688-vise'
  | 'soft-jaws'
  | 'step-clamps'
  | 'modular-fixture-plate'
  | 'rotary-tombstone-4ax';

export type WorkholdingMachineId =
  | 'bridgeport-series-1'
  | 'haas-mini-mill'
  | 'tormach-1100mx';

export type WorkholdingFlipMode =
  | 'single-setup-g54'
  | 'flip-x-180-g55'
  | 'flip-y-180-g55'
  | 'rotary-a90-g55-g57';

export interface ShopMachineEnvelopeSpec {
  readonly id: WorkholdingMachineId;
  readonly label: string;
  readonly xTravelMm: number;
  readonly yTravelMm: number;
  readonly zTravelMm: number;
  readonly isManualDroOnly: boolean;
  readonly sourceTag: CamSourceTag;
}

/**
 * Exact 3x3 row-major proper rotation matrix R in SO(3) (det(R) === +1, R^T R === I_3)
 * paired with canonical mm translation t: p_dst = R * p_src + t.
 */
export interface WorkholdingSe3Transform {
  readonly rotation3x3: readonly [
    number, number, number,
    number, number, number,
    number, number, number,
  ];
  readonly translationMm: Vec3;
  readonly determinant: number;
  readonly maxOrthonormalityError: number;
}

export interface WorkholdingSetupRequest {
  readonly fixtureKind: WorkholdingFixtureKind;
  readonly machineId: WorkholdingMachineId;
  readonly flipMode: WorkholdingFlipMode;
  /** Raw stock bounds in Op10 canonical WCS (mm). */
  readonly stockBoundsMm: BoundingBox;
  /** Primary setup WCS offset (default `'G54'`). */
  readonly primaryWcs?: CamWcsOffset | undefined;
  /** Secondary flip-op WCS offset (default `'G55'`). */
  readonly secondaryWcs?: CamWcsOffset | undefined;
  /** Soft-jaw step depth OR parallel seat height in mm (default `6.35` mm for soft jaws / `25.4` mm parallels). */
  readonly jawStepOrParallelHeightMm?: number | undefined;
  /** Optional jaw height above vise bed (default `44.45` mm = Kurt 6" standard). */
  readonly jawHeightMm?: number | undefined;
  /** Optional vise jaw width (default `152.4` mm = Kurt D688 6.000 in). */
  readonly jawWidthMm?: number | undefined;
  /** Top stock removal allowance machined away in Op10 before flipping (mm, default `1.0`). */
  readonly op10TopFacingAllowanceMm?: number | undefined;
  /** Top stock removal allowance to face off in Op20 (mm, default `1.0`). */
  readonly op20TopFacingAllowanceMm?: number | undefined;
  /** Minimum rapid clearance margin above highest part/fixture point (mm, default `10.0`). */
  readonly clearanceMarginMm?: number | undefined;
  /** Tool & holder envelope radii for fixture keep-out collision verification (mm). */
  readonly toolDiameterMm?: number | undefined;
  readonly holderDiameterMm?: number | undefined;
  readonly toolStickoutMm?: number | undefined;
  /** Minimum planned Z cut depth in setup WCS to verify jaw-top strike clearance (mm). */
  readonly minPlannedCutZMm?: number | undefined;
}

export interface WorkholdingStackupSummary {
  readonly viseBedZMm: number;
  readonly partSeatZMm: number;
  readonly partTopZMm: number;
  readonly jawTopZMm: number;
  readonly jawGripDepthMm: number;
  readonly fixtureMaxZMm: number;
  readonly recommendedClearanceZMm: number;
  readonly hasSufficientGrip: boolean;
  readonly hasJawStrikeRisk: boolean;
}

export interface WorkholdingCollisionFinding {
  readonly obstacleId: string;
  readonly obstacleLabel: string;
  readonly severity: 'error' | 'warning';
  readonly component: 'tool' | 'holder' | 'clearance-plane';
  readonly penetrationMm: number;
  readonly message: string;
}

export interface WorkholdingSetupPlanEntry {
  readonly setupId: string;
  readonly label: string;
  readonly wcsOffset: CamWcsOffset;
  readonly wcsFrame: CamWcsFrame;
  readonly rotaryADeg: number;
  readonly op10ToSetupTransform: WorkholdingSe3Transform;
  readonly transformedStockBoundsMm: BoundingBox;
  readonly keepOutBoxes: readonly CamFixtureKeepOutBox[];
  readonly stackup: WorkholdingStackupSummary;
}

export interface MultiSetupWorkholdingPlan {
  readonly schemaVersion: '1.0.0';
  readonly fixtureKind: WorkholdingFixtureKind;
  readonly machine: ShopMachineEnvelopeSpec;
  readonly flipMode: WorkholdingFlipMode;
  readonly setups: readonly WorkholdingSetupPlanEntry[];
  readonly totalKeepOutCount: number;
  readonly assemblyBoundsMm: BoundingBox;
  readonly fitsMachineEnvelope: boolean;
  readonly envelopeMarginMm: Vec3;
  readonly collisions: readonly WorkholdingCollisionFinding[];
  readonly passed: boolean;
  readonly sourceTag: CamSourceTag;
  readonly warnings: readonly string[];
}
```

**Exported Pure-TS Functions (`packages/cam/src/workholding/multi-setup-workholding.ts`):**
- `WORKHOLDING_MACHINE_ENVELOPES: Readonly<Record<WorkholdingMachineId, ShopMachineEnvelopeSpec>>` — frozen shop envelopes (`bridgeport-series-1` reusing `BRIDGEPORT_SERIES_I_TRAVEL_MM` `762×305×406 mm` `owner-calibrated` travel class; `haas-mini-mill` `406×356×381 mm` `reference-default`; `tormach-1100mx` `457×279×413 mm` `reference-default`).
- `KURT_D688_VISE_DEFAULTS_MM` — frozen canonical Kurt D688 dimensions (`jawWidthMm: 152.4`, `jawHeightMm: 44.45`, `maxOpeningMm: 223.5`, `jawThicknessMm: 18.4`, `sourceTag: 'reference-default'`).
- `buildProperRotationX(angleDeg: number)` / `buildProperRotationY(angleDeg: number)` / `validateSe3Transform(tf: WorkholdingSe3Transform)` — validates `|det(R) - 1| <= 1e-12` and `max|R^T R - I_3| <= 1e-12` (throws `CamValidationError('INVALID_WCS_FRAME', ...)` on reflections `det < 0` or non-orthonormal frames!).
- `applySe3Point(tf: WorkholdingSe3Transform, p: Vec3): Vec3` & `invertSe3Transform(tf: WorkholdingSe3Transform): WorkholdingSe3Transform` — exact forward & inverse point transforms (`||inv(tf)(apply(tf, p)) - p|| <= 1e-12 mm`).
- `computeFlipOpSe3Transform(stockBoundsMm: BoundingBox, flipMode: WorkholdingFlipMode, rotaryADeg: number, op10TopAllowanceMm?: number, op20TopAllowanceMm?: number): WorkholdingSe3Transform` — exact `Op10 -> Op20` right-handed datum transfer preserving left-to-right stop (`flip-x-180`) or fixed-jaw Y (`flip-y-180`) or A-axis tombstone face (`rotary-a90`).
- `buildFixtureKeepOutBoxes(fixtureKind: WorkholdingFixtureKind, stockBoundsMm: BoundingBox, opts: { jawWidthMm: number; jawHeightMm: number; jawStepOrParallelHeightMm: number }): readonly CamFixtureKeepOutBox[]` — deterministic 3D fixture keep-out boxes for all 5 fixture types (`kurt-d688-vise`, `soft-jaws`, `step-clamps`, `modular-fixture-plate`, `rotary-tombstone-4ax`).
- `checkToolEnvelopeAgainstKeepOuts(stockBoundsMm: BoundingBox, keepOutBoxes: readonly CamFixtureKeepOutBox[], opts: { toolDiameterMm: number; holderDiameterMm: number; toolStickoutMm: number; minPlannedCutZMm: number; clearanceZMm: number }): readonly WorkholdingCollisionFinding[]` — analytical cylinder-vs-AABB clearance/penetration check across tool, holder, and rapid clearance plane.
- `buildMultiSetupWorkholdingPlan(req: WorkholdingSetupRequest): MultiSetupWorkholdingPlan` — unified validated planner throwing `CamValidationError` on non-finite/degenerate stock, vise jaw capacity overflow (`stockY > maxOpeningMm`), or invalid step parameters.

### 3.3 Exact Pure-TS CNC Probing & Bridgeport Edge-Finder Pickup Contracts (`packages/cam/src/workholding/probing-and-pickup.ts`, `EQ-CAM-013`)

```ts
import { findForbiddenCncCodeTokens } from '@sjcad/interchange';
import type { Vec2, Vec3 } from '@sjcad/kernel';
import type { CamWcsOffset } from '../ir/cam-ir.js';
import type { CamSourceTag } from '../library/tool-library.js';
import type { MultiSetupWorkholdingPlan } from './multi-setup-workholding.js';

export type WorkholdingProbeDialect =
  | 'haas-renishaw'
  | 'linuxcnc-g38'
  | 'bridgeport-edge-finder-dro';

export type WorkholdingProbeCycleKind =
  | 'single-surface-z'
  | 'corner-xy-pickup'
  | 'web-pocket-center'
  | 'bore-boss-center'
  | 'three-point-bore';

export interface WorkholdingProbeRequest {
  readonly dialect: WorkholdingProbeDialect;
  readonly cycle: WorkholdingProbeCycleKind;
  readonly wcsOffset: CamWcsOffset;
  readonly outputUnits?: 'mm' | 'in' | undefined;
  readonly programNumber?: number | undefined;
  /** Probe tool number (default `25` for CNC WIPS / Tormach ETS/passive probe). */
  readonly probeToolNumber?: number | undefined;
  /** Stylus ruby ball diameter (`6.0 mm` CNC default) OR edge-finder tip (`5.080 mm` [`0.200 in`] / `10.000 mm` Bridgeport). */
  readonly stylusOrEdgeFinderDiameterMm: number;
  /** Nominal target center or datum corner in setup WCS (mm). */
  readonly targetOriginMm: Vec3;
  /** Feature width (web/pocket) or diameter (bore/boss/3-pt) in mm. */
  readonly featureSizeMm: number;
  /** Probe Z measurement depth relative to top face (`<= 0`, default `-5.0` mm). */
  readonly probeDepthZMm: number;
  /** Safe Z clearance plane above part and fixture (mm, strictly `> targetOriginMm[2]`). */
  readonly clearanceZMm: number;
  /** Protected positioning / fast probe feedrate (mm/min, default `1500` Haas / `250` LinuxCNC). */
  readonly protectedFeedMmPerMin?: number | undefined;
  /** Slow fine touch-off feedrate for two-stage LinuxCNC `G38.2` (mm/min, default `30`). */
  readonly fineProbeFeedMmPerMin?: number | undefined;
  /** For `'web-pocket-center'` / `'bore-boss-center'`: `'internal'` (pocket/bore) vs `'external'` (web/boss). */
  readonly featurePolarity?: 'internal' | 'external' | undefined;
  /** Optional 3 angles in degrees for `'three-point-bore'` (default `[0, 120, 240]`, must be strictly non-collinear). */
  readonly threePointAnglesDeg?: readonly [number, number, number] | undefined;
  /** Optional multi-setup plan for Bridgeport Op10->Op20 flip-datum DRO coordinate transfer table. */
  readonly workholdingPlan?: MultiSetupWorkholdingPlan | undefined;
  /** Optional Op10 feature holes/datums to transfer into Op20 Bridgeport DRO pickup sheet. */
  readonly transferFeaturesMm?: readonly { readonly id: string; readonly label: string; readonly pointOp10Mm: Vec3 }[] | undefined;
}

export interface ThreePointBoreSolution {
  readonly centerMm: Vec2;
  readonly circumradiusMm: number;
  readonly compensatedDiameterMm: number;
  readonly maxResidualMm: number;
}

export interface BridgeportEdgeFinderStep {
  readonly stepNumber: number;
  readonly axis: 'X' | 'Y' | 'Z';
  readonly approachDirection: '+X' | '-X' | '+Y' | '-Y' | '-Z';
  readonly nominalDatumMm: number;
  readonly halfTipOffsetMm: number;
  readonly droPresetValueMm: number;
  readonly droPresetValueIn: number;
  readonly instruction: string;
}

export interface WorkholdingProbeBackPlotReport {
  readonly dialect: WorkholdingProbeDialect;
  readonly passed: boolean;
  readonly wcsOffset: CamWcsOffset;
  readonly expectedWcsIndex: number;
  readonly parsedProbeCallCount: number;
  readonly maxCompensationErrorMm: number;
  readonly forbiddenCncTokenCount: number;
  readonly safety: {
    readonly hasSafeStartupAndUnitLock: boolean;
    readonly hasSpindleStoppedForProbe: boolean;
    readonly hasBalancedProbeOnOff: boolean;
    readonly hasProtectedPositioning: boolean;
    readonly hasValidWcsTarget: boolean;
    readonly hasValidStylusCompensation: boolean;
    readonly hasSafeRetractAndEnd: boolean;
  };
  readonly failures: readonly string[];
}

export interface WorkholdingProbeOutput {
  readonly schemaVersion: '1.0.0';
  readonly dialect: WorkholdingProbeDialect;
  readonly cycle: WorkholdingProbeCycleKind;
  readonly wcsOffset: CamWcsOffset;
  readonly displayName: string;
  readonly fileExtension: '.nc' | '.ngc' | '.md';
  readonly filename: string;
  readonly code: string;
  readonly lineCount: number;
  readonly bytes: number;
  readonly sourceTag: CamSourceTag;
  readonly or08OwnerNote: string;
  readonly backPlot: WorkholdingProbeBackPlotReport;
  readonly bridgeportSteps?: readonly BridgeportEdgeFinderStep[] | undefined;
  readonly warnings: readonly string[];
}
```

**Exported Pure-TS Functions (`packages/cam/src/workholding/probing-and-pickup.ts`):**
- `wcsOffsetToRegisterIndex(wcs: CamWcsOffset): 1 | 2 | 3 | 4 | 5 | 6` — exact bijection `G54 -> 1 .. G59 -> 6`.
- `computeStylusCompensatedCoordMm(nominalSurfaceMm: number, approachSign: 1 | -1, stylusDiameterMm: number): number` — exact signed compensation `nominalSurfaceMm - approachSign * (stylusDiameterMm / 2)` (`<= 1e-12 mm`).
- `solveThreePointCircleCenter(p1: Vec2, p2: Vec2, p3: Vec2, stylusDiameterMm: number, polarity: 'internal' | 'external'): ThreePointBoreSolution` — exact analytic circumcenter + compensated bore (`2*(R_c + R_tip)`) / boss (`2*(R_c - R_tip)`) diameter, rejecting collinear/degenerate points with `CamValidationError`.
- `emitHaasRenishawProbeRoutine(req: WorkholdingProbeRequest): WorkholdingProbeOutput` — deterministic `K-08` LF-only Haas NGC Renishaw Inspection Plus (`G65 P9832`, `P9810`, `P9811`/`P9812`/`P9814`/`P9823`, `P9833`, `M05` enforced!).
- `emitLinuxCncG38ProbeRoutine(req: WorkholdingProbeRequest): WorkholdingProbeOutput` — deterministic `K-08` PathPilot/LinuxCNC two-stage `G38.2` + `G10 L20 P1..P6` probe routine (`M05` enforced!).
- `emitBridgeportEdgeFinderDroSheet(req: WorkholdingProbeRequest): WorkholdingProbeOutput` — deterministic `K-08` zero-timestamp Bridgeport Series I manual edge-finder (`0.200 in` / `Ø10.000 mm`) pickup & Op10->Op20 flip-datum DRO Markdown card, self-verified with `findForbiddenCncCodeTokens(code).length === 0` (`OR-04`!).
- `verifyProbeRoutineBackPlot(code: string, req: WorkholdingProbeRequest): WorkholdingProbeBackPlotReport` — independent 7/7 safety interlock back-plot verifier catching `M03`/`M04` spindle-on hazard, missing `P9832`/`P9833`, unprotected `G00` plunges below `Z_clear`, wrong `S`/`P` WCS index, wrong stylus offset sign, missing `G53 Z0`/`M30`, and any forbidden CNC G/M tokens in Bridgeport DRO output!
- `generateWorkholdingProbeRoutine(req: WorkholdingProbeRequest): WorkholdingProbeOutput` — unified validated dispatcher.

### 3.4 Off-Thread Worker (`52 -> 52` Unchanged RPCs, `0` Edits to `main.ts`) & Zero-Drift `CamPanel` Contract (`@sjcad/app`)

1. **Worker Protocol (`packages/app/src/worker/protocol.ts` — `52 -> 52` UNCHANGED `WorkerRequest` Variants!):**
   - Verified `WorkerRequest` union at `protocol.ts:1328-1599` contains **exact `52` variants** (locked at `w23-leather-specialty-construction.test.ts:56`). Wave 24 adds **ZERO** new `WorkerRequest` variants!
   - Extend `CamUiStrategyId` (`protocol.ts:1094-1100`):
     ```ts
     export type CamUiStrategyId =
       | '2d-contour'
       | '2d-adaptive'
       | '3d-parallel'
       | '3plus2-positional'
       | '5-axis-swarf'
       | 'workholding-and-probing'
       | CamTurningOpPresetId;
     ```
   - Add strictly additive interfaces right beside `CamGenerateRequestParams` (`L1137-1146`), `CamGenerateResultPayload` (`L1162-1188`), `CamPostRequestParams` (`L1212-1219`), and `CamPostResultPayload` (`L1221-1235`):
     ```ts
     export interface CamWorkholdingGenerateParams {
       readonly enabled: true;
       readonly fixtureKind: WorkholdingFixtureKind;
       readonly machineId: WorkholdingMachineId;
       readonly flipMode: WorkholdingFlipMode;
       readonly jawStepOrParallelHeightMm: number;
       readonly probeDialect: WorkholdingProbeDialect;
       readonly probeCycle: WorkholdingProbeCycleKind;
       readonly stylusOrEdgeFinderDiameterMm: number;
     }

     export interface CamWorkholdingSummaryMeta {
       readonly fixtureKind: WorkholdingFixtureKind;
       readonly machineId: WorkholdingMachineId;
       readonly flipMode: WorkholdingFlipMode;
       readonly setupCount: number;
       readonly wcsList: readonly CamWcsOffset[];
       readonly totalKeepOutCount: number;
       readonly fitsMachineEnvelope: boolean;
       readonly collisionCount: number;
       readonly jawGripDepthMm: number;
       readonly recommendedClearanceZMm: number;
       readonly passed: boolean;
     }
     ```
     - Add `readonly workholding?: CamWorkholdingGenerateParams | undefined;` on `CamGenerateRequestParams` (`L1145`).
     - Add `readonly workholdingMeta?: CamWorkholdingSummaryMeta | undefined;` on `CamGenerateResultPayload` (`L1187`).
     - Add `readonly probingTarget?: WorkholdingProbeDialect | undefined;` and `readonly probingCycle?: WorkholdingProbeCycleKind | undefined;` and `readonly probingStylusDiameterMm?: number | undefined;` on `CamPostRequestParams` (`L1218`).
     - Add `readonly probingBackPlot?: WorkholdingProbeBackPlotReport | undefined;` on `CamPostResultPayload` (`L1234`) (and widen `CamPostResultPayload.dialect` with `| WorkholdingProbeDialect` and `fileExtension` with `| '.md'`).
2. **Worker Integration (`packages/app/src/worker/cad.worker.ts:6563-6819`):**
   - Maintain module-scoped `activeWorkholdingPlan: MultiSetupWorkholdingPlan | null = null` and `activeWorkholdingParams: CamWorkholdingGenerateParams | null = null` (cleared on `CLEAR_CAM_OVERLAY` & `DISPOSE`, `P-13 = 0` WASM shapes allocated!).
   - In `handleGenerateCamToolpath` (`L6563`): when `params.workholding?.enabled === true`, extract active part bounding box (or default `60 × 40 × 20 mm` demo billet if no solid active), invoke `buildMultiSetupWorkholdingPlan(...)`, build lightweight wireframe keep-out segments into `CamToolpathOverlayPayload` (`rapidSegments` = fixture keep-out wireframes, `cutSegments` = Op10/Op20 datum triad axes — **reusing existing `CamToolpathOverlay` buffer -> `0` extra WebGL draw calls!**), cache `activeWorkholdingPlan`, and return `CamGenerateResultPayload` with `workholdingMeta`!
   - In `handleRunCamSimulation` (`L6587`): if `activeWorkholdingPlan !== null` and the user runs a milling sim on the setup, append `activeWorkholdingPlan.setups[0].keepOutBoxes` into `keepOutBoxes` so `HolderCollisionDetector` (`C-08`) checks real vise/soft-jaw/clamp volumes!
   - In `handlePostProcessCamProgram` (`L6699`): when `params.probingTarget !== undefined`, invoke `generateWorkholdingProbeRoutine(...)` using `activeWorkholdingPlan` (so Bridgeport DRO cards include full Op10->Op20 flip-datum transfer rows!) and return `CamPostResultPayload` with `code`, `filename` (`.nc`/`.ngc`/`.md`), `probingBackPlot`, and populated `backPlot` summary!
   - **Undo/Redo Determinism:** Pure read-only workholding & probing computation (`DocumentSession` B-Rep history `F-07`/`F-08` untouched; `P-13 = 0` WASM shapes!).
3. **Zero-Drift Contextual UI (`packages/app/src/ui/cam-panel.ts`), `OR-14` (`708 -> 716` Entries / `33` Prefixes), E2E (`54 -> 55`) & Layer 2 Script `27` (`115 -> 119`):**
   - **`packages/app/src/main.ts` requires ZERO edits (`0 B` added to `main.ts`!)** because `main.ts:2781-2830` ALREADY routes `onGenerateToolpath`, `onPostProcess`, `onDownloadPost`, and `onClearOverlay` cleanly!
   - Add `{ value: 'workholding-and-probing', label: 'Multi-Setup Workholding & Probing' }` to `CAM_STRATEGY_OPTIONS` (`cam-panel.ts:70`) and `shop-catalogs-v1.json::uiSelectOptions['cam-strategy-select']` (`+0 B` prod JS because `knowledge-pack-vite-plugin.ts:862` already strips `CAM_STRATEGY_OPTIONS` to `[]`!), plus 5 select catalogs in `shop-catalogs-v1.json`: `cam-wh-fixture-kind`, `cam-wh-machine-select`, `cam-wh-flip-mode`, `cam-wh-probe-dialect`, `cam-wh-probe-cycle`.
   - Mount `<div class="mach-d02-body" data-testid="cam-workholding-controls" hidden>` inside `tpPane` (`cam-panel.ts:538-552`) with `hidden = true` and `style.display = 'none'` whenever `this.#stratSel.value !== 'workholding-and-probing'`.
   - **8 Static Interactive Controls (`OR-14` `708 -> 716` entries, `33 -> 33` prefixes, lexicographically sorted, category `'CAM & Toolpaths'`, `0` orphans, `0` `M*` jargon!):**
     1. `cam-wh-fixture-kind` — Fixture type (`Kurt D688 6" Vise`, `Machinable Soft Jaws`, `Step / Toe Clamps`, `Modular Fixture Plate`, `4-Axis Rotary Tombstone`)
     2. `cam-wh-machine-select` — Shop machine envelope (`Bridgeport Series I DRO`, `Haas Mini Mill`, `Tormach 1100MX`)
     3. `cam-wh-flip-mode` — Setup & flip-op datum transfer (`Single Setup (G54)`, `Op10 -> Op20 X-Flip 180° (G54/G55)`, `Op10 -> Op20 Y-Flip 180° (G54/G55)`, `4-Axis Rotary Index A0/90/180/270° (G54..G57)`)
     4. `cam-wh-jaw-step-mm` — Soft-jaw step depth / parallel height (`mm`/`µm`/`in` unit-bound in `#applyDisplayUnit` with `0.000 µm` round-trip parity!)
     5. `cam-wh-probe-dialect` — Probing / pickup target (`Haas NGC Renishaw WIPS (.nc)`, `PathPilot / LinuxCNC G38.2 (.ngc)`, `Bridgeport Series I Manual Edge-Finder DRO (.md)`)
     6. `cam-wh-probe-cycle` — Probing / pickup cycle (`Single Surface Z`, `Corner XY Pickup`, `Web / Pocket Center`, `Bore / Boss Center`, `3-Point Bore / Boss`)
     7. `cam-wh-probe-tip-mm` — Probe ruby stylus Ø or Bridgeport edge-finder tip Ø (`mm`/`µm`/`in` unit-bound!)
     8. `cam-wh-emit-probe-btn` — Emits Haas Renishaw `G65`, LinuxCNC `G38.2`, or Bridgeport `0`-G-code DRO pickup sheet via `cb.onPostProcess(...)`, populating live status badge `cam-wh-status` & scrollable preview `cam-wh-preview` (`<pre hidden>`) + enabling `Download` via existing `cb.onDownloadPost()`!
   - **Zero-Drift Proof Across ALL `26 / 26` Historical Golden Dirs (`01`–`26`):**
     - `12-01`, `21-*`, `24-*`: default strategy `'2d-contour'` -> `cam-workholding-controls.hidden = true` (`display: none`) -> **`0.0000%` drift!**
     - `13-*`: selects `'3d-parallel'` -> `cam-workholding-controls.hidden = true` (`display: none`) -> **`0.0000%` drift!**
     - `12-02`, `12-03`, `12-04`, and all other 22 scripts (`01`–`11`, `14`–`20`, `22`, `23`, `25`, `26`): untouched -> **`0.0000%` drift!**
   - **`OR-14` Live-DOM E2E Sync (`packages/app/e2e/hover-help.spec.ts:210-220`):** Inside `ctab === 'cam-tab-toolpaths'`, after checking turning/mill-turn, select `'workholding-and-probing'` on `cam-strategy-select`, `await expect(page.getByTestId('cam-workholding-controls')).toBeVisible()`, `await check('panel:cam-tab-toolpaths:workholding')`, and restore `'2d-contour'` (`await expect(page.getByTestId('cam-workholding-controls')).toBeHidden()`)!
   - **Playwright E2E (`54 -> 55`, `packages/app/e2e/w24-workholding-and-probing.spec.ts`, `<= 25 s`):** Opens `CAM Workbench`, selects `'workholding-and-probing'`, verifies `cam-workholding-controls` unhides, runs Soft Jaws + Op10->Op20 X-Flip `G54/G55` on Haas Mini Mill, verifies `mm -> in -> um -> mm` `0.000 µm` parity on `cam-wh-jaw-step-mm` & `cam-wh-probe-tip-mm`, emits & verifies Haas NGC Renishaw `G65 P9832/P9814/P9833` (7/7 PASS, `M05`, `0` `M03`), switches to PathPilot `G38.2` + `G10 L20`, switches to Bridgeport Series I `0.200 in` (`5.08 mm`) edge-finder DRO pickup sheet verifying strictly `0` G/M tokens, verifies `OR-14` hover card on `cam-wh-fixture-kind`, and verifies `E-01` offline SW under `COOP`/`COEP`.
   - **Layer 2 Script `27` (`packages/app/handson/scripts/27-w24-workholding-and-probing.handson.ts`, `4` steps `27-01..27-04`, `115 -> 119`, `4/4 PROVED_FAIL`, `0` hooks):**
     - `27-01`: Open `CAM Workbench` -> select `Multi-Setup Workholding & Probing` -> select `Soft Jaws`, `Haas Mini Mill`, `Op10 -> Op20 X-Flip 180° (G54/G55)` -> click `Generate Toolpath` -> verify `G54/G55` 2-setup plan, `det(R)=+1`, envelope PASS, `0` collisions, and live fixture keep-out wireframe overlay (`WebGL: OK (0)`).
     - `27-02`: Emit Haas NGC Renishaw WIPS `bore-boss-center` (`G65 P9832/P9814/P9833`) -> verify `7/7` back-plot PASS (`M05`, `0` `M03`), then verify `mm -> in -> um -> mm` `0.000 µm` unit parity on `cam-wh-jaw-step-mm` & `cam-wh-probe-tip-mm`.
     - `27-03`: Switch to `Bridgeport Series I DRO` + `Bridgeport Series I Manual Edge-Finder DRO (.md)` (`0.200 in` = `5.080 mm` edge finder) + `Corner XY Pickup` -> click `Emit Probe / Pickup Routine` -> verify dual `mm`/`in` Op10->Op20 flip-datum pickup sheet with `data-forbidden-tokens="0"` (`OR-04`!).
     - `27-04`: Switch `cam-strategy-select` back to `2d-contour` (verifying `cam-workholding-controls` hides cleanly), click `Clear Overlay`, and close `CamPanel` (`WebGL: OK (0)`).

---

## 4. Standards, Governing Equations, `Q-01` Ratchet & Shards, `Q-04` Split & `OR-18` Sync

### 4.1 Governing Workholding & Probing Equations (`EQ-CAM-012` & `EQ-CAM-013`)

1. **Multi-Setup Workholding `SE(3)` Flip-Op Datum Transfer, Soft-Jaw Z-Stackup & Keep-Out Envelopes (`EQ-CAM-012`):**
   - **Right-Handed `SE(3)` Proper Rigid Transform (`Op10 -> Op20`, $\det(R) \equiv +1$ — strictly forbidding improper reflections $\det = -1$!):**
     $$\mathbf{p}_{\text{Op20}} = R_{\text{flip}}\,\mathbf{p}_{\text{Op10}} + \mathbf{t}_{\text{flip}}, \qquad R_{\text{flip}}^T R_{\text{flip}} = I_3, \qquad \det(R_{\text{flip}}) = +1$$
     $$R_x(\pi) = \operatorname{diag}(1, -1, -1), \qquad R_y(\pi) = \operatorname{diag}(-1, 1, -1), \qquad R_x(\alpha) = \begin{bmatrix} 1 & 0 & 0 \\ 0 & \cos\alpha & -\sin\alpha \\ 0 & \sin\alpha & \cos\alpha \end{bmatrix}$$
     Exact inverse round-trip $\mathbf{p}_{\text{Op10}} = R_{\text{flip}}^T(\mathbf{p}_{\text{Op20}} - \mathbf{t}_{\text{flip}})$ holds within **`<= 1e-12 mm`**.
   - **Soft-Jaw Step / Parallel Z-Stackup & Grip Safety:**
     $$Z_{\text{partBottom}} = Z_{\text{viseBed}} + h_{\text{seat}}, \qquad h_{\text{grip}} = Z_{\text{jawTop}} - Z_{\text{partBottom}}, \qquad Z_{\text{clear}} \ge \max(Z_{\text{partTop}}, Z_{\text{fixtureMax}}) + m_{\text{retract}}$$
     Sufficient clamping grip requires $h_{\text{grip}} \ge \min(3.0\text{ mm},\; 0.25\,H_{\text{stock}})$; jaw strike hazard flags whenever $Z_{\text{cutMin}} < Z_{\text{jawTop}} + 1.0\text{ mm}$ within the jaw XY envelope.
   - **Shop Machine Envelope Bounds (`OWNER-INPUTS.md` §2):**
     $$\Delta X_{\text{asm}} \le X_{\text{travel}},\quad \Delta Y_{\text{asm}} \le Y_{\text{travel}},\quad \Delta Z_{\text{asm}} \le Z_{\text{travel}}$$
     evaluated against Bridgeport Series I (`762 × 305 × 406 mm`), Haas Mini Mill (`406 × 356 × 381 mm`), and Tormach 1100MX (`457 × 279 × 413 mm`).

2. **CNC Touch-Probing (`G65 P9832..P9833` / `G38.2` + `G10 L20`) & Bridgeport Manual Edge-Finder Pickup Law (`EQ-CAM-013`):**
   - **WCS Register Bijection:** `G54..G59` $\leftrightarrow$ $p \in \{1..6\}$ (Haas Renishaw `S1..S6`, LinuxCNC `G10 L20 P1..P6`).
   - **Signed Stylus / Edge-Finder Half-Tip Compensation Law ($R_{\text{tip}} = D_{\text{tip}}/2$):**
     For an approach along axis unit sign $s \in \{+1, -1\}$ onto nominal datum surface $x_{\text{nom}}$:
     $$x_{\text{center}} = x_{\text{nom}} - s \cdot R_{\text{tip}}, \qquad x_{\text{in}} = \frac{x_{\text{mm}}}{25.4}$$
     For symmetric opposite touches ($x_+, x_-$ on a web/pocket/bore/boss), the midpoint cancels $R_{\text{tip}}$ identically:
     $$x_c = \frac{x_+ + x_-}{2} = \frac{(x_{\text{wall}+} - R_{\text{tip}}) + (x_{\text{wall}-} + R_{\text{tip}})}{2}$$
   - **Exact Analytic 3-Point Bore / Boss Circumcenter (`P9823` / `G38.2`):**
     Given 3 non-collinear stylus-center contact points $P_1(x_1,y_1), P_2(x_2,y_2), P_3(x_3,y_3)$ with $D = 2\bigl(x_1(y_2 - y_3) + x_2(y_3 - y_1) + x_3(y_1 - y_2)\bigr)$ ($|D| > 10^{-9}\text{ mm}^2$):
     $$x_c = \frac{(x_1^2+y_1^2)(y_2-y_3) + (x_2^2+y_2^2)(y_3-y_1) + (x_3^2+y_3^2)(y_1-y_2)}{D}, \qquad y_c = \frac{(x_1^2+y_1^2)(x_3-x_2) + (x_2^2+y_2^2)(x_1-x_3) + (x_3^2+y_3^2)(x_2-x_1)}{D}$$
     $$R_c = \|P_1 - (x_c, y_c)\|_2, \qquad D_{\text{bore}} = 2(R_c + R_{\text{tip}}), \qquad D_{\text{boss}} = 2(R_c - R_{\text{tip}})$$
   - **Hard Safety Interlocks:**
     - **CNC Spindle-Off Interlock:** Strictly `0` `M03`/`M04`/`M3`/`M4` tokens and explicit `M05` prior to probing; balanced `G65 P9832` / `G65 P9833` on Haas; protected `G65 P9810` or bounded feed on all moves below `Z_clear`.
     - **Bridgeport `OR-04` Zero-G-Code Interlock:** `findForbiddenCncCodeTokens(droMarkdown).length === 0` strictly!

---

### 4.2 `Q-01` Variance-Safe Upward Floor Ratchet & `101 -> 103`-Shard Pure-TS Fleet Plan

#### A. Exact 6-Package Mutant Math from Live 2-vCPU CI Run [`48532861364`](https://github.com/dwaynechristopher73/sjcad/actions/runs/48532861364) (`2026-12-10-3c67e37-summary.json`)

Every number below is computed directly from `/tmp/sjcad-w24-plan/docs/benchmarks/mutation/2026-12-10-3c67e37-summary.json` (`101/101` PASS on attempt 1, **max shard `28.42 min <= 38.0 min`**, `94,228` mutants, `0` `RuntimeError`s, **combined `50.66%`**):

| Package | `v1.12.0` Floor | `killed` | `timeout` (`TO`) | `survived` | `noCov` | `denom` (`det`) | Live Score (`3c67e37`) | Wave 24 Floor | Exact Margin (`muts` / `pp`) | `Margin / TO` | `killed`-only | **Wave 24 Verdict *(Final Lock: `@hamilton` `A20`)*** |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: | :---: | :---: | ---: | :---: | :---: | :--- |
| **`@sjcad/kernel`** | `60%` | `8,676` | `360` | `4,702` | `1,168` | `14,906` (`9,036`) | `60.62%` | `60%` | `+92.40` (`+0.62 pp`) | `0.257×` | `58.20%` | **HOLD `60%`** (`61%` fails at `-56.66` muts) |
| **`@sjcad/interchange`** | `50%` | `9,259` | `306` | `7,687` | `1,264` | `18,516` (`9,565`) | `51.66%` | `50%` | `+307.00` (`+1.66 pp`) | `1.003×` | `50.01%` | **HOLD `50%`** (`51%` drops to `0.398×` TO) |
| **`@sjcad/leather`** | `40%` | `6,562` | `267` | `7,271` | `1,459` | `15,559` (`6,829`) | **`43.89%`** (`+2.81 pp`!) | **`42%` (`+2 pp`)** | **`+294.22` (`+1.89 pp`)** | **`1.1019×` SAFE!** | **`42.17% > 42%`** | **UNCONDITIONAL RATCHET `40% -> 42%` (`+2 pp`!)** — clears BOTH `>= 1.00×` TO (`1.1019×`) AND deterministic `killed`-only `42.1749% > 42.00%` (`43%` fails at `0.519×` TO)! |
| **`@sjcad/horology`** | `41%` | `565` | `1` | `385` | `371` | `1,322` (`566`) | `42.81%` | `41%` | `+23.98` (`+1.81 pp`) | `23.98×` | `42.74%` | **HOLD `41%`** (`42%` leaves thin `+10.76` muts / `+0.81 pp`) |
| **`@sjcad/assembly`** | `61%` | `2,732` | `128` | `1,272` | `442` | `4,574` (`2,860`) | `62.53%` | `61%` | `+69.86` (`+1.53 pp`) | `0.546×` | `59.73%` | **HOLD `61%`** (`62%` drops to `0.188×` TO) |
| **`@sjcad/cam`** | `42%` | `6,430` | `160` | `5,697` | `2,806` | `15,093` (`6,590`) | `43.66%` | `42%` | `+250.94` (`+1.66 pp`) | `1.568×` | `42.60%` | **HOLD `42%`** (`43%` is `0.625× < 1.00×` TO). Wave 24's 2 new pure-TS CAM shards lift toward **`~46.0%–46.8%`** -> ratchet `42% -> 43%` (or `44%`) in Wave 25! |
| **Combined (`6` Pkgs)** | `6/6` | **`34,224`** | **`1,222`** | **`27,014`** | **`7,510`** | **`69,970`** (`35,446`) | **`50.66%`** | **`60 / 50 / 42 / 41 / 61 / 42`** | `0` `RuntimeError`s | **`>= 1.10×` on raised pkg** | **`48.91%`** | **LOCKED WAVE 24 FLOOR VECTOR: `60 / 50 / 42 / 41 / 61 / 42`** |

#### B. Pure-TS `Q-01` Fleet Expansion (`101 -> 103` Shards, `115 -> 117` Pure Modules, `0` New `@anchor` Splits!)

| Stage | Shard Addition | Exact `mutate` Pattern (`.github/workflows/mutation.yml`) | Est. LOC | Projected 2-vCPU CI *(Unverified — needs spike)* |
| :--- | :--- | :--- | :---: | :---: |
| **Phase 24A Track A** | `101 -> 101` (`@sjcad/leather 40% -> 42%` ratchet + `Q-04` `8 -> 9` split) | Unchanged (`max shard 28.42 min <= 38.0 min` verified in `48532861364`) | — | **`<= 28.42 min`** |
| **Phase 24B Track C (`101 -> 103`)** | 1. Add **`cam-workholding-setups`** (`@sjcad/cam`, `20 -> 21` shards, `19 -> 20` pure modules)<br>2. Add **`cam-probing-pickup`** (`@sjcad/cam`, `21 -> 22` shards, `20 -> 21` pure modules) | • **`cam-workholding-setups`**: `src/workholding/multi-setup-workholding.ts`<br>• **`cam-probing-pickup`**: `src/workholding/probing-and-pickup.ts` | `<= 620 LOC`<br>`<= 620 LOC` | **`~7–14 min`**<br>**`~7–14 min`** |

#### C. Exact Line-Verified Synchronization Map Across Stryker / CI / Group Q Files (Audited Directly on `/tmp/sjcad-w24-plan`)

1. **`packages/leather/stryker.config.json`** (`L55`, Phase 24A Track A): `thresholds.break: 40 -> 42`.
2. **`packages/cam/vitest.stryker.config.ts`** (`L11-22`, Phase 24A Track B — Exclusive!): append `'tests/workholding/multi-setup-workholding.test.ts'` and `'tests/workholding/probing-and-pickup.test.ts'` to the explicit `include` array!
3. **`packages/cam/stryker.config.json`** (`L38`, Phase 24B Track C): append `"src/workholding/multi-setup-workholding.ts"` and `"src/workholding/probing-and-pickup.ts"` to `mutate` (`19 -> 21`, holding `thresholds.break: 42`).
4. **`.github/workflows/mutation.yml`** (Phase 24B Track C):
   - `L1`: `101-Shard -> 103-Shard`; `L12`: `all 101 -> 103 parallel shards`; `L654`: `Merge 101 -> 103 Shards & Enforce Package Thresholds`.
   - After `L545` (`cam-millturn-post-backplot`): insert **`cam-workholding-setups`** (`pkg: cam`, `workspace: '@sjcad/cam'`, `multi_shard: true`, `mutate: 'src/workholding/multi-setup-workholding.ts'`) and **`cam-probing-pickup`** (`pkg: cam`, `workspace: '@sjcad/cam'`, `multi_shard: true`, `mutate: 'src/workholding/probing-and-pickup.ts'`).
5. **`scripts/run-mutation-summary.mjs`** (Phase 24B Track C):
   - `L13`: `101 -> 103 CI shards` (`ADR 036`).
   - `L159-160` (`cam.shards`): append `'cam-workholding-setups'` and `'cam-probing-pickup'` (`20 -> 22`).
6. **`packages/kernel/tests/w11-group-q-tools.test.ts`**:
   - **Phase 24A Track A:** `L337` (`LINT_GROUPS` `toHaveLength(8) -> toHaveLength(9)`), `L343` (`8 -> 9 LINT_GROUPS`), `L521` (`leather: 40 -> 42`), and append `@sjcad/leather` CLI negative control right after `L1480` (`41` killed / `59` survived in `src/stitch-line.ts` -> `expect(lowLeatherCli.status).toBe(1)` & `expect(lowLeatherCli.stderr).toContain('thresholds.break 42.00%')`!).
   - **Phase 24B Track C:** `L515-516` (`101 -> 103`), `L612` (`totalPureModules: 98 -> 100`), `L721` (insert `'cam-workholding-setups'`, `'cam-probing-pickup'` right after `'cam-millturn-post-backplot'`), `L723/734/741/1486/1549` (`101 -> 103`, `buildComplete101ShardInputs -> buildComplete103ShardInputs` at `L1492`), `L904` (`totalMutatedFiles: 115 -> 117`), `L905` (`splitFileCount: 18` unchanged!), preserving Track A's `lockedFloors.leather: 42` and `LINT_GROUPS` `9`!

---

### 4.3 `Q-04` ESLint `8 -> 9` Parallel Group Split Specification (`scripts/run-lint.mjs`)

Verified directly inside `/tmp/sjcad-w24-plan/scripts/run-lint.mjs:42-50`:
- Replace `LINT_GROUPS[4]` (`domain-horology-asm-cam`, `10,653 ms` #1 slowest at `v1.12.0` and growing `+4` CAM files in Wave 24!) with two disjoint groups:
  ```js
  Object.freeze({
    id: 'domain-horology-asm',
    args: Object.freeze(['packages/horology', 'packages/assembly', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'domain-cam',
    args: Object.freeze(['packages/cam', '--max-warnings=0']),
  }),
  ```
- **CI PSS Guard Already Built In (`scripts/run-lint.mjs:134`):** `Math.min(LINT_GROUPS.length, Math.max(4, availableParallelism()))` caps 2-vCPU CI concurrency at `4` simultaneous workers -> **zero increase in peak 2-vCPU CI PSS (`~4.15 GB << 5.5 GB`)**, while desktop (`16c/32t`) eliminates the `#1` growing straggler cleanly!
- **Mandatory Step 0 Check in Track A:** Run uncontended desktop `runParallelLint()` before and after splitting, confirming `< 10.8 s` warm target / `< 11.8 s` hard cap, `0` warnings, and `100%` file-walk parity (`w11-group-q-tools.test.ts:337,343`).

---

### 4.4 `OR-18` Platform & Science Manual Sync (`71 -> 73` `EQ-*`, `"1.12.0" -> "1.13.0"`, `22 -> 23` Audit Tests, `+0 B` `P-18`)

Verified directly inside `/tmp/sjcad-w24-plan/docs/manual/formula-registry.json` (`platformVersion: "1.12.0"`, `71` formulas, **highest `EQ-CAM-*` = `EQ-CAM-011`** at `L2077`) and `/tmp/sjcad-w24-plan/packages/app/tests/manual-science-audit.test.ts` (`L308` `'1.12.0'`, `L311` `71`, `22` `it(...)` tests):

- **Version Bump (`docs/manual/formula-registry.json:3`):** `"1.12.0" -> "1.13.0"`, `formulas.length: 71 -> 73`.
- **2 Collision-Free New Registry Entries:**
  1. **`EQ-CAM-012`** — *Multi-Setup Workholding, Proper `SE(3)` `Op10 -> Op20` Flip-Op Datum Transfer (`G54..G59`), Soft-Jaw/Parallel Z-Stackup & Fixture Keep-Out Envelope Verification (`C-08` / `K-08`)*:
     - Chapter: `docs/manual/07-cam-toolpaths-simulation-and-posts.md` (`domain: "cam"`, `provenance: "exact-analytical"`)
     - Formula: `p_Op20 = R_flip * p_Op10 + t_flip (R^T R = I_3, det(R) = +1); R_x(pi) = diag(1,-1,-1); R_y(pi) = diag(-1,1,-1); Z_partBottom = Z_viseBed + h_seat; h_grip = Z_jawTop - Z_partBottom >= min(3.0, 0.25*H_stock); Z_clear >= max(Z_partTop, Z_fixtureMax) + m_retract`
     - Source files: `packages/cam/src/workholding/multi-setup-workholding.ts`
     - Exported symbols: `WORKHOLDING_MACHINE_ENVELOPES`, `KURT_D688_VISE_DEFAULTS_MM`, `buildProperRotationX`, `buildProperRotationY`, `validateSe3Transform`, `applySe3Point`, `invertSe3Transform`, `computeFlipOpSe3Transform`, `buildFixtureKeepOutBoxes`, `checkToolEnvelopeAgainstKeepOuts`, `buildMultiSetupWorkholdingPlan`
     - Verification tests: `packages/cam/tests/workholding/multi-setup-workholding.test.ts`, `packages/app/tests/manual-science-audit.test.ts`
     - Benchmark IDs: `["C-08", "K-08"]`
  2. **`EQ-CAM-013`** — *CNC Touch-Probing (`G65 P9832..P9833` Haas Renishaw WIPS & `G38.2` + `G10 L20 P1..P6` LinuxCNC/PathPilot), Analytic 3-Point Bore Circumcenter & Bridgeport Series I `OR-04` Edge-Finder Pickup Law (`C-07` / `K-08`)*:
     - Chapter: `docs/manual/07-cam-toolpaths-simulation-and-posts.md` (`domain: "cam"`, `provenance: "normative"`)
     - Formula: `G54..G59 <-> S1..S6 / P1..P6; x_center = x_nom - s * (D_tip/2); D_bore = 2*(R_circum + R_tip), D_boss = 2*(R_circum - R_tip); CNC spindle M05 strictly (0 M03/M04); Bridgeport DRO findForbiddenCncCodeTokens(md) === 0`
     - Source files: `packages/cam/src/workholding/probing-and-pickup.ts`
     - Exported symbols: `wcsOffsetToRegisterIndex`, `computeStylusCompensatedCoordMm`, `solveThreePointCircleCenter`, `emitHaasRenishawProbeRoutine`, `emitLinuxCncG38ProbeRoutine`, `emitBridgeportEdgeFinderDroSheet`, `verifyProbeRoutineBackPlot`, `generateWorkholdingProbeRoutine`
     - Verification tests: `packages/cam/tests/workholding/probing-and-pickup.test.ts`, `packages/app/tests/manual-science-audit.test.ts`
     - Benchmark IDs: `["C-07", "K-08"]`
- **Manual Chapters Updated:** `docs/manual/README.md`, `01-platform-architecture-and-precision.md`, `06-interchange-and-physical-manufacturing.md`, `07-cam-toolpaths-simulation-and-posts.md`, `08-calibration-accuracy-audit-and-diagnostics.md` (zero CDN links; deterministic offline `dist/manual.html`, `+0 B` `P-18`).
- **Executable Audit (`packages/app/tests/manual-science-audit.test.ts`):** Update `L308` (`'1.12.0' -> '1.13.0'`), `L311` (`71 -> 73`), and append **Test `23 / 23`** (`EQ-CAM-012` & `EQ-CAM-013`) proving `SE(3)` `det(R) === +1` & round-trip `<= 1e-12 mm`, fixture keep-out collision detection, 3-point bore circumcenter `<= 1e-9 mm`, Haas Renishaw `7/7` back-plot PASS + `M03` tamper rejection, PathPilot `G38.2` + `G10 L20` exact $\pm R_{\text{tip}}$ sign law, Bridgeport `OR-04` strictly `0` G/M tokens, and `K-08` `3×` byte-identical outputs!

---

## 5. Golden Verification Strategy

Every claim is verified deterministically with zero weakened tolerances:

| Verification Gate | Exact Analytical / Physical Test Case | Pass Tolerance / Invariant |
| :--- | :--- | :--- |
| **1. `SE(3)` `Op10 -> Op20` Flip-Op Datum Transfer (`EQ-CAM-012`)** | Asymmetric billet `100 × 60 × 25 mm` (`Op10` `G54`) with off-center datum bore at `(22, 18, 25)` under `flip-x-180-g55`, `flip-y-180-g55`, and `rotary-a90-g55-g57` (`A = 0°, 90°, 180°, 270°`) | **`det(R) === +1` (`|det(R) - 1| <= 1e-12`)**, `||R^T R - I_3||_max <= 1e-12`, forward-then-inverse round-trip **`<= 1e-12 mm`**, `flip-x-180` preserves `X` identically (`<= 1e-12 mm`), `flip-y-180` preserves `Y` identically, reflection matrix (`det = -1`) strictly rejected with `CamValidationError('INVALID_WCS_FRAME')`! |
| **2. All 5 Workholding Fixtures, Z-Stackup & Machine Envelopes (`EQ-CAM-012`, `C-08`)** | Build plans for `kurt-d688-vise`, `soft-jaws`, `step-clamps`, `modular-fixture-plate`, and `rotary-tombstone-4ax`; test (a) valid clearance & grip, (b) jaw-strike `minPlannedCutZ < jawTop + 1.0`, (c) insufficient grip `h_grip = 1.5 mm`, (d) `500 mm` X-part on Haas Mini Mill (`406 mm` travel) vs Bridgeport (`762 mm` travel) | (a) `collisions.length === 0`, `passed === true`; (b) exact `penetrationMm > 0` collision event on `kurt-d688-fixed-jaw`/`soft-jaw-*`; (c) `hasSufficientGrip === false`; (d) `fitsMachineEnvelope === false` on Haas Mini Mill and `true` on Bridgeport Series I! |
| **3. Haas NGC Renishaw WIPS `G65 P9832..P9833` & Tamper Traps (`EQ-CAM-013`, `C-07`)** | Emit all 5 probe cycles (`single-surface-z`, `corner-xy-pickup`, `web-pocket-center`, `bore-boss-center`, `three-point-bore`) across `G54..G59` (`S1..S6`) in both `mm` (`G21`) and `in` (`G20`); tamper outputs by injecting (a) `M03 S1000`, (b) deleting `G65 P9833`, (c) replacing `G65 P9810` plunge with `G00 Z-5` | Clean outputs pass **`7/7` safety interlocks** with `0` errors; every tampered variant **strictly FAILS `verifyProbeRoutineBackPlot`** on its exact safety flag (`hasSpindleStoppedForProbe`, `hasBalancedProbeOnOff`, `hasProtectedPositioning`)! |
| **4. PathPilot/LinuxCNC `G38.2` + `G10 L20` & 3-Point Bore Circumcenter (`EQ-CAM-013`)** | Emit `G38.2` + `G10 L20 P2` (`G55`) with `Ø6.000 mm` ruby stylus (`R_tip = 3.000 mm`); solve 3-point bore at `center = (35.25, -18.50)`, `D_bore = 24.000 mm` probed at `(15°, 130°, 255°)` + collinear negative control `(0°, 180°, 360°)` | Signed `+X` approach sets `X_nom - 3.0000`, `-X` approach sets `X_nom + 3.0000` (`<= 1e-12 mm`); 3-point circumcenter matches `(35.25, -18.50)` and `D_bore = 24.000 mm` within **`<= 1e-9 mm`**; collinear 3-point input strictly throws `CamValidationError`! |
| **5. Bridgeport Series I `OR-04` Edge-Finder Pickup & Flip-Datum DRO Card (`EQ-CAM-013`, `OR-04`, `K-08`)** | Emit Bridgeport DRO sheet for `0.200 in` (`5.080 mm`) and `Ø10.000 mm` edge finders with `Op10 -> Op20` flip-datum features | **`findForbiddenCncCodeTokens(output.code)` strictly `[]` (`0` G/M tokens!)**; exact `±2.540 mm` (`±0.1000 in`) & `±5.000 mm` (`±0.1969 in`) half-tip offset sign law; `0.000 µm` `mm <-> in <-> µm` unit parity; `K-08` `3×` SHA-256 byte-identical across all 3 dialects! |
| **6. `Q-01`, `Q-02`, `Q-04`, `P-18`, `OR-14`, `OR-18`, E2E & Layer 2** | Local Stryker on `cam-workholding-setups` & `cam-probing-pickup`; `test:coverage`; `npm run lint` (`9` groups); `check-bundle-size.mjs`; `manual:audit` (`23/23`); E2E (`55/55`); Layer 2 (`01`–`27`) | Local Stryker **`>= 75%`** (`0` `RuntimeError`s); V8 lines **`>= 92%`** on new pure modules; `Q-04 < 11.8 s` (`0` warnings, `9` groups); `+0 B` WASM (`4,633,543 B`), `P-18 <=` Hamilton's binding cap; `OR-14` `716` entries + `33` prefixes (`100%`, `0` orphans, `0` `M*` jargon); Layer 2 **`119/119 PASS`**, Script `27` **`4/4 PROVED_FAIL`** (`0` hooks), **`0.0000%` drift on ALL `26 / 26` historical golden dirs (`01`–`26`)!** |

---

## 6. Risks, Empirical Anti-Defect Register, Stage-0A-Agnostic Track Decomposition & Proposed `ADR 036` Outline

### 6.1 Risks, Honest Unknowns (`Unverified — needs spike`) & Direct-Disk Anti-Defect Catches

1. **`P-18` Br11 JS Landing & Stage 0A Ruling (`Unverified — needs spike`):** Entering at `489,472 B` (**only `528 B` below `490,000 B` Target**; `10,528 B` reserve vs `500,000 B`), Option C projects **`~+3.2–5.0 KB` gross Br11 JS** (`~492.7–494.5 KB` without Stage 0A). Hamilton's `A20` owns the binding **`MANDATORY STAGE 0A REQUIRED`** (expected, reclaiming `~6–9 KB` upfront to `<= 482–484 KB`!) vs **`NO STAGE 0A REQUIRED`** ruling, while locking **`NO STAGE 0B REQUIRED`** (`occt-wasm@5.18.6-sjcad.3` FROZEN `+0 B`). Track A, Track B, and Track C require zero structural changes under either Stage 0A ruling.
2. **Extended Haas NGC `G154 P1..P99` Renishaw `S` Parameter Syntax (`Unverified — needs spike`):** Standard `G54..G59 -> S1..S6` is universal across all Haas NGC Inspection Plus builds and is locked in Wave 24; extended `G154 P1..P99` (`S154.01..S154.99` on NGC WIPS vs legacy `S101..S199` on Classic Haas) depends on owner's physical controller firmware (`TODO-OWNER`) and is explicitly deferred until physical machine delivery (`OR-08`).
3. **Exact 2-vCPU CI Runtime of New Shards (`cam-workholding-setups`, `cam-probing-pickup`) (`Unverified — needs spike`):** Projected `~7–14 min` each (well below `38.0 min`, `0` new `@anchor` splits).
4. **Exact Desktop `Q-04` Wall-Clock & CI PSS After `8 -> 9` Split (`Unverified — needs spike`):** Projected `~10.3–10.6 s < 10.8 s` desktop and `~4.15 GB << 5.5 GB` CI PSS (capped at `4` concurrent workers via `run-lint.mjs:134`), empirically verified in Track A Step 0 and Hamilton `A20`.
5. **Six Direct-Disk Anti-Defect Catches Verified on `/tmp/sjcad-w24-plan`:**
   - **Catch #1 (`packages/cam/vitest.stryker.config.ts:11-22`):** Unlike `@sjcad/leather` (which uses a glob), `@sjcad/cam`'s Stryker Vitest config uses an **EXPLICIT `include` array**! Track B MUST append `'tests/workholding/multi-setup-workholding.test.ts'` and `'tests/workholding/probing-and-pickup.test.ts'` directly to `packages/cam/vitest.stryker.config.ts:11-22` — otherwise StrykerJS produces `100%` `noCoverage` (`0%` mutation score)!
   - **Catch #2 (`docs/manual/formula-registry.json:2077`):** The highest existing `EQ-CAM-*` ID is **`EQ-CAM-011`** (`EQ-CAM-007` through `EQ-CAM-011` already exist!). Wave 24 MUST use **`EQ-CAM-012`** and **`EQ-CAM-013`** (never `008`/`009`!).
   - **Catch #3 (`packages/app/tests/w8-ui.test.ts:52`, `w18-turning-cam.test.ts:44`, `w12-stage0-catalog-hydration.test.ts:565`):** `w8-ui.test.ts:52` and `w18-turning-cam.test.ts:44` assert exact 5-element equality on `CAM_STRATEGY_OPTIONS`, while `w12-stage0-catalog-hydration.test.ts:565` asserts `pack.uiSelectOptions['cam-strategy-select']` equals `CAM_STRATEGY_OPTIONS`. Track C MUST update `CAM_STRATEGY_OPTIONS` (`cam-panel.ts:70`), `shop-catalogs-v1.json::uiSelectOptions['cam-strategy-select']`, AND relax/update `w8-ui.test.ts:52` & `w18-turning-cam.test.ts:44` cleanly!
   - **Catch #4 (`packages/app/tests/w23-leather-specialty-construction.test.ts:127`):** Line `127` locks `expect(entryKeys).toHaveLength(708)`. Track C MUST relax `L127` to `expect(entryKeys.length).toBeGreaterThanOrEqual(708)` while `w24-workholding-and-probing.test.ts` locks exact **`716` entries / `33` prefixes**, lexicographic order, `0` orphans, `0` `M*` jargon, and `52 -> 52` `WorkerRequest` count!
   - **Catch #5 (`packages/interchange/src/3d/setup-sheet.ts:36,249`):** `BRIDGEPORT_SERIES_I_TRAVEL_MM` and `findForbiddenCncCodeTokens` ALREADY exist in `@sjcad/interchange` (which `@sjcad/cam` already depends on!). Import and compose them directly — zero duplication, zero `TS2308` collisions!
   - **Catch #6 (`packages/cam/src/posts/dialects.ts:133` & `packages/app/src/main.ts:2781-2830`):** Preserve Hamilton's strict init-deref ban on `DIALECT_DESCRIPTORS` (never strip in `knowledge-pack-vite-plugin.ts`), and leave `packages/app/src/main.ts` 100% untouched (`0` edits, `0` bytes!) because `CamPanelCallbacks` already routes `onGenerateToolpath`, `onPostProcess`, `onDownloadPost`, and `onClearOverlay`!

### 6.2 Stage-0A-Agnostic Disjoint Wave 24 Track Decomposition (`[Stage 0A per A20]` -> `Phase 24A [Track A ∩ Track B = ∅]` -> `Phase 24B [Track C]` -> `Stage Close`)

**Zero Cross-Track Collisions Proven (`Track A ∩ Track B = ∅`, ZERO shared files, ZERO `TS2305` cross-package compile hazards!):**

| Phase / Track | Branch | Strict Exclusive Writable Allowlist | Key Deliverable & Exit Gate |
| :--- | :--- | :--- | :--- |
| *(Mandatory if Hamilton `A20` locks `MANDATORY STAGE 0A`)* **Stage 0A** (`W24-STAGE0A-P18-RECLAMATION`) | `chore/wave-24-seam-prep` | Strictly zero-behavior-change `P-18` targets locked by Hamilton `A20` + `docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-stage-0a.md` | Restores Hamilton's Stage 0A `P-18` target (`<= 482–484 KB`), `+0 B` WASM, `26/26` historical golden dirs untouched |
| **Phase 24A — Track A** (`W24-Q01-RATCHET-AND-Q04-SPLIT`) | `feat/wave-24-track-a` | `packages/leather/stryker.config.json`, `scripts/run-lint.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-track-a.md` | Unconditionally ratchets `@sjcad/leather 40% -> 42%` (`60/50/42/41/61/42`) + CLI negative control (`41/59` -> `'thresholds.break 42.00%'`); splits `LINT_GROUPS 8 -> 9` (`domain-horology-asm` + `domain-cam`, subject to Hamilton `A20`); desktop cached corpora zero-regression (`X-03`/`F-02`/`X-05`, `P-13 = 0`); `+0 B` App JS, `+0 B` WASM |
| **Phase 24A — Track B** (`W24-HEADLESS-WORKHOLDING-AND-PROBING`) | `feat/wave-24-track-b` | **Strictly 5 NEW code/test files + 1 exclusive Stryker Vitest config:** `packages/cam/src/workholding/{multi-setup-workholding,probing-and-pickup,index}.ts`, `packages/cam/tests/workholding/{multi-setup-workholding,probing-and-pickup}.test.ts`, `packages/cam/vitest.stryker.config.ts`, plus `docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-track-b.md` *(NEVER touches `packages/cam/src/index.ts`, `packages/cam/stryker.config.json`, `run-lint.mjs`, or `w11-group-q-tools.test.ts`!)* | Complete pure-TS Multi-Setup Workholding Engine (`EQ-CAM-012`) & 3-Dialect Probing / Bridgeport DRO Engine (`EQ-CAM-013`); `<= 1e-12 mm` `SE(3)` & `<= 1e-9 mm` 3-pt bore checks, `7/7` safety interlocks + tamper traps, `0` Bridgeport G/M tokens, V8 `>= 92%` lines, local Stryker `>= 75%` (`0` `RuntimeError`s), `+0 B` App JS (unbarreled), `+0 B` WASM |
| **Phase 24B — Track C** (`W24-APP-INTEGRATION-AND-V1-13`, Sole Integrator w/ `24B-a`/`24B-b` 70% Valve) | `feat/wave-24-track-c` | `packages/cam/src/index.ts`, `packages/cam/stryker.config.json`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `packages/app/src/worker/{protocol,cad.worker}.ts`, `packages/app/src/ui/cam-panel.ts`, `packages/app/src/styles.css`, `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json`, `packages/app/tests/{w8-ui,w12-stage0-catalog-hydration,w18-turning-cam,w23-leather-specialty-construction,w24-workholding-and-probing,worker-protocol,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w24-workholding-and-probing}.spec.ts`, `packages/app/handson/scripts/27-w24-workholding-and-probing.handson.ts`, `docs/handson/scripts/27-w24-workholding-and-probing.md`, `docs/handson/goldens/27-w24-workholding-and-probing/**`, `docs/manual/{README,01-*,06-*,07-*,08-*,formula-registry.json}`, `docs/handoffs/sessions/<YYYY-MM-DD>-wave-24-track-c.md` | Wires barrels (`0` `TS2308`), expands `Q-01` `101 -> 103` shards (`117` pure modules, `100` Ph. 2A, `18` split files unchanged), wires `52 -> 52` RPCs (`0` edits to `main.ts` or `viewport/**`, `0` extra WebGL draw calls!), mounts contextual `[hidden]` `cam-workholding-controls` (`0.0000%` drift on `01`–`26`), mandatory 2-pass `shop-catalogs-v1.json` refresh, `OR-14` `708 -> 716` / `33` (`100%`), `OR-18` `71 -> 73` (`EQ-CAM-012`/`EQ-CAM-013`, `"1.13.0"`, `23/23`), E2E `55/55`, Layer 2 Script `27` (`4/4 PROVED_FAIL`, `119/119`, `26/26` historical dirs untouched!), `P-18 <=` Hamilton's cap, `+0 B` WASM |
| **Stage Close** (`chore/wave-24-close` -> `v1.13.0`) | `chore/wave-24-close` | Uniform `1.12.0 -> 1.13.0` `package.json`s + lockfile (`9` files, `+17/-17`), `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/benchmarks/**`, `docs/handoffs/**`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/{INBOX,NEXT-CHAT}.md` | Uncontended desktop `verify`, `Q-02`, live 2-vCPU CI `103/103` `Q-01` (`<= 38.0 min`, `6/6` floors `60/50/42/41/61/42` PASS, `@sjcad/cam` lifted toward `~46.0%–46.8%`!), live 3-OS `E-02`, fresh cached corpora (`X-03`/`F-02`/`X-05`), Layer 2 `119/119` (`01`–`27`), `bench --check-regression` vs `v1.12.0` (`771de02`), Dual `@jay` + `@hamilton` Brief `H20` Sign-Off -> cut annotated tag **`v1.13.0`**! |

*(Recommended Phase 24A merge order: **`Track A -> Track B`** — `0` merge conflicts in either order!)*

### 6.3 Proposed `ADR 036` Outline for Adams (`@adams`)

1. **Decision 1 — `P-18` Headroom Strategy (Hamilton `A20` Binding Stage 0A Reclamation Ruling from `489,472 B` Entry) & Strict `+0 B` WASM Freeze (`NO STAGE 0B REQUIRED`, `occt-wasm@5.18.6-sjcad.3` = `4,633,543 B`, `0` `wasm/**` or `occt-wasm-kernel.ts` Edits).**
2. **Decision 2 — Flagship Shop Vertical: Option C — Multi-Setup Workholding & CNC Probing / Bridgeport Series I Edge-Finder Pickup Cycles (`@sjcad/cam/src/workholding/{multi-setup-workholding,probing-and-pickup}.ts`, Acyclic, `52 -> 52` Unchanged Worker RPCs, `0` Edits to `main.ts`/`viewport/**`, `0` Extra WebGL Draw Calls, Contextual `[hidden]` `cam-workholding-controls` in `CamPanel` Preserving ALL `26/26` Historical Golden Dirs `01`–`26`, `OR-14` `708 -> 716` / `33`, E2E `54 -> 55`, Layer 2 Script `27` `115 -> 119`).**
3. **Decision 3 — Unconditional `Q-01` Upward Ratchet (`@sjcad/leather 40% -> 42%` Locking `60 / 50 / 42 / 41 / 61 / 42` + CLI Negative Control) & `101 -> 103`-Shard Pure-TS Fleet Expansion (`cam-workholding-setups`, `cam-probing-pickup`, `117` Pure Modules, `100` Ph. 2A, `18` Split Files Unchanged, `packages/cam/vitest.stryker.config.ts` Explicit Allowlist Synced).**
4. **Decision 4 — `Q-04` ESLint `8 -> 9` Parallel Group Split (`domain-horology-asm-cam` -> `domain-horology-asm` + `domain-cam`, `w11-group-q-tools.test.ts:337,343` Synced, `availableParallelism()` CI PSS Guard Preserved).**
5. **Decision 5 — `OR-18` Platform & Science Manual Sync (`71 -> 73` `EQ-*`: `EQ-CAM-012`, `EQ-CAM-013`, `"1.12.0" -> "1.13.0"`, `23/23` Audit) & Mandatory Dual `@jay` + `@hamilton` Brief `H20` Per-PR Metrology Veto Gates.**
6. **Decision 6 — Queued Next Wave:** Queue **Option B (Horology Mainspring Torque/Power-Reserve, Balance-Hairspring Isochronism, Poise/Beat-Error Chronometry & Escapement Diagnostic Workbench)** + **`@sjcad/cam 42% -> 43%` (or `44%`)** `Q-01` upward ratchet cleanly for **Wave 25 (`v1.14.0`)**.
