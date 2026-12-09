# R25 — Wave 22 (`v1.11.0`) Research Specification: Option C — Interactive 3D PMI Viewport Annotations & Live `H-04` Tolerance Stack-Up Link (True MBD, `+0 B` WASM, `52 -> 52` Unchanged Worker RPCs, `0` Extra WebGL Draw Calls), Post-Mill-Turn `@sjcad/cam` `Q-01` Upward Ratchet (`36% -> 42%`) & `97 -> 99`-Shard Pure-TS Fleet, `Q-04` `6 -> 7` ESLint Split, and `OR-18` Manual Sync (`67 -> 69` `EQ-*`, `"1.11.0"`)

- **Author:** Benjamin Franklin (`@franklin`), Principal CAD/CAM Researcher
- **Date:** `2026-12-09`
- **Target Release:** **Wave 22 (`v1.11.0`)** — branched cleanly off `origin/main` `813cb9f` (annotated tag **`v1.10.0`**, integrated code commit `ad9f2ad`, release version bump `b03f7d0`, Stage Close `chore/wave-21-close`)
- **Depends On:** [`NORTH-STAR.md`](../architecture/NORTH-STAR.md) *(100% immutable)*, [`OWNER-INPUTS.md`](../architecture/OWNER-INPUTS.md), [`ADR 011`](../decisions/011-competitive-benchmarks-and-parity-gates.md) *(`109/112` measured — all software-solvable gaps closed)*, [`ADR 012`](../decisions/012-multi-team-wave-architecture.md) *(6 headless domain packages, acyclic workspace DAG)*, [`ADR 013`](../decisions/013-test-strength-gates.md), [`ADR 024`](../decisions/024-platform-science-manual-and-calculation-audit.md), [`ADR 031`](../decisions/031-wave-19-v1-8-architecture.md) *(Wave 19 `D-02` Ph. 2 2D GD&T FCFs & Virtual Condition `EQ-INT-012`)*, [`ADR 032`](../decisions/032-wave-20-v1-9-architecture.md) *(Wave 20 `X-04` ISO 10303-242 STEP AP242 Semantic PMI `EQ-INT-014`)*, [`ADR 033`](../decisions/033-wave-21-v1-10-architecture.md) *(§6 queuing Option C as #1 flagship for Wave 22)*, [`A17`](../analysis/A17-wave-21-p18-headroom-and-v1-10-metrology.md) *(§3.2 Option C Traps C-1..C-4)*
- **Coordination Dependency:** Pairs directly with Alexander Hamilton's (`@hamilton`) Wave 22 `P-18` headroom, Stage 0A vs No-Stage-0A decision, GPU/rAF budget, `Q-04`/`Q-01` audit, and binding metrology veto brief (`docs/analysis/A18-*.md`). At `v1.10.0` (`b03f7d0`), **`P-18 = 487,380 B / 500,000 B`** (`12,620 B` reserve across strictly `3` `.js` assets: `cad.worker-DOKf-2lx.js = 327,267 B`, `index-D9UDykbJ.js = 137,240 B`, `occt-wasm-BEzDH1gU.js = 22,873 B`; **`4,633,543 B` WASM** `occt-wasm@5.18.6-sjcad.3` [`166,457 B` below `4.800 MB` watch]; `dist/sw.js = 2,717 B < 5,000 B`). This specification is **100% Stage-0A-agnostic**: whether Hamilton locks a pre-wave Stage 0A `P-18` trim (`W22-R*`) or a No-Stage-0A + conditional standby trim, Phase 22A (`Track A || Track B`) -> Phase 22B (`Track C`) executes identically atop post-Stage-0A (or current) `main`.
- **Immutable Locks Preserved (`100%` Untouched):** `docs/architecture/NORTH-STAR.md`, `scripts/check-bundle-size.mjs` (`500,000 B` JS / `5,000,000 B` WASM static Brotli `q=11`), `packages/app/handson/harness.ts` (`PIXEL_THRESHOLD = 0.15`, `MAX_DIFF_PIXEL_RATIO = 0.005`), `packages/app/pwa-sw-plugin.ts`, `packages/app/three-browser-vite-plugin.ts` (`{ trackRenderInfo?: boolean }`), `packages/app/occt-wasm-vite-plugin.ts`, **all `24 / 24` historical Layer 2 golden directories (`01`–`24`, `0.0000%` drift!)**, **`+0 B` WASM freeze (`occt-wasm@5.18.6-sjcad.3` = `4,633,543 B`, `0` edits to `wasm/**` or `packages/kernel/src/adapter/occt-wasm-kernel.ts`)**, `P-07 <= 475.0 ms` watch / `<= 500.0 ms` hard (`434.167 ms` verified at `v1.10.0`), `P-09 >= 60 FPS`, `P-10 >= 30 FPS`, `P-13 = 0`, `P-17 = 0`, Single-Side Worker Guard (`0` main-thread runtime imports of `@sjcad/{interchange,leather,horology,assembly,cam}`), `0` `.corpus-cache/` files tracked in Git, and `0` PR CI network calls.

---

## 1. Executive Recommendation & Empirical `v1.10.0` Ground-Truth Audit

### 1.1 Verified `v1.10.0` Ground-Truth Baseline (Audited Directly Inside `/tmp/sjcad-w22-plan`)

| Dimension | Verified `v1.10.0` (`813cb9f` / `ad9f2ad` / `b03f7d0`) Ground Truth | Wave 22 Implication |
| :--- | :--- | :--- |
| **Workspace Dependency DAG (`packages/*/package.json`)** | • `@sjcad/kernel` -> `occt-wasm@5.18.6-sjcad.3`<br>• `@sjcad/interchange` -> `@sjcad/kernel`, `clipper2-ts` *(NO dep on `@sjcad/horology`!)*<br>• `@sjcad/assembly` -> `@sjcad/kernel`<br>• `@sjcad/leather` -> `@sjcad/interchange`, `@sjcad/kernel`<br>• `@sjcad/cam` -> `@sjcad/interchange`, `@sjcad/kernel`<br>• **`@sjcad/horology` -> `@sjcad/assembly`, `@sjcad/interchange`, `@sjcad/kernel`**<br>• `@sjcad/app` -> all `6` headless packages + `three` | **Zero-cycle natural split proven on disk:**<br>1. **3D PMI Anchor/Callout IR, Screen Projection & OCCT B-Rep Face Anchor Extraction** live in **`@sjcad/interchange`** (`src/3d/pmi-3d-annotations.ts`, `src/3d/pmi-3d-brep.ts`) right beside `step-ap242-pmi*.ts` and `technical-drawing-gdt.ts`.<br>2. **PMI -> `H-04` Tolerance Stack-Up Link** lives in **`@sjcad/horology`** (`src/pmi-tolerance-link.ts`), importing `StepAp242PmiPayload` / `StepPmiFrameSpec` / `computeGdtVirtualCondition` from `@sjcad/interchange` and `analyzeToleranceStack` from `./tolerance-stack.js`. **Zero circular dependencies!** |
| **Existing MBD Building Blocks** | • `packages/interchange/src/2d/technical-drawing-gdt.ts` (`1,261 LOC`): `GdtCharacteristicId` (`7` kinds), `GdtMaterialModifier` (`RFS`/`MMC`/`LMC`), `GdtFeatureOfSizeSpec`, `validateGdtFeatureControlFrame`, `computeGdtVirtualCondition`, `computeGdtBonusToleranceMm`, `formatGdtToleranceValue`.<br>• `packages/interchange/src/3d/step-ap242-pmi.ts` (`715 LOC`): `StepPmiDatumSpec`, `StepPmiFrameSpec`, `StepAp242PmiPayload`, `normalizeStepAp242PmiPayload`, `auditStepAp242SemanticPmiText`, `compareStepAp242PmiRoundTrip`.<br>• `packages/interchange/src/3d/step-ap242-pmi-brep.ts` (`434 LOC`): `proposeDefaultStepAp242Pmi`, `exportStepAp242WithSemanticPmi`, `verifyStepAp242SemanticPmiRoundTrip`.<br>• `packages/horology/src/tolerance-stack.ts` (`320 LOC`): `analyzeToleranceStack` (Worst-Case, RSS, Modified RSS `k=1.5`, `Cp`/`Cpu`/`Cpl`/`Cpk`, `<= 1e-9`).<br>• `packages/kernel/src/port/brep-kernel.ts:1043-1045`: `getBoundingBox`, `getPlanarFaces`, `getFaceDescriptors` (`RawFaceDescriptor`: `faceIndex`, `surfaceKind`, `normal`, `centroid`, `area`).<br>• **Unbuilt Gap:** `0` 3D viewport PMI callouts, `0` B-Rep face-anchor callout IR, `0` PMI <-> `H-04` live tolerance stack-up link! | Every low-level primitive (`getFaceDescriptors`, `computeGdtVirtualCondition`, `normalizeStepAp242PmiPayload`, `analyzeToleranceStack`) is ALREADY shipped and frozen! Wave 22 unifies `3D Viewport <-> H-04 Stack-Up <-> D-02 2D Drawings <-> X-04 STEP AP242 PMI` with **`+0 B` WASM** and **`52 -> 52` unchanged Worker RPCs**! |
| **Viewport Projection Trap (`viewport.ts:2052-2075`)** | `CadViewport.projectWorldToScreen(point)` calls `this.#canvas.getBoundingClientRect()` on EVERY call (`L2053`), whereas `CadViewport.#resize()` (`L755-769`) ALREADY observes canvas dimensions via `ResizeObserver`! `main.ts:3090-3091` mounts `sketchOverlay.svgElement` (`z-index: 4`) and `sketchOverlay.dimensionLayerElement` (`z-index: 8`) directly above `<canvas>`. | **Trap C-4 Eliminated:** Cache `#viewportWidthPx`/`#viewportHeightPx` inside `#resize()` and expose zero-reflow `getProjectionState(outViewProj16)` so `Pmi3DOverlayLayer` runs **`0` `getBoundingClientRect()` calls inside the rAF orbit loop** and **`0` extra WebGL draw calls** (`P-09 >= 60 FPS`, `P-10 >= 30 FPS`, `P-17 = 0`)! |
| **Bundle & WASM (`P-18`)** | App JS: **`487,380 B / 500,000 B`** (`12,620 B` reserve across `3` `.js` assets: `cad.worker 327,267 B`, `index 137,240 B`, `occt-wasm 22,873 B`); WASM: **`4,633,543 B`** (`occt-wasm@5.18.6-sjcad.3`, frozen `+0 B`); `dist/sw.js = 2,717 B`. | Option C projects **`~+3.2–5.4 KB` gross Br11 JS** (`cad.worker +2.0–3.2 KB`, `index +1.2–2.2 KB` via lean pooled SVG/HTML overlay + `shop-catalogs-v1.json` select options + mandatory two-pass refresh). Fits cleanly below `495 KB` Hard Cap even without Stage 0A, and comfortably below `490 KB` Target if Hamilton invokes Stage 0A / standby trim! |
| **Mutation Testing (`Q-01`, Run `48173995483` @ `ad9f2ad`)** | **`97 / 97` live 2-vCPU CI PASS on attempt 1**, **max shard `26.85 min <= 38.0 min`**, `0` timeouts, `0` fallbacks, `0` `RuntimeError`s, `91,673` mutants, `111` pure modules (`94` Ph. 2A + `17` Ph. 1), `18` split files; combined **`49.86%`** (`kernel 60.62%`, `interchange 50.98%`, `leather 41.03%`, `horology 33.27%`, `assembly 62.53%`, **`cam 43.66%` `+5.92 pp`**), `6/6` floors (`60/49/40/33/61/36`) PASS. | **Binding `>= 1.00×` Timeout-Pool Ratchet:** Raise **`@sjcad/cam 36% -> 42%`** (`+6 pp`, `+250.9` muts = **`1.57×` timeout pool of `160`**, strictly safer than `43%`'s `0.63× < 1.00×`!). Hold `kernel 60%`, `interchange 49%`, `leather 40%`, `horology 33%`, `assembly 61%`. Expand **`97 -> 99` shards** (`+2` natural file-boundary shards: `interchange-3d-pmi-annotations` & `horology-pmi-link`, `111 -> 113` pure modules, `94 -> 96` Ph. 2A, **`18` split files unchanged**!) — lifting BOTH `@sjcad/interchange` (past `>= 51.70%`) AND `@sjcad/horology` (`33.27% -> ~46%+`)! |
| **ESLint (`Q-04`)** | `11.09–11.14 s < 11.8 s` across `6` groups (`566` walked / `556` linted, `0` warnings). Largest group: **`domain-interchange-leather` (`163` walked = `90` interchange + `73` leather = `28.8%` of repo!)**; second watch group: `app-suites` (`97` walked = `38` tests + `30` e2e + `25` handson + `3` perf + `1` config). | Wave 22 adds `~+8–10` files (`+4` interchange, `+2` horology, `+4` app). Split **`domain-interchange-leather`** (`163 -> 167`) cleanly into **`domain-interchange`** (`90 -> 94`) + **`domain-leather`** (`73`), expanding `LINT_GROUPS` **`6 -> 7`** (`w11-group-q-tools.test.ts:337,343` synced) to restore `~1.5–2.2 s` headroom below `11.8 s`! |
| **Suites, Golden Lock, `OR-14` & `OR-18`** | `1,199/1,199` Vitest (`203` files); `52/52` E2E; `107/107` Layer 2 (`01`–`24`, `maxDiff = 0.1347%`); `OR-14 = 695` entries + `31` prefixes (`100%`); `OR-18 = 67` `EQ-*` (`"1.10.0"`, `20/20` audit, `385,744 B` offline `dist/manual.html`). | Contextual `[hidden]` `mach-pmi-3d-controls` inside `mach-d02-gdt-details` (activated ONLY when `mach-d02-sheet-mode === 'mbd-3d-pmi'`) + hidden-by-default `Pmi3DOverlayLayer` guarantees **`0.0000%` drift on ALL `24 / 24` historical golden dirs (`01`–`24`)**! Ships `OR-14` `695 -> 702` entries / `31 -> 33` prefixes (`100%`), `OR-18` `67 -> 69` `EQ-*` (`EQ-INT-015`, `EQ-HORO-009`, `"1.11.0"`, `21/21` audit), E2E `52 -> 53`, and Layer 2 Script `25` (`107 -> 111`, `4/4 PROVED_FAIL`, `0` hooks). |

### 1.2 Executive Recommendation (One Clear Wave 22 Architecture)

**Decisive Primary Recommendation:** Ship **Wave 22 (`v1.11.0`)** anchored on **Option C — Interactive 3D PMI Viewport Annotations & Live `H-04` Tolerance Stack-Up Link (True Model-Based Definition)** at **`+0 B` WASM** (`occt-wasm@5.18.6-sjcad.3` frozen), **`52 -> 52` unchanged Worker RPCs**, **`0` extra WebGL draw calls**, and **`0.0000%` pixel drift across all `24 / 24` historical Layer 2 golden dirs (`01`–`24`)**, paired with 3 structural quality upgrades:

1. **Acyclic Headless True-MBD Core (`@sjcad/interchange` + `@sjcad/horology`, `+0 B` WASM, Zero Workspace Cycles):**
   - **`packages/interchange/src/3d/pmi-3d-annotations.ts` (`[NEW]`, Pure-TS, `EQ-INT-015`):** Canonical 3D PMI Anchor & Callout IR (`Pmi3DDatumAnchor`, `Pmi3DCalloutAnchor`, `Pmi3DAnnotationScene`), deterministic face-centroid/normal anchor construction (`||n|| - 1 <= 1e-9`, diagonal-scaled leader offsets, `K-08` lexicographic sorting), pure-TS clip-space/screen-space 3D projection (`projectPmi3DCalloutToScreen`, frustum & backface visibility classification), formatted ISO 1101 / ASME Y14.5 callout badges (`mm`/`µm`/`in` via exact `25.4`), and single-source-of-truth MBD parity verifier (`verifyMbdSingleSourceParity <= 1e-9 mm` across `3D PMI <-> D-02 2D GD&T <-> X-04 STEP AP242 PMI`).
   - **`packages/interchange/src/3d/pmi-3d-brep.ts` (`[NEW]`, OCCT B-Rep Bridge, `P-13 = 0`):** Extracts real evaluated OCCT B-Rep face anchors (`kernel.getFaceDescriptors(shapeId)` + `kernel.getBoundingBox(shapeId)`) and builds a synchronized `Pmi3DAnnotationScene` + `StepAp242PmiPayload` directly from any single-body solid or multi-body compound with zero `occt-wasm-kernel.ts` edits.
   - **`packages/horology/src/pmi-tolerance-link.ts` (`[NEW]`, Pure-TS, `EQ-HORO-009`):** Bridges `StepAp242PmiPayload` / `Pmi3DAnnotationScene` directly into `analyzeToleranceStack` (`H-04`) with explicit per-contributor provenance (`conversionKind`, `statedToleranceMm`, `baseHalfBandMm`, `bonusMm`, `bilateralHalfBandMm`, `virtualConditionMm`, `sensitivitySign: +1 | -1`, `effectiveSensitivity`, `variancePct`), enforcing the exact **factor-of-2 diametral `Ø` radial `±t/2`** rule, exact **`MMC`/`LMC` radial bonus `|D_actual - D_MMC| / 2`** (strictly `0` on `RFS`, `flatness`, `circular-runout`, `total-runout`, and `concentricity`), `<= 1e-9 mm` parity across `horology`/`machining`/`leather`, and live Worst-Case/RSS/Modified-RSS/`Cp`/`Cpk` PASS/FAIL evaluation.
2. **Off-Thread Worker (`52 -> 52` Unchanged RPCs), Zero-Draw-Call Pooled HTML/SVG 3D Overlay & Contextual Zero-Drift UI (`@sjcad/app`):**
   - Route 3D PMI + live `H-04` stack-up through existing `GENERATE_HLR_PREVIEW` (`protocol.ts:1449`, additive `drawingSheet.pmi3d?: Pmi3DStackLinkRequestParams` -> additive `pmi3dScene` & `pmiStackResult` on `HlrPreviewPayload`), sharing a single `buildUnifiedMbdPmiPayload()` helper with `buildMultiSheetDrawingForTarget` (`D-02`) and `handleExportHlrOrSetupPackage('step-ap242-pmi')` (`X-04`).
   - Render interactive 3D callouts & `[A][B][C]` datum flags via a new lean **`packages/app/src/ui/pmi-3d-overlay.ts`** (`0` WebGL draw calls, `0` Three.js `CSS2DRenderer`/`CanvasTexture`, `0` `getBoundingClientRect()` inside rAF orbit loop via `CadViewport.getProjectionState`, pooled SVG leaders + GPU-composited `translate3d` badges, clean `dispose()`).
   - Mount contextual `[hidden]` `mach-pmi-3d-controls` inside `mach-d02-gdt-details` activated ONLY when `mach-d02-sheet-mode === 'mbd-3d-pmi'` (`shop-catalogs-v1.json` `+0 B` JS!), preserving **`0.0000%` drift across ALL `24 / 24` historical golden dirs (`01`–`24`)**.
3. **Post-Mill-Turn `Q-01` Upward Ratchet (`36% -> 42%`), `97 -> 99`-Shard Expansion (`0` New `@anchor` Splits) & `Q-04` `6 -> 7` ESLint Split:**
   - Ratchet **`@sjcad/cam` `36% -> 42%`** (`+6 pp`, `+250.9` muts = `1.57×` timeout pool; locked vector **`60 / 49 / 40 / 33 / 61 / 42`**).
   - Add 2 fast natural file-boundary shards: **`interchange-3d-pmi-annotations`** (`src/3d/pmi-3d-annotations.ts`) and **`horology-pmi-link`** (`src/pmi-tolerance-link.ts`), expanding `97 -> 99` shards, `111 -> 113` pure modules (`94 -> 96` Ph. 2A), **`18` split files unchanged** (`0` new `@anchor` splits!).
   - Split `scripts/run-lint.mjs::LINT_GROUPS` **`6 -> 7`** (`domain-interchange-leather` -> `domain-interchange` + `domain-leather`) and sync `w11-group-q-tools.test.ts:337,343`.
4. **`OR-18` Platform & Science Manual Sync (`67 -> 69` `EQ-*`, `"1.10.0" -> "1.11.0"`, `21 / 21` Audit, `+0 B` `P-18`):**
   - Append **`EQ-INT-015`** and **`EQ-HORO-009`**, update `docs/manual/{README,01-*,05-*,06-*,08-*}.md`, bump `manual-science-audit.test.ts` (`L278` `'1.11.0'`, `L281` `69`, Test `21 / 21`), ship E2E `w22-3d-pmi-mbd-stackup.spec.ts` (`52 -> 53`), and ship Layer 2 Script `25` (`107 -> 111`, `4/4 PROVED_FAIL`, `0` hooks).

---

## 2. Candidate Evaluation Matrix

### 2.1 Headless Package Placement & Acyclic Workspace DAG Matrix (ADR `012`)

| Architecture Option | Workspace DAG / Cycle Check (`packages/*/package.json`) | `Q-01` Mutation Synergy | `P-18` JS / Single-Side Worker Guard | Verdict |
| :--- | :--- | :--- | :--- | :--- |
| **Split Acyclic Home: `pmi-3d-{annotations,brep}.ts` in `@sjcad/interchange` + `pmi-tolerance-link.ts` in `@sjcad/horology`** *(RECOMMENDED)* | **100% Acyclic (`0` new deps!):** `@sjcad/interchange` depends only on `@sjcad/kernel`; `@sjcad/horology` ALREADY depends on `@sjcad/interchange` + `@sjcad/kernel` (`packages/horology/package.json:18-22`). | **Maximum Synergy:** Adds 1 high-kill shard to `@sjcad/interchange` (lifting `50.98%` past `51.70%`!) AND 1 high-kill shard to `@sjcad/horology` (lifting `33.27%` toward `~46%+`!) with `0` `@anchor` splits! | 100% worker-side (`cad.worker.ts` already imports both `@sjcad/interchange` & `@sjcad/horology`; `0` main-thread domain imports!). | **RECOMMENDED** |
| Put both 3D PMI IR and `H-04` link inside `@sjcad/interchange` | **CYCLE VIOLATION:** `@sjcad/interchange` cannot import `analyzeToleranceStack` from `@sjcad/horology` (`interchange -> horology -> interchange` cycle!). Duplicating `H-04` math violates Single-Source-of-Truth. | Misses `@sjcad/horology` lift | Same | **Rejected (DAG Cycle)** |
| Put both inside `@sjcad/horology` | Acyclic, but scatters STEP AP242 / B-Rep PMI geometry away from `step-ap242-pmi*.ts` and `technical-drawing-gdt.ts` in `@sjcad/interchange`. | Misses `@sjcad/interchange` lift | Same | Rejected |

### 2.2 3D PMI Viewport Rendering Technology Matrix (Trap C-4: `P-09`/`P-10`/`P-17`/`P-18`)

| Rendering Strategy | Extra WebGL Draw Calls | Main-Thread rAF Cost & Reflows | `P-18` `index-*.js` Br11 Cost | Text Crispness (4K / HiDPI) & Click/Hover-Help (`OR-14`) | Verdict |
| :--- | :---: | :--- | :---: | :--- | :--- |
| **Pooled SVG Leaders + GPU-Composited `translate3d` HTML Badges (`packages/app/src/ui/pmi-3d-overlay.ts`) driven by ResizeObserver-cached `CadViewport.getProjectionState()`** *(RECOMMENDED)* | **`0` WebGL draw calls!** *(`< 10` cap beaten `100%`)* | **Zero `getBoundingClientRect()` in rAF;** `O(N)` `4×4` matrix-vector multiply on `<= 24` callouts (`< 0.05 ms/frame`, `P-17 = 0`, `P-09`/`P-10` untouched!) | **`~+1.0–1.5 KB`** Br11 (`0` new npm deps, `0` Three.js extras!) | Native vector HiDPI crisp ISO 1101 glyphs (`⌖`, `⏥`, `⊥`, `∥`, `◎`, `↗`, `⌰`, `Ø`, `Ⓜ`, `Ⓛ`), native DOM click/focus/a11y, native `OR-14` `data-testid` hover-help! | **RECOMMENDED** |
| Three.js `CSS2DRenderer` (`three/examples/jsm/renderers/CSS2DRenderer.js`) | `0` | Extra Three.js scene traversal & DOM style writes per frame | `~+2.8–3.5 KB` Br11 + `three-browser-vite-plugin.ts` coupling | Native DOM, but adds third-party JSM renderer maintenance | Rejected (Bloat) |
| Three.js `Sprite` + `CanvasTexture` per callout | `2N` draw calls (`+10..40` draws!) | Per-edit canvas rasterization + VRAM texture upload/disposal churn | `~+2.0–3.0 KB` Br11 | Blurry on zoom/4K, NO native `OR-14` DOM hover-help, breaks `< 10` draw-call target, VRAM leak risk | **Rejected (Violates Trap C-4)** |

### 2.3 Contextual UI Mounting & Zero-Golden-Drift Matrix (`24 / 24` Historical Goldens `01`–`24` Locked)

| UI Mount Location | Impact on `10-04` & `20-01..03` | Impact on `22-01..04` & `23-01..04` | Impact on `11-01..04` (`HorologyPanel`) | `P-18` `index-*.js` Cost | Verdict |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Contextual `[hidden]` `mach-pmi-3d-controls` inside `mach-d02-gdt-details` triggered ONLY when `mach-d02-sheet-mode === 'mbd-3d-pmi'` + hidden-by-default `Pmi3DOverlayLayer`** *(RECOMMENDED)* | **`0.0000%` drift** (`mach-d02-gdt-details` collapsed) | **`0.0000%` drift** (`22-*` selects `'multi-sheet'`, `23-*` leaves default `'multi-sheet'` -> `mach-pmi-3d-controls` stays `hidden = true`, `0` pixels changed!) | **`0.0000%` drift** (`HorologyPanel` untouched!) | **`~+0.6–0.9 KB` Br11** (reuses existing `mach-d02-gdt-{char,modifier,tol}`, `mach-d02-export-step-pmi-btn`, and `shop-catalogs-v1.json` select options!) | **RECOMMENDED** |
| 3rd sibling `<details data-testid="mach-pmi-3d-details">` in `mach-hlr-pane` | **RISK!** Bottom `<summary>` visible when scrolling drawer in `20-01`/`22-01`/`23-01` | **BREAKS `22-01` / `23-01`!** | `0.0000%` | `~+1.3 KB` Br11 | **Rejected (Violates `01`–`24` Lock!)** |
| New button in `ViewportControlsBar` (`viewport-controls.ts`) | **BREAKS ALL `24 / 24` GOLDENS!** (Viewport bar is visible on every screenshot `01`–`24`!) | **BREAKS ALL!** | **BREAKS ALL!** | `~+0.4 KB` | **Rejected (Catastrophic Golden Break!)** |

### 2.4 `Q-04` ESLint `6 -> 7` Split Matrix (`scripts/run-lint.mjs`, `566` Walked Files)

| Split Option | Verified Live Walked File Distribution (`v1.10.0` + W22 `~+10` files) | Max Bucket Size | Projected Desktop Wall Clock (`< 11.8 s` target) | Verdict |
| :--- | :--- | :---: | :---: | :--- |
| **Split `domain-interchange-leather` (`163 -> 167`) -> `domain-interchange` (`90 -> 94`) + `domain-leather` (`73`)** *(RECOMMENDED)* | `kernel-src-and-scripts: 74`, `kernel-tests: 67`, `domain-interchange: 94`, `domain-leather: 73`, `domain-horology-asm-cam: 112`, `app-src: 56`, `app-suites: 100` | **`112` files** *(down from `167` — `-33%` peak bucket!)* | **`~9.0–10.2 s << 11.8 s`** *(Unverified — needs spike on desktop)* | **RECOMMENDED** |
| Split `app-suites` (`97 -> 100`) -> `app-unit-tests` (`39`) + `app-e2e-handson-perf` (`61`) | Leaves `domain-interchange-leather` at **`167` files** (`29%` of repo!) | `167` files (unbalanced!) | `~10.8–11.6 s` | Inferior (leaves largest bucket intact) |
| Hold `6` groups unchanged | `domain-interchange-leather` grows `163 -> 167` and `app-suites` grows `97 -> 100` from `11.14 s` baseline (`0.66 s` margin to `11.8 s`!) | `167` files | `~11.4–12.0 s` (breach risk!) | Inferior — split preemptively to `7`! |

---

## 3. Exact Headless Kernel, MBD 3D PMI, `H-04` Link & App Data Contracts

### 3.1 Exact New & Edited File Map (Zero `packages/kernel/src/` or `wasm/**` Edits, `+0 B` WASM!)

| Package | File Path | Status | Role / Pure-TS vs OCCT Boundary |
| :--- | :--- | :---: | :--- |
| `@sjcad/interchange` | `packages/interchange/src/3d/pmi-3d-annotations.ts` | `[NEW]` | Pure-TS 3D PMI Anchor & Callout IR, face-anchor resolver, unit-normal & leader offset math, clip/screen-space 3D projection, formatted `mm`/`µm`/`in` badges, & MBD single-source-of-truth parity audit (`EQ-INT-015`, `Q-01` shard `interchange-3d-pmi-annotations`) |
| `@sjcad/interchange` | `packages/interchange/src/3d/pmi-3d-brep.ts` | `[NEW]` | OCCT B-Rep face-anchor extractor (`extractPmi3DAnnotationsFromBRep`) using strictly `kernel.getFaceDescriptors` & `kernel.getBoundingBox` (`+0 B` WASM, `P-13 = 0`) |
| `@sjcad/interchange` | `packages/interchange/src/3d/index.ts` | `[EDIT]` *(Ph. 22B)* | Re-export `./pmi-3d-annotations.js` & `./pmi-3d-brep.js` (`0` `TS2308` collisions; `packages/interchange/src/index.ts:83` already re-exports `./3d/index.js`) |
| `@sjcad/interchange` | `packages/interchange/tests/3d/pmi-3d-annotations.test.ts` | `[NEW]` | Pure-TS unit, projection, `K-08` sorting, `0.000 µm` unit-format & MBD parity suite (included in `packages/interchange/vitest.stryker.config.ts`) |
| `@sjcad/interchange` | `packages/interchange/tests/3d/pmi-3d-brep.test.ts` | `[NEW]` | End-to-end OCCT B-Rep solid (`MG-3` fixture plate w/ bore + `HG-1` watch bezel) -> face anchor extraction -> `D-02` 2D drawing -> `X-04` STEP AP242 PMI round-trip (`P-13 = 0`; **EXCLUDED** from `vitest.stryker.config.ts`!) |
| `@sjcad/horology` | `packages/horology/src/pmi-tolerance-link.ts` | `[NEW]` | Pure-TS PMI -> `H-04` Tolerance Stack-Up Link (`convertPmiFrameToH04Contributor`, `evaluatePmiLinkedToleranceStack`, exact factor-of-2 `Ø` radial `±t/2`, exact `MMC`/`LMC` radial bonus `|D_actual - D_MMC|/2`, `0` bonus on `RFS`/flatness/runout, `sensitivitySign: +1 | -1`, `EQ-HORO-009`, `Q-01` shard `horology-pmi-link`) |
| `@sjcad/horology` | `packages/horology/src/index.ts` | `[EDIT]` *(Ph. 22B)* | Re-export `./pmi-tolerance-link.js` (`0` `TS2308`) |
| `@sjcad/horology` | `packages/horology/tests/pmi-tolerance-link.test.ts` | `[NEW]` | Pure-TS closed-form `<= 1e-9 mm` metrology, `horology`/`machining`/`leather` profile proofs, factor-of-2 & `MMC`/`LMC`/`RFS` negative controls, and live `PASS -> FAIL` stack-up flip tests (included in `packages/horology/vitest.stryker.config.ts`) |
| `@sjcad/app` | `packages/app/src/viewport/viewport.ts` | `[EDIT]` *(Ph. 22B)* | Cache `#viewportWidthPx`/`#viewportHeightPx` inside `#resize()` (`L755-769`) & expose zero-reflow `getProjectionState(outViewProj16?: Float64Array)` + `onProjectionChange(listener)` |
| `@sjcad/app` | `packages/app/src/ui/pmi-3d-overlay.ts` | `[NEW]` *(Ph. 22B)* | Lean pooled SVG-leader + `translate3d` HTML callout/datum overlay (`0` extra WebGL draw calls, `0` `getBoundingClientRect()` in rAF, click-to-highlight contributor, `OR-14` dynamic prefixes `pmi-3d-callout-` / `pmi-3d-datum-`, clean `dispose()`) |
| `@sjcad/app` | `packages/app/src/worker/{protocol,cad.worker}.ts` | `[EDIT]` *(Ph. 22B)* | Additive `Pmi3DStackLinkRequestParams` on `TechnicalDrawingRequestParams`, additive `pmi3dScene` & `pmiStackResult` on `HlrPreviewPayload` (**`52 -> 52` unchanged `WorkerRequest` RPCs!**); unified `buildUnifiedMbdPmiPayload()` in `cad.worker.ts` feeding `3D PMI`, `H-04`, `D-02`, and `X-04` identically |
| `@sjcad/app` | `packages/app/src/ui/machinery-panel.ts`, `packages/app/src/main.ts`, `packages/app/src/styles.css` | `[EDIT]` *(Ph. 22B)* | Contextual `[hidden]` `mach-pmi-3d-controls` inside `mach-d02-gdt-details` (`sheetMode === 'mbd-3d-pmi'`, `0.0000%` drift on `01`–`24`), `0.000 µm` unit bindings, `Pmi3DOverlayLayer` mount & camera-sync wiring |
| `@sjcad/app` | `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json` | `[EDIT]` *(Ph. 22B)* | Add `'mbd-3d-pmi'` to `uiSelectOptions['mach-d02-sheet-mode']` + `uiSelectOptions['mach-pmi-3d-gap-axis']` (`+0 B` JS!) + mandatory two-pass `collectUnifiedChunkCopyBlocks`; add `7` static entries (`695 -> 702`) + `2` prefixes (`31 -> 33`) to `hover-help-v1.json` |
| `@sjcad/app` | `packages/app/tests/w22-3d-pmi-mbd-stackup.test.ts`, `packages/app/e2e/{hover-help,w22-3d-pmi-mbd-stackup}.spec.ts`, `packages/app/handson/scripts/25-w22-3d-pmi-mbd-stackup.handson.ts`, `docs/handson/scripts/25-w22-3d-pmi-mbd-stackup.md` | `[NEW]`/`[EDIT]` *(Ph. 22B)* | App unit contract tests, `OR-14` live-DOM MBD check, Playwright E2E (`52 -> 53`) incl. `P-09`/`P-10`/`P-17` & `E-01` offline SW, Layer 2 Script `25` (`4` steps `25-01..25-04`, `4/4 PROVED_FAIL`, `0` hooks, `01`–`24` untouched!) |

### 3.2 Exact Pure-TS 3D PMI Anchor & Callout IR Contracts (`packages/interchange/src/3d/pmi-3d-annotations.ts`, Canonical IEEE-754 `mm`)

```ts
import type { BoundingBox, PrecisionProfileId, RawFaceDescriptor, Vec2, Vec3 } from '@sjcad/kernel';
import type { DrawingDisplayUnit } from '../2d/technical-drawing-schema.js';
import type {
  GdtCharacteristicId,
  GdtDatumRef,
  GdtFeatureControlFrameSpec,
  GdtFeatureOfSizeSpec,
  GdtMaterialModifier,
} from '../2d/technical-drawing-gdt.js';
import type { StepAp242PmiPayload, StepPmiDatumSpec, StepPmiFrameSpec } from './step-ap242-pmi.js';

/** Canonical Unicode ISO 1101 / ASME Y14.5 characteristic glyph map (zero font-icon deps). */
export const PMI_3D_CHARACTERISTIC_GLYPHS: Readonly<Record<GdtCharacteristicId, string>> = Object.freeze({
  flatness: '⏥',
  perpendicularity: '⊥',
  parallelism: '∥',
  concentricity: '◎',
  position: '⌖',
  'circular-runout': '↗',
  'total-runout': '⌰',
});

/** Canonical 3D world-space datum flag anchored deterministically to an evaluated B-Rep face. */
export interface Pmi3DDatumAnchor {
  readonly id: string; // e.g. 'datum-A'
  readonly label: string; // ISO 1101 single uppercase A-Z excl. I, O, Q
  readonly faceIndex: number | null; // 0-based TopExp::MapShapes("face") index or null for part root
  readonly surfaceKind: string; // 'plane' | 'cylinder' | 'part-root'
  /** Exact evaluated B-Rep face centroid in Z-up canonical mm. */
  readonly anchorPointMm: Vec3;
  /** Outward unit normal (`||normal|| - 1 <= 1e-9`). */
  readonly outwardNormal: Vec3;
  /** Leader termination point in Z-up canonical mm (`anchorPointMm + leaderOffsetMm * outwardNormal`). */
  readonly leaderEndMm: Vec3;
  readonly leaderLengthMm: number;
}

/** Canonical 3D world-space GD&T Feature Control Frame callout anchored to a B-Rep face. */
export interface Pmi3DCalloutAnchor {
  readonly id: string; // matches StepPmiFrameSpec.id (e.g. 'FCF_POS_BORE')
  readonly characteristic: GdtCharacteristicId;
  readonly glyph: string;
  /** Stated geometric tolerance zone width/diameter in canonical mm (> 0). */
  readonly toleranceMm: number;
  readonly diameterZone: boolean;
  readonly modifier: GdtMaterialModifier;
  readonly datums: readonly GdtDatumRef[];
  readonly faceIndex: number | null;
  readonly surfaceKind: string;
  /** Exact evaluated B-Rep face anchor point in Z-up canonical mm. */
  readonly anchorPointMm: Vec3;
  /** Outward unit normal (`||normal|| - 1 <= 1e-9`). */
  readonly outwardNormal: Vec3;
  /** Leader termination point in Z-up canonical mm. */
  readonly leaderEndMm: Vec3;
  readonly leaderLengthMm: number;
  /** Optional feature-of-size envelope carried verbatim into H-04 MMC/LMC bonus math. */
  readonly featureOfSize?: GdtFeatureOfSizeSpec | undefined;
}

/** Serializable, K-08 lexicographically sorted 3D PMI annotation scene (`EQ-INT-015`). */
export interface Pmi3DAnnotationScene {
  readonly schemaVersion: '1.0.0';
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly boundingBoxMm: BoundingBox;
  /** Sorted strictly by `label` code-unit order for K-08 determinism. */
  readonly datums: readonly Pmi3DDatumAnchor[];
  /** Sorted strictly by `id` code-unit order for K-08 determinism. */
  readonly callouts: readonly Pmi3DCalloutAnchor[];
  /** Underlying normalized StepAp242PmiPayload for 1:1 X-04 / D-02 single-source parity. */
  readonly stepPmiPayload: StepAp242PmiPayload;
}

/** Pure-TS screen-space projection result for one 3D PMI anchor + leader pair. */
export interface Pmi3DScreenProjection {
  readonly visible: boolean;
  readonly backFacing: boolean;
  readonly anchorPx: Vec2;
  readonly leaderEndPx: Vec2;
  readonly ndcDepth: number; // [-1, 1] for deterministic painter's z-ordering
}

/** Single-source-of-truth MBD parity report across 3D PMI, D-02 2D GD&T, and X-04 STEP AP242 PMI. */
export interface MbdSingleSourceParityReport {
  readonly passed: boolean;
  readonly maxToleranceDriftMm: number; // must be <= 1e-9 mm
  readonly datumCount: number;
  readonly frameCount: number;
  readonly mismatches: readonly string[];
}
```

**Exported Pure-TS Functions (`packages/interchange/src/3d/pmi-3d-annotations.ts`):**
- `normalizeUnitVec3Strict(vec: Vec3, label: string): Vec3` — throws `RangeError` on non-finite or `||v|| <= 1e-12`, returning unit vector with `| ||n|| - 1 | <= 1e-12 <= 1e-9`.
- `computeDeterministicLeaderLengthMm(bbox: BoundingBox, tierIndex: number): number` — computes `clamp(0.18 * diagMm, 0.4, 45.0) * (1 + 0.22 * tierIndex)` so callouts on both `Ø3 mm` horology parts and `500 mm` machinery plates never overlap the solid or blow off-screen.
- `buildPmi3DAnnotationSceneFromFaces(payload: StepAp242PmiPayload, faces: readonly RawFaceDescriptor[], bbox: BoundingBox, featureOfSizeByFrameId?: Readonly<Record<string, GdtFeatureOfSizeSpec>>): Pmi3DAnnotationScene` — validates via `normalizeStepAp242PmiPayload`, resolves each datum & frame `faceIndex` directly against `faces` (deterministic planar/cylindrical centroid + outward unit normal; falls back strictly to bbox centroid + canonical axis ONLY when `faceIndex === undefined` and marks `surfaceKind: 'part-root'`; rejects out-of-range `faceIndex >= faces.length` with `RangeError`!), resolves radial outward normal for cylinders (guaranteeing `||n|| = 1`), staggers co-located face leaders deterministically by sorted code-unit index, and returns a `K-08`-sorted `Pmi3DAnnotationScene`.
- `projectPmi3DPointToScreen(pointMm: Vec3, viewProjColMajor16: ArrayLike<number>, widthPx: number, heightPx: number): { readonly xPx: number; readonly yPx: number; readonly ndcZ: number; readonly clipW: number; readonly inFrustum: boolean }`
- `projectPmi3DCalloutToScreen(anchorPointMm: Vec3, leaderEndMm: Vec3, outwardNormal: Vec3, viewProjColMajor16: ArrayLike<number>, cameraPosMm: Vec3, widthPx: number, heightPx: number): Pmi3DScreenProjection` — zero DOM / zero Three.js dependency, exact perspective/orthographic homogeneous clip-space transform + dot-product front/backface hint (`dot(outwardNormal, normalize(cameraPosMm - anchorPointMm)) < -0.15`).
- `formatPmi3DCalloutText(callout: Pmi3DCalloutAnchor, profile: PrecisionProfileId, unit: DrawingDisplayUnit): string` — reuses `formatGdtToleranceValue` (`technical-drawing-gdt.ts:399`) so `mm`/`µm`/`in` formatting matches `D-02` 2D drawings to `0.000 µm` (`e.g., "⌖ | Ø 0.025 Ⓜ | A | B | C"`).
- `verifyMbdSingleSourceParity(scene: Pmi3DAnnotationScene, drawingFrames: readonly GdtFeatureControlFrameSpec[], stepPayload: StepAp242PmiPayload, maxDriftMm?: number): MbdSingleSourceParityReport` — proves `<= 1e-9 mm` exact parity across 3D PMI IR, `D-02` 2D GD&T frames, and `X-04` STEP AP242 PMI payload!

**Exported OCCT B-Rep Bridge (`packages/interchange/src/3d/pmi-3d-brep.ts`, `+0 B` WASM, `P-13 = 0`):**
- `extractPmi3DAnnotationsFromBRep(kernel: BRepKernel, shapeId: ShapeId, options?: { readonly partName?: string; readonly precisionProfile?: PrecisionProfileId; readonly pmi?: StepAp242PmiPayload; readonly featureOfSizeByFrameId?: Readonly<Record<string, GdtFeatureOfSizeSpec>> }): Pmi3DAnnotationScene` — strictly read-only (`kernel.getFaceDescriptors(shapeId)`, `kernel.getBoundingBox(shapeId)`, `proposeDefaultStepAp242Pmi` if `pmi` omitted), creates **zero** temporary OCCT shapes (`P-13 = 0`).

### 3.3 Exact Pure-TS PMI -> `H-04` Tolerance Stack-Up Link Contracts (`packages/horology/src/pmi-tolerance-link.ts`, `EQ-HORO-009`)

```ts
import type { PrecisionProfileId, Vec3 } from '@sjcad/kernel';
import type {
  GdtCharacteristicId,
  GdtFeatureOfSizeSpec,
  GdtMaterialModifier,
  Pmi3DAnnotationScene,
  StepAp242PmiPayload,
  StepPmiFrameSpec,
} from '@sjcad/interchange';
import type {
  ToleranceContributor,
  ToleranceDistribution,
  ToleranceStackAnalysis,
} from './tolerance-stack.js';

export type PmiBonusEvaluationMode = 'at-actual' | 'worst-case-max' | 'none';
export type PmiConversionKind = 'diametral-radial-half' | 'planar-bilateral-half';

/** Per-frame stack-up loop binding connecting one 3D PMI FCF to an H-04 tolerance chain. */
export interface PmiToleranceLinkBinding {
  readonly frameId: string;
  readonly label?: string | undefined;
  /** Nominal linear dimension along the loop axis in canonical mm (defaults to 0 for pure geometric shift). */
  readonly nominalMm: number;
  /** Loop sign (`+1` increases closing gap, `-1` closes gap). */
  readonly sensitivitySign: 1 | -1;
  /** Optional explicit scalar sensitivity multiplier (default `1.0`, or `|dot(n_face, u_gap)|` when 3D projected). */
  readonly sensitivityMagnitude?: number | undefined;
  readonly featureOfSize?: GdtFeatureOfSizeSpec | undefined;
  readonly bonusMode?: PmiBonusEvaluationMode | undefined; // default 'at-actual' if actualMm supplied, else 'none'
  readonly distribution?: ToleranceDistribution | undefined; // default 'normal'
  readonly processSigma?: number | undefined; // default 3.0
}

/** Explicit metrology conversion provenance proving exact factor-of-2 & MMC/LMC bonus math (`Trap C-1`). */
export interface PmiLinkedContributorProvenance {
  readonly frameId: string;
  readonly characteristic: GdtCharacteristicId;
  readonly diameterZone: boolean;
  readonly modifier: GdtMaterialModifier;
  readonly conversionKind: PmiConversionKind;
  /** Original FCF tolerance zone value in canonical mm (`t`). */
  readonly statedToleranceMm: number;
  /** Base bilateral half-band in canonical mm (`t / 2` for both Ø diametral radial & planar zones). */
  readonly baseHalfBandMm: number;
  /** Exact radial/bilateral MMC/LMC bonus half-band in canonical mm (`|D_actual - D_MMC| / 2`; strictly `0` on RFS/flatness/runout/concentricity). */
  readonly bonusMm: number;
  /** Total bilateral half-band fed into H-04 (`baseHalfBandMm + bonusMm`). */
  readonly bilateralHalfBandMm: number;
  /** Closed-form Virtual Condition diameter/width in mm when `featureOfSize` is supplied, else `null`. */
  readonly virtualConditionMm: number | null;
  readonly sensitivitySign: 1 | -1;
  readonly effectiveSensitivity: number; // `sensitivitySign * sensitivityMagnitude`
  readonly varianceContributionPct: number;
}

export interface PmiToleranceStackLinkInput {
  readonly pmi: StepAp242PmiPayload | Pmi3DAnnotationScene;
  readonly bindings: readonly PmiToleranceLinkBinding[];
  /** Optional 3D loop gap unit axis; when supplied with `Pmi3DAnnotationScene`, weights each frame by `|dot(outwardNormal, u_gap)|` unless explicit `sensitivityMagnitude` is given. */
  readonly gapAxis3D?: Vec3 | undefined;
  /** Additional non-PMI linear contributors (e.g., mating shaft/gasket/crystal nominal dimensions) in the same H-04 loop. */
  readonly extraContributors?: readonly ToleranceContributor[] | undefined;
  readonly kFactor?: number | undefined; // default 1.5
  readonly assemblySigmaLevel?: number | undefined; // default 3.0
  readonly lslMm?: number | undefined;
  readonly uslMm?: number | undefined;
}

export interface PmiToleranceStackLinkResult {
  readonly partName: string;
  readonly precisionProfile: PrecisionProfileId;
  readonly provenance: readonly PmiLinkedContributorProvenance[];
  readonly contributors: readonly ToleranceContributor[];
  readonly analysis: ToleranceStackAnalysis;
  /** True iff capability is evaluated and `withinSpecWorstCase && withinSpecRss` (or `true` when no LSL/USL supplied). */
  readonly passedSpec: boolean;
}
```

**Exported Pure-TS Functions (`packages/horology/src/pmi-tolerance-link.ts`):**
- `convertPmiFrameToH04Contributor(frame: StepPmiFrameSpec, binding: PmiToleranceLinkBinding, definedDatumLabels: ReadonlySet<string>): { readonly contributor: ToleranceContributor; readonly provenance: Omit<PmiLinkedContributorProvenance, 'varianceContributionPct'> }`
- `evaluatePmiLinkedToleranceStack(input: PmiToleranceStackLinkInput): PmiToleranceStackLinkResult`
- `buildDefaultMbdStackBindingsFromScene(scene: Pmi3DAnnotationScene, options: { readonly gapAxis: 'X' | 'Y' | 'Z'; readonly fosActualMm?: number | undefined; readonly lslMm?: number | undefined; readonly uslMm?: number | undefined }): PmiToleranceStackLinkInput` — deterministic one-click MBD loop builder for Bridgeport fixture plates, resin/cast hardware, and horology cases (pairs each 3D PMI frame in `scene` with deterministic nominal span from `scene.boundingBoxMm` along `gapAxis` and bore `featureOfSize` for live `MMC`/`LMC` bonus evaluation!).

### 3.4 Off-Thread Worker (`52 -> 52` Unchanged RPCs!), Undo/Redo & Zero-Drift UI Contract (`@sjcad/app`)

1. **Worker Protocol (`packages/app/src/worker/protocol.ts` — ZERO New `WorkerRequest` Variants, `52 -> 52` Locked!):**
   - Verified `WorkerRequest` union at `protocol.ts:1273-1544` contains **exact `52` variants** (enforced by `packages/app/tests/w20-step-ap242-pmi.test.ts:24-29`). Wave 22 adds **ZERO** new variants!
   - Add additive `Pmi3DStackLinkRequestParams` inside `TechnicalDrawingRequestParams` (`protocol.ts:680-702`):
     ```ts
     export interface Pmi3DStackLinkRequestParams {
       readonly enabled: true;
       readonly gapAxis: 'X' | 'Y' | 'Z';
       readonly lslMm: number;
       readonly uslMm: number;
       readonly fosActualMm?: number | undefined;
       readonly showDatums: boolean;
     }
     ```
   - Add two strictly optional fields on `HlrPreviewPayload` (`protocol.ts:734-748`):
     - `readonly pmi3dScene?: Pmi3DAnnotationScene | undefined;`
     - `readonly pmiStackResult?: PmiToleranceStackLinkResult | undefined;`
   - **Unified Single-Source-of-Truth Worker Builder (`packages/app/src/worker/cad.worker.ts`):**
     - Factor `cad.worker.ts:3805-3843`'s PMI construction into a single helper `buildUnifiedMbdPmiPayload(k, shapeId, partLabel, profile, ds)` returning `{ pmi, featureOfSizeByFrameId }`.
     - `handleGenerateHlrPreview` (`L3719`): when `params.drawingSheet?.pmi3d?.enabled === true`, runs `extractPmi3DAnnotationsFromBRep(k, shapeId, { partName, precisionProfile, pmi, featureOfSizeByFrameId })` + `evaluatePmiLinkedToleranceStack(buildDefaultMbdStackBindingsFromScene(...))` alongside the synchronized `D-02` multi-sheet drawing (passing the exact same tolerance/characteristic/modifier/datums!), returning `pmi3dScene` & `pmiStackResult` in `HlrPreviewPayload` (`P-13 = 0`).
     - `handleExportHlrOrSetupPackage('step-ap242-pmi')` (`L3798`): calls the EXACT same `buildUnifiedMbdPmiPayload(...)` so exported ISO 10303-242 STEP semantic PMI matches `3D PMI`, `H-04`, and `D-02` to `0.000000000 mm` (`<= 1e-9 mm`)!
   - **Undo/Redo Determinism:** Pure read-only inspection & MBD projection over the active evaluated solid/assembly (`F-07`/`F-08` untouched); whenever `DocumentEvaluation` updates (including `UNDO`/`REDO`), if 3D PMI overlay is currently active, `main.ts` refreshes or clears stale face anchors cleanly so callouts never point at stale geometry.

2. **Zero-Reflow, Zero-WebGL-Draw-Call 3D PMI Viewport Overlay (`packages/app/src/viewport/viewport.ts` + `packages/app/src/ui/pmi-3d-overlay.ts`):**
   - In `packages/app/src/viewport/viewport.ts`:
     - Cache `#viewportWidthPx = 1` & `#viewportHeightPx = 1` inside `#resize()` (`L755-769`, driven solely by `ResizeObserver`).
     - Add `#projectionChangeListener: (() => void) | null = null`, `onProjectionChange(listener)`, and zero-allocation `getProjectionState(outViewProj16: Float64Array): { readonly cameraPosMm: Vec3; readonly widthPx: number; readonly heightPx: number; readonly isSketchMode: boolean }` computing `this.#tmpMat4.multiplyMatrices(this.#activeCamera.projectionMatrix, this.#activeCamera.matrixWorldInverse)` into `outViewProj16` (**`0` `getBoundingClientRect()` calls**, **`0` heap allocations**, **`0` extra WebGL draw calls**!).
     - Call `this.#projectionChangeListener?.()` inside `#notifyCameraChange()` (`L771`) and `#resize()` (`L755`) and `enterSketchView`/`exitSketchView`.
   - In `packages/app/src/ui/pmi-3d-overlay.ts`:
     - Mounts one `<svg class="pmi-3d-svg" data-testid="pmi-3d-svg" hidden>` (`z-index: 6`, `pointer-events: none`) and one `<div class="pmi-3d-layer" data-testid="pmi-3d-layer" hidden>` (`z-index: 7`, `pointer-events: none`) directly after `sketchOverlay.dimensionLayerElement` (`main.ts:3091`, below `ViewCube`, `ViewportControlsBar`, and floating drawers).
     - Pools SVG `<line>`/`<circle>` leader nodes and HTML `<button>` badge nodes (`data-testid="pmi-3d-callout-${id}"`, `data-testid="pmi-3d-datum-${label}"`, `pointer-events: auto`), positioning each visible badge strictly via GPU-composited `el.style.transform = \`translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)\`` (zero `top`/`left` layout thrash!).
     - Clicking any 3D callout badge highlights its linked contributor row in `MachineryPanel` (`onSelectCallout(id)`); hovering triggers native `OR-14` hover-help; calling `clear()` / `dispose()` hides and detaches all nodes with zero leaks (`P-17 = 0`).

3. **Contextual Zero-Drift UI (`packages/app/src/ui/machinery-panel.ts`), `OR-14` (`695 -> 702` Entries / `31 -> 33` Prefixes), E2E (`52 -> 53`) & Layer 2 Script `25` (`107 -> 111`):**
   - Add `{ "value": "mbd-3d-pmi", "label": "3D PMI + H-04 Stack-Up (MBD)" }` to `uiSelectOptions['mach-d02-sheet-mode']` and add `uiSelectOptions['mach-pmi-3d-gap-axis']` (`X`, `Y`, `Z`) in `packages/app/public/knowledge/shop-catalogs-v1.json` (`+0 B` JS!).
   - Mount `<div class="mach-d02-body" data-testid="mach-pmi-3d-controls" hidden>` inside `mach-d02-gdt-details` (`machinery-panel.ts:720-744`) right after the Sheet Mode row, toggling `hidden = (this.#d02SheetModeSelect.value !== 'mbd-3d-pmi')`:
     - **7 Static Interactive Controls (`OR-14` `695 -> 702`, lexicographically sorted, `0` orphans, `0` `M*` jargon):**
       1. `mach-pmi-3d-gap-axis` — Stack-Up Loop Axis (`X` / `Y` / `Z`)
       2. `mach-pmi-3d-lsl` — Lower Spec Limit `LSL` (`mm`/`µm`/`in` bound in `#applyDisplayUnit`, `0.000 µm` parity!)
       3. `mach-pmi-3d-usl` — Upper Spec Limit `USL` (`mm`/`µm`/`in` bound in `#applyDisplayUnit`, `0.000 µm` parity!)
       4. `mach-pmi-3d-fos-actual` — Actual Feature Size for live `MMC`/`LMC` bonus (`mm`/`µm`/`in`, `0.000 µm` parity!)
       5. `mach-pmi-3d-show-datums-cb` — Show 3D `[A][B][C]` Datum Flags (checked by default)
       6. `mach-pmi-3d-show-btn` — `Show 3D PMI & Evaluate H-04`
       7. `mach-pmi-3d-clear-btn` — `Clear 3D PMI Overlay`
     - **2 Dynamic Interactive Prefixes (`OR-14` `31 -> 33` prefixes, `0` orphans):**
       1. `pmi-3d-callout-` — Interactive 3D GD&T Feature Control Frame viewport badge (click to inspect linked `H-04` stack-up contributor)
       2. `pmi-3d-datum-` — Interactive 3D ISO 1101 datum flag `[A]`/`[B]`/`[C]` anchored to evaluated B-Rep face
     - **Non-Interactive Live Readouts:** `mach-pmi-3d-stack-status` (`data-state="pass|fail"`, `data-cpk`, `data-wc-min-mm`, `data-wc-max-mm`, `data-rss-min-mm`, `data-rss-max-mm`, `data-callout-count`, `data-datum-count`) and `mach-pmi-3d-contributors-list` (showing each linked FCF's `±halfBandMm`, `bonusMm`, `sensitivitySign`, and variance `%`).
   - **Zero-Drift Proof Across ALL `24 / 24` Historical Golden Dirs (`01`–`24`):**
     - `01`–`09`, `11`–`19`, `21`, `24`: never open `mach-tab-hlr` -> `0.0000%` drift.
     - `10-04`, `20-01..20-03`: leave `mach-d02-gdt-details` collapsed -> `0.0000%` drift.
     - `22-01..22-04`, `23-01..23-04`: select/use `'multi-sheet'` in `mach-d02-sheet-mode` -> `mach-pmi-3d-controls` stays `hidden = true` & `pmi-3d-overlay` stays `hidden = true` -> **`0.0000%` drift!**
   - **`OR-14` Live-DOM E2E Sync (`packages/app/e2e/hover-help.spec.ts:166-173`):** Right after `await check('panel:mach-tab-hlr:gdt')`, select `'mbd-3d-pmi'` on `mach-d02-sheet-mode`, `await check('panel:mach-tab-hlr:mbd')`, and restore `'multi-sheet'`.
   - **Playwright E2E (`52 -> 53`, `packages/app/e2e/w22-3d-pmi-mbd-stackup.spec.ts`, `<= 25 s`):** Activates 3D PMI + `H-04` stack-up on active part, verifies live projected 3D callout & `[A][B][C]` datum badges in DOM (`0` extra WebGL draw calls, orbit drag re-projects smoothly with `0` console/page/WebGL errors), verifies `mm -> in -> um -> mm` `0.000 µm` parity on `mach-pmi-3d-lsl`/`usl`/`fos-actual`, verifies widening `mach-d02-gdt-tol` flips `mach-pmi-3d-stack-status` from `PASS -> FAIL`, exports `STEP AP242 + PMI` & verifies `<= 1e-9 mm` value match, verifies `OR-14` hover card on 3D badge, and verifies `E-01` offline SW under `COOP`/`COEP`.
   - **Layer 2 Script `25` (`packages/app/handson/scripts/25-w22-3d-pmi-mbd-stackup.handson.ts`, `4` steps `25-01..25-04`, `107 -> 111`, `4/4 PROVED_FAIL`, `0` hooks):**
     - `25-01`: Open `MachineryPanel -> HLR -> D-02 Ph. 2` -> select `3D PMI + H-04 Stack-Up (MBD)` -> click `Show 3D PMI & Evaluate H-04` -> verify live 3D `[A][B][C]` datum flags + GD&T callout badges anchored over 3D solid & green `H-04 PASS` (`Cp`/`Cpk`) readout.
     - `25-02`: Real pointer orbit drag on 3D canvas proving 3D PMI callout badges & SVG leaders smoothly track rotated B-Rep faces; click a 3D callout badge highlighting its linked `H-04` contributor row.
     - `25-03`: Verify `mm -> in -> um -> mm` `0.000 µm` unit parity on `LSL`/`USL`/`Actual Size`, widen GD&T tolerance from `0.025 mm` to `0.250 mm` -> refresh -> verify live `H-04` flips `PASS -> FAIL` (`withinSpecWorstCase = false`) and export synchronized `STEP AP242 + PMI` (`X-04`).
     - `25-04`: Click `Clear 3D PMI Overlay`, switch `mach-d02-sheet-mode` back to `multi-sheet` (verifying `mach-pmi-3d-controls` hides cleanly), and close `MachineryPanel` (`WebGL: OK (0)`).

---

## 4. Standards, Governing Equations, `Q-01` Ratchets & Shards, `Q-04` Split & `OR-18` Sync

### 4.1 Governing MBD Mathematical Specifications (`EQ-INT-015` & `EQ-HORO-009`)

1. **3D B-Rep PMI Anchor Extraction, Screen-Space Projection & Single-Source MBD Parity (`EQ-INT-015` — ISO 1101 / ASME Y14.5 / ISO 10303-242):**
   - For each semantic datum $d_k$ or FCF $f_j$ referencing B-Rep face index $i \in [0, F)$ with OCCT `RawFaceDescriptor` $(\mathbf{c}_i, \mathbf{n}_i^{\text{raw}}, A_i)$:
     $$\hat{\mathbf{n}}_i = \frac{\mathbf{n}_i^{\text{raw}}}{\|\mathbf{n}_i^{\text{raw}}\|_2}, \qquad \left|\|\hat{\mathbf{n}}_i\|_2 - 1\right| \le 10^{-9}, \qquad L_{\text{leader},m} = \operatorname{clamp}(0.18\,D_{\text{bbox}},\,0.4,\,45.0)\cdot(1 + 0.22\,m)$$
     $$\mathbf{p}_{\text{anchor}} = \mathbf{c}_i, \qquad \mathbf{p}_{\text{end}} = \mathbf{c}_i + L_{\text{leader},m}\,\hat{\mathbf{n}}_i$$
     where $D_{\text{bbox}} = \|\mathbf{b}_{\max} - \mathbf{b}_{\min}\|_2$ and $m \in \{0, 1, \dots\}$ is the deterministic code-unit-sorted co-located stagger tier on face $i$.
   - Given column-major view-projection matrix $\mathbf{M}_{\text{VP}} \in \mathbb{R}^{4\times 4}$ and ResizeObserver-cached viewport pixels $(W, H)$:
     $$\begin{bmatrix} c_x & c_y & c_z & c_w \end{bmatrix}^\top = \mathbf{M}_{\text{VP}} \begin{bmatrix} x & y & z & 1 \end{bmatrix}^\top, \qquad (u, v, z_{\text{ndc}}) = \left(\frac{c_x}{c_w},\,\frac{c_y}{c_w},\,\frac{c_z}{c_w}\right)$$
     $$x_{\text{px}} = \frac{u + 1}{2}\,W, \qquad y_{\text{px}} = \frac{1 - v}{2}\,H, \qquad \text{visible} \iff c_w > 10^{-9} \land |z_{\text{ndc}}| \le 1$$
     Backface hint flag: $\text{backFacing} \iff \hat{\mathbf{n}}_i \cdot \frac{\mathbf{p}_{\text{cam}} - \mathbf{p}_{\text{anchor}}}{\|\mathbf{p}_{\text{cam}} - \mathbf{p}_{\text{anchor}}\|_2} < -0.15$.
   - **Single-Source MBD Parity Invariant:**
     $$\max_{j}\left|t_{j,\text{3D}} - t_{j,\text{D02}}\right| \le 10^{-9}\text{ mm}, \qquad \max_{j}\left|t_{j,\text{3D}} - t_{j,\text{AP242}}\right| \le 10^{-9}\text{ mm}$$

2. **3D PMI-to-`H-04` Tolerance Stack-Up Link (`EQ-HORO-009` — ASME Y14.5 / ISO 1101 / `H-04`):**
   - For each validated FCF $f_j$ with stated tolerance $t_j > 0$, `diameterZone` $\in \{\text{true}, \text{false}\}$, modifier $M_j \in \{\text{RFS}, \text{MMC}, \text{LMC}\}$, optional feature of size $(D_{\text{nom}}, \delta_u, \delta_l, D_{\text{act}})$, and loop sensitivity sign $s_j \in \{+1, -1\}$:
     - **Factor-of-2 Diametral `Ø` Radial / Planar Bilateral Base Half-Band (`Trap C-1`):**
       $$b_{\text{base},j} = \frac{t_j}{2}$$
       *(Explicitly `±t/2` radial for `Ø t` position/concentricity — NEVER `±t`! — and `±t/2` bilateral about the nominal mid-plane for planar total-zone controls.)*
     - **Exact `MMC` / `LMC` Radial Bonus Half-Band (`Trap C-1`):**
       Let $D_{\min} = D_{\text{nom}} + \delta_l$, $D_{\max} = D_{\text{nom}} + \delta_u$, with $D_{\text{MMC}} = D_{\min}$ (hole) or $D_{\max}$ (shaft) and $D_{\text{LMC}} = D_{\max}$ (hole) or $D_{\min}$ (shaft). Bonus is **strictly `0`** whenever $M_j = \text{RFS}$, or characteristic $\in \{\text{flatness}, \text{circular-runout}, \text{total-runout}, \text{concentricity}\}$, or `bonusMode === 'none'`. Otherwise:
       $$b_{\text{bonus},j} = \begin{cases} \dfrac{|D_{\text{act}} - D_{\text{MMC}}|}{2} & (M_j = \text{MMC},\;\text{at-actual}) \\[6pt] \dfrac{|D_{\text{act}} - D_{\text{LMC}}|}{2} & (M_j = \text{LMC},\;\text{at-actual}) \\[6pt] \dfrac{D_{\max} - D_{\min}}{2} & (M_j \in \{\text{MMC},\text{LMC}\},\;\text{worst-case-max}) \\[4pt] 0 & (\text{otherwise}) \end{cases}$$
       $$b_{\text{total},j} = b_{\text{base},j} + b_{\text{bonus},j}, \qquad \text{upperTolMm}_j = +b_{\text{total},j}, \qquad \text{lowerTolMm}_j = -b_{\text{total},j}$$
     - **Signed Loop Evaluation via Read-Only `analyzeToleranceStack` (`H-04 <= 1e-9`):**
       $$\mu_G = \sum_j s_j m_j \mu_j, \qquad T_{\text{WC}} = \sum_j |s_j m_j|\,b_{\text{total},j}, \qquad \sigma_G = \sqrt{\sum_j (s_j m_j \sigma_j)^2}, \qquad C_p = \frac{\text{USL} - \text{LSL}}{6\,\sigma_G}, \qquad C_{pk} = \min\!\left(\frac{\text{USL} - \mu_G}{3\,\sigma_G},\,\frac{\mu_G - \text{LSL}}{3\,\sigma_G}\right)$$

---

### 4.2 `Q-01` Variance-Safe Upward Floor Ratchet & `97 -> 99`-Shard Pure-TS Fleet Plan

#### A. Exact 6-Package Mutant Math from Live 2-vCPU CI Run [`48173995483`](https://github.com/dwaynechristopher73/sjcad/actions/runs/48173995483) (`2026-12-08-ad9f2ad-summary.json`)

Every figure below is computed directly from `/tmp/sjcad-w22-plan/docs/benchmarks/mutation/2026-12-08-ad9f2ad-summary.json` (`97/97` PASS on attempt 1, max shard `26.85 min <= 38.0 min`, `91,673` mutants, `0` `RuntimeError`s, `49.86%` combined), enforcing Hamilton's binding **`marginToTimeoutRatio >= 1.00×`** anti-flap rule:

| Package | `v1.10.0` Floor | `killed` | `timeout` (`TO`) | `survived` | `noCov` | `denom` (`det`) | Live Score (`ad9f2ad`) | Candidate Floor | Exact Margin (`muts` / `pp`) | `Margin / TO` | **Wave 22 Recommendation** |
| :--- | :---: | ---: | ---: | ---: | ---: | ---: | :---: | :---: | ---: | :---: | :--- |
| **`@sjcad/kernel`** | `60%` | `8,677` | `359` | `4,702` | `1,168` | `14,906` (`9,036`) | `60.62%` | `60%` | `+92.4` (`+0.62 pp`) | `0.26×` | **HOLD `60%`** (`61%` fails immediately) |
| **`@sjcad/interchange`** | `49%` | `8,913` | `307` | `7,604` | `1,261` | `18,085` (`9,220`) | `50.98%` | `49%` *(vs `50%`)* | `+358.4` (`+1.98 pp`) *(`50%`: `+177.5` = `0.58×`)* | `1.17×` *(`50%`: `0.58×`)* | **HOLD `49%`** (`50%` stays `< 1.00×` until W22's `interchange-3d-pmi-annotations` lifts live CI `>= 51.70%` -> ratchet in W23!) |
| **`@sjcad/leather`** | `40%` | `5,672` | `265` | `7,074` | `1,460` | `14,471` (`5,937`) | `41.03%` | `40%` | `+148.6` (`+1.03 pp`) | `0.56×` | **HOLD `40%`** (`41%` leaves `+3.9` muts!) |
| **`@sjcad/horology`** | `33%` | `350` | `0` | `329` | `373` | `1,052` (`350`) | `33.27%` | `33%` | `+2.8` (`+0.27 pp`) | `∞` | **HOLD `33%`** (W22's `horology-pmi-link` lifts live CI toward `~46%+` -> major ratchet in W23!) |
| **`@sjcad/assembly`** | `61%` | `2,732` | `128` | `1,272` | `442` | `4,574` (`2,860`) | `62.53%` | `61%` | `+69.9` (`+1.53 pp`) | `0.55×` | **HOLD `61%`** (`62%` shrinks to `0.19×` TO) |
| **`@sjcad/cam`** | `36%` | `6,430` | `160` | `5,697` | `2,806` | `15,093` (`6,590`) | **`43.66%`** | **`42%` (`+6 pp`)**<br>*(`41%`: `+5 pp`; `43%`: `+7 pp`)* | **`+250.9` (`+1.66 pp`)**<br>*(`41%`: `+401.9`; `43%`: `+100.0`)* | **`1.57×` SAFE**<br>*(`41%`: `2.51×`; `43%`: `0.63×`)* | **APPROVE `36% -> 42%` (`+6 pp`, `1.57×` TO!)** — `43%` is VETOED (`0.63× < 1.00×`). *(Conservative fallback `41%` at `2.51×` TO if `@hamilton` prefers extra cushion.)* |
| **Combined (`6` Pkgs)** | `6/6` | **`32,774`** | **`1,219`** | **`26,678`** | **`7,510`** | **`68,181`** (`33,993`) | **`49.86%`** | **`60 / 49 / 40 / 33 / 61 / 42`** | `0` `RuntimeError`s | **`>= 1.00×` on raised pkg** | **LOCKED WAVE 22 FLOOR VECTOR** |

#### B. Pure-TS `Q-01` Fleet Expansion (`97 -> 99` Shards, `111 -> 113` Pure Modules, `0` New `@anchor` Splits!)

| Stage | Shard Addition / Update | Exact `mutate` Pattern (`.github/workflows/mutation.yml`) | Est. LOC | Projected 2-vCPU CI *(Unverified — needs spike)* |
| :--- | :--- | :--- | :---: | :---: |
| **Phase 22A Track A** | `97 -> 97` (floor ratchet ONLY: `@sjcad/cam 36 -> 42%`, `Q-04` `6 -> 7` split) | Unchanged (`max shard 26.85 min <= 38.0 min` verified in `48173995483`) | — | **`<= 26.85 min`** |
| **Phase 22B Track C (`97 -> 99`)** | 1. Add **`interchange-3d-pmi-annotations`** (`@sjcad/interchange`, `24 -> 25` shards, `34 -> 35` pure modules)<br>2. Convert **`horology-pure`** (`L401-405`: `multi_shard: false -> true` with explicit 4-file `mutate`) + add **`horology-pmi-link`** (`@sjcad/horology`, `1 -> 2` shards, `4 -> 5` pure modules) | • **`interchange-3d-pmi-annotations`**: `src/3d/pmi-3d-annotations.ts`<br>• **`horology-pure`**: `src/involute-gear.ts,src/iso-286.ts,src/tolerance-stack.ts,src/gears/watch-gear-profiles.ts`<br>• **`horology-pmi-link`**: `src/pmi-tolerance-link.ts` | `~550 LOC`<br>`~680 LOC`<br>`~500 LOC` | **`~8–14 min`**<br>**`~3–5 min`**<br>**`~6–10 min`** |

#### C. Exact Line-Verified Synchronization Map Across Stryker / CI / Group Q Files (Verified Directly on `/tmp/sjcad-w22-plan`)

1. **`packages/cam/stryker.config.json`** (Phase 22A Track A): `thresholds.break: 36 -> 42`.
2. **`packages/interchange/stryker.config.json`** (Phase 22B Track C): append `"src/3d/pmi-3d-annotations.ts"` to `mutate` (`L42`, `34 -> 35`, preserving `thresholds.break: 49`).
3. **`packages/interchange/vitest.stryker.config.ts`** (Phase 22B Track C): append `'tests/3d/pmi-3d-annotations.test.ts'` (`L29`, strictly **excluding** OCCT `'tests/3d/pmi-3d-brep.test.ts'`!).
4. **`packages/horology/stryker.config.json`** (Phase 22B Track C): append `"src/pmi-tolerance-link.ts"` to `mutate` (`L21`, `4 -> 5`, preserving `thresholds.break: 33`).
5. **`packages/horology/vitest.stryker.config.ts`** (Phase 22B Track C): append `'tests/pmi-tolerance-link.test.ts'` (`L16`).
6. **`.github/workflows/mutation.yml`** (Phase 22B Track C):
   - `L1`: `97-Shard -> 99-Shard`; `L12`: `all 97 -> 99 parallel shards`; `L634`: `Merge 97 -> 99 Shards & Enforce Package Thresholds`.
   - After `L290` (`interchange-3d-step-pmi`): insert shard `interchange-3d-pmi-annotations` (`pkg: interchange`, `multi_shard: true`, `mutate: 'src/3d/pmi-3d-annotations.ts'`).
   - At `L401-405` (`horology-pure`): set `multi_shard: true`, `mutate: 'src/involute-gear.ts,src/iso-286.ts,src/tolerance-stack.ts,src/gears/watch-gear-profiles.ts'`, and immediately append shard `horology-pmi-link` (`pkg: horology`, `multi_shard: true`, `mutate: 'src/pmi-tolerance-link.ts'`).
7. **`scripts/run-mutation-summary.mjs`** (Phase 22B Track C):
   - `L13`: `97 -> 99 CI shards`.
   - `L79` (`interchange.shards`): append `'interchange-3d-pmi-annotations'` (`24 -> 25`).
   - `L117` (`horology.shards`): `['horology-pure'] -> ['horology-pure', 'horology-pmi-link']` (`1 -> 2`).
8. **`packages/kernel/tests/w11-group-q-tools.test.ts`**:
   - **Phase 22A Track A:** `L337` (`LINT_GROUPS` `toHaveLength(6) -> toHaveLength(7)`), `L343` (`6 -> 7 LINT_GROUPS`), `L524` (`cam: 36 -> 42`), `L1388-1414` (cam negative control: `41` killed / `59` survived failing `thresholds.break 42.00%`).
   - **Phase 22B Track C:** `L515-516` (`97 -> 99`), `L612` (`totalPureModules: 94 -> 96`), `L670` (add `'interchange-3d-pmi-annotations'`), `L693` (add `'horology-pmi-link'`), `L719/730/737/1447/1510` (`97 -> 99`, `buildComplete97ShardInputs -> buildComplete99ShardInputs` at `L1453`), **`L754-761` (ANTI-DEFECT CATCH: update `horology-pure` assertion to `multiShard: true` with explicit 4-file `mutate` + assert `horology-pmi-link`!)**, `L892` (`totalMutatedFiles: 111 -> 113`), `L893` (`splitFileCount: 18` unchanged!), and **`L1704` (ANTI-DEFECT CATCH: `expect(horologyExpectedFiles).toHaveLength(5)`)**!

---

### 4.3 `Q-04` ESLint `6 -> 7` Parallel Group Split Specification (`scripts/run-lint.mjs`)

Verified directly inside `/tmp/sjcad-w22-plan/scripts/run-lint.mjs:16-65` (`566` walked / `556` linted files at `v1.10.0`, `11.09–11.14 s < 11.8 s`):
- Replace `LINT_GROUPS[2]` (`domain-interchange-leather`, `scripts/run-lint.mjs:31-34`, currently `163` walked files = `90` interchange + `73` leather) with two disjoint groups:
  ```js
  Object.freeze({
    id: 'domain-interchange',
    args: Object.freeze(['packages/interchange', '--max-warnings=0']),
  }),
  Object.freeze({
    id: 'domain-leather',
    args: Object.freeze(['packages/leather', '--max-warnings=0']),
  }),
  ```
- Exact `7`-group file distribution (`0` omitted, `0` duplicated — proven automatically by `w11-group-q-tools.test.ts:343-395`):
  `kernel-src-and-scripts` (`74`), `kernel-tests` (`67`), `domain-interchange` (`90 -> 94`), `domain-leather` (`73`), `domain-horology-asm-cam` (`110 -> 112`), `app-src` (`55 -> 56`), `app-suites` (`97 -> 100`).
- Sync `packages/kernel/tests/w11-group-q-tools.test.ts:337` (`expect(runLintMod.LINT_GROUPS).toHaveLength(7)`) and `L343` (`7 LINT_GROUPS`). Peak worker RSS remains `~4.0–4.5 GB << 7.0 GB` on `ubuntu-latest`.

---

### 4.4 `OR-18` Platform & Science Manual Sync (`67 -> 69` `EQ-*`, `"1.10.0" -> "1.11.0"`, `20 -> 21` Audit Tests, `+0 B` `P-18`)

Verified directly inside `/tmp/sjcad-w22-plan/docs/manual/formula-registry.json` (`platformVersion: "1.10.0"`, `67` formulas, highest `EQ-INT-*` = `EQ-INT-014`, highest `EQ-HORO-*` = `EQ-HORO-008`) and `/tmp/sjcad-w22-plan/packages/app/tests/manual-science-audit.test.ts` (`L278` `'1.10.0'`, `L281` `67`, `20` `it(...)` tests):

- **Version Bump (`docs/manual/formula-registry.json:3`):** `"1.10.0" -> "1.11.0"`, `formulas.length: 67 -> 69`.
- **2 Collision-Free New Registry Entries:**
  1. **`EQ-INT-015`** — *3D B-Rep PMI Face-Anchor Extraction, Clip-to-Screen Projection & Single-Source-of-Truth MBD Parity (`X-04` / `D-02` / `K-08`)*:
     - Chapter: `docs/manual/06-interchange-and-physical-manufacturing.md` (`domain: "interchange"`, `provenance: "exact-analytical"`)
     - Formula: `n_hat = n_raw / ||n_raw||_2 (| ||n_hat|| - 1 | <= 1e-9); p_end = c_face + clamp(0.18*D_bbox, 0.4, 45)*(1+0.22*m)*n_hat; [cx,cy,cz,cw]^T = M_vp*[x,y,z,1]^T; x_px = 0.5*(cx/cw + 1)*W; y_px = 0.5*(1 - cy/cw)*H; max|t_3D - t_D02| <= 1e-9 mm; max|t_3D - t_AP242| <= 1e-9 mm`
     - Source files: `packages/interchange/src/3d/pmi-3d-annotations.ts`, `packages/interchange/src/3d/pmi-3d-brep.ts`
     - Exported symbols: `PMI_3D_CHARACTERISTIC_GLYPHS`, `normalizeUnitVec3Strict`, `computeDeterministicLeaderLengthMm`, `buildPmi3DAnnotationSceneFromFaces`, `projectPmi3DPointToScreen`, `projectPmi3DCalloutToScreen`, `formatPmi3DCalloutText`, `verifyMbdSingleSourceParity`, `extractPmi3DAnnotationsFromBRep`
  2. **`EQ-HORO-009`** — *3D PMI-to-`H-04` Tolerance Stack-Up Link: Diametral `Ø` Factor-of-2 Radial `±t/2`, Exact `MMC`/`LMC` Bonus & Closed-Form `Cp`/`Cpk` (`H-04` / `X-04`)*:
     - Chapter: `docs/manual/05-horology-gears-fits-and-kinematics.md` (`domain: "horology"`, `provenance: "normative"`)
     - Formula: `b_base = t / 2 (radial for Ø zone, bilateral for planar zone); b_bonus = |D_act - D_MMC|/2 (MMC) or |D_act - D_LMC|/2 (LMC), strictly 0 on RFS/flatness/runout/concentricity; b_total = b_base + b_bonus; T_WC = sum(|s_i*m_i|*b_total,i); sigma_G = sqrt(sum((s_i*m_i*sigma_i)^2)); Cp = (USL - LSL)/(6*sigma_G); Cpk = min((USL - mu_G)/(3*sigma_G), (mu_G - LSL)/(3*sigma_G))`
     - Source files: `packages/horology/src/pmi-tolerance-link.ts`, `packages/horology/src/tolerance-stack.ts`
     - Exported symbols: `convertPmiFrameToH04Contributor`, `evaluatePmiLinkedToleranceStack`, `buildDefaultMbdStackBindingsFromScene`, `analyzeToleranceStack`
- **Manual Chapters Updated:** `docs/manual/README.md`, `01-platform-architecture-and-precision.md`, `05-horology-gears-fits-and-kinematics.md`, `06-interchange-and-physical-manufacturing.md`, `08-calibration-accuracy-audit-and-diagnostics.md` (zero CDN links; offline `dist/manual.html` rebuilt cleanly).
- **Executable Audit (`packages/app/tests/manual-science-audit.test.ts`):** Update `L278` (`'1.10.0' -> '1.11.0'`), `L281` (`67 -> 69`), and append **Test `21 / 21`** (`EQ-INT-015` & `EQ-HORO-009`) proving live 3D B-Rep face-anchor extraction (`||n|| - 1 <= 1e-9`, `P-13 = 0`), perspective/ortho screen-space projection (`<= 1e-12 px`), factor-of-2 `Ø` radial `±t/2` & exact `MMC`/`LMC` bonus math (`<= 1e-9 mm`), `0` bonus enforcement on `RFS`/flatness/runout, `PASS -> FAIL` capability flip, and `<= 1e-9 mm` single-source parity across `3D PMI <-> H-04 <-> D-02 <-> X-04 STEP AP242 PMI`!

---

## 5. Golden Verification Strategy

Every claim is verified deterministically with zero relaxed tolerances:

| Verification Gate | Exact Analytical / Physical Test Case | Pass Tolerance / Invariant |
| :--- | :--- | :--- |
| **1. Factor-of-2 `Ø` & `MMC`/`LMC`/`RFS` Bonus Metrology (`Trap C-1`, `EQ-HORO-009`)** | Evaluate `POSITION Ø 0.020 [M] [A][B][C]` on `Ø10.000 +0.020/-0.000` hole at `D_actual = 10.012 mm` (`horology`: `Ø0.0020 [M]` on `Ø1.0000 +0.0040/-0.0000` at `1.0024 mm`; `leather`: `Ø0.20 [M]` on `Ø4.80 +0.10/-0.00` at `4.86 mm`); plus `LMC`, `RFS`, `flatness`, `circular-runout`, `total-runout`, `concentricity` | `baseHalfBandMm = 0.010` (exact `t/2`, NOT `0.020`!), `bonusMm = 0.006` (`|10.012 - 10.000| / 2`), `bilateralHalfBandMm = 0.016 mm` (`<= 1e-9 mm` across all 3 profiles); `bonusMm === 0` strictly on `RFS`, `flatness`, `circular-runout`, `total-runout`, `concentricity` |
| **2. 3D B-Rep Face-Anchor & Normal Metrology (`Trap C-2`, `EQ-INT-015`)** | Evaluate OCCT `MG-3` fixture plate with cylindrical through-bore (`80×50×12 mm`, bore `Ø12 mm` at `(40, 25)`) & `HG-1` watch bezel ring (`Ø36.6 mm`) via `extractPmi3DAnnotationsFromBRep` | World face anchor centroid matches `kernel.getFaceDescriptors` within **`<= 1e-6 mm`**, outward normal `| ||n|| - 1 | <= 1e-9`, `0` NaN/zero normals, `K-08` `3×` deterministic JSON, `P-13 = 0` (`getActiveShapeCount() === 0`) |
| **3. MBD Single-Source-of-Truth Round-Trip (`Trap C-3`)** | Drive `3D PMI IR`, `H-04` Stack-Up, `D-02` 2D Drawing SVG/DXF/PDF, and `X-04` STEP AP242 PMI export + re-import from one unified `StepAp242PmiPayload` | `verifyMbdSingleSourceParity`: **`<= 1e-9 mm`** tolerance parity across all 4 outputs; `X-04` re-import `<= 1e-6 mm`; `X-02` CAx-IF GVP `<= 1e-6 rel`; `K-08` `3×` SHA-256 byte-identical STEP/SVG/DXF/PDF; `0.000 µm` `mm <-> in <-> µm` display round-trip |
| **4. `H-04` Closed-Form & Negative Controls (`Trap C-4`)** | Compare `evaluatePmiLinkedToleranceStack` Worst-Case, RSS, Modified RSS (`k = 1.5`), `Cp`, `Cpk`, variance `%` against closed-form formulas; widen primary FCF `0.025 -> 0.250 mm`; inject invalid datum `'I'`, non-positive tolerance `0`, out-of-range `faceIndex`, or `actualMm` outside `[D_min, D_max]` | Closed-form match **`<= 1e-9`**; widening flips `withinSpecWorstCase` / `passedSpec` from `true -> false`; invalid inputs throw deterministic `RangeError` / `HorologyMathError` with `P-13 = 0` |
| **5. Viewport GPU/rAF Performance & Disposal (`Trap C-4`)** | Activate 3D PMI overlay in Playwright E2E, orbit-drag camera across 20 pointer steps, check WebGL errors, verify `0` `getBoundingClientRect()` calls inside `pmi-3d-overlay.ts` & `getProjectionState()`, clear overlay | **`0` extra WebGL draw calls** (`< 10` target), `P-09 >= 60 FPS`, `P-10 >= 30 FPS`, **`P-17 = 0`** long tasks, `0` console/page/WebGL errors, clean DOM/listener disposal on clear |
| **6. `Q-01`, `Q-02`, `Q-04`, `P-18`, `OR-14`, `OR-18`, E2E & Layer 2** | Local Stryker on `interchange-3d-pmi-annotations` & `horology-pmi-link`; `test:coverage`; `npm run lint` (`7` groups); `check-bundle-size.mjs`; `manual:audit` (`21/21`); E2E (`53/53`); Layer 2 (`01`–`25`) | Local Stryker **`>= 70%`** (`0` `RuntimeError`s); V8 lines **`>= 92%`** on new pure modules; `Q-04 < 11.8 s` (`0` warnings, `7` groups); `+0 B` WASM (`4,633,543 B`), `P-18 <=` Hamilton's binding Wave 22 cap; `OR-14` `702` entries + `33` prefixes (`100%`, `0` orphans); Layer 2 **`111/111 PASS`**, Script `25` **`4/4 PROVED_FAIL`** (`0` hooks), **`0.0000%` drift on ALL `24 / 24` historical golden dirs (`01`–`24`)!** |

---

## 6. Risks, Unknowns, Zero-Conflict Wave 22 Track Skeleton & Proposed `ADR 034` Outline

### 6.1 Risks & Honest Unknowns (`Unverified — needs spike`)

1. **Exact `P-18` Br11 JS Landing & Stage 0A vs Standby Trim Decision (`Unverified — needs spike`):** At `v1.10.0`, `P-18 = 487,380 B` (`12,620 B` reserve vs `500,000 B`; `2,620 B` below `490,000 B` Target). Option C projects `~+3.2–5.4 KB` Br11 (`~490.6–492.8 KB` raw before trim). Hamilton's `A18` owns the binding decision on whether to run a lean **Stage 0A `P-18` trim (`-4 to -7 KB`)** ahead of Phase 22A or run No-Stage-0A with mandatory `W22-R*` trim inside Track C. Either way, our headless/app design requires zero structural changes.
2. **Exact 2-vCPU CI Runtime of New Shards (`interchange-3d-pmi-annotations`, `horology-pmi-link`) (`Unverified — needs spike`):** Projected `~8–14 min` and `~6–10 min` based on `interchange-3d-step-pmi` (`8.83 min`) and `horology-pure` (`~3 min`). Keeping both new pure-TS modules `<= 650 LOC` guarantees wide margin below `38.0 min`.
3. **Exact Desktop `Q-04` Wall-Clock After `6 -> 7` Split (`Unverified — needs spike`):** Splitting `domain-interchange-leather` (`163` files) into `domain-interchange` (`90 -> 94`) + `domain-leather` (`73`) reduces max bucket size by `-33%` (`167 -> 112` files), projecting `~9.0–10.2 s < 11.8 s`, to be empirically timed in Track A.
4. **3D Badge Overlap Under Dense Callouts (`Unverified — needs spike`):** Deterministic co-located leader tier staggering handles multi-FCF faces (`flatness` + `datum [A]` on the `-Z` face); simple 2D screen-space vertical nudge (`<= 2` passes, `O(N^2)` for `N <= 16`) inside `pmi-3d-overlay.ts` keeps callouts readable during arbitrary camera orbits without altering world-space anchor points.

### 6.2 Recommended Disjoint Wave 22 Track Skeleton (`[Optional Stage 0A]` -> `Phase 22A [Track A ∩ Track B = ∅]` -> `Phase 22B [Track C]` -> `Stage Close`)

**Zero Cross-Track Collisions Proven (`Track A ∩ Track B = ∅`, zero shared files!):**

| Phase / Track | Branch | Strict Exclusive Writable Allowlist | Key Deliverable & Exit Gate |
| :--- | :--- | :--- | :--- |
| *(Optional, Hamilton `A18`-gated)* **Stage 0A** (`W22-STAGE0A-P18-HEADROOM`) | `feat/wave-22-stage0a` | Strictly zero-behavior-change `P-18` reclamation targets specified by Hamilton `A18` + `docs/handoffs/sessions/2026-12-09-wave-22-stage0a.md` | Restores `>= 18–20 KB` `P-18` reserve (`<= 482,000 B`), `+0 B` WASM, `24/24` historical golden dirs untouched |
| **Phase 22A — Track A** (`W22-Q01-CAM-RATCHET-AND-Q04-SPLIT`) | `feat/wave-22-track-a` | `packages/cam/stryker.config.json`, `scripts/run-lint.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `docs/handoffs/sessions/2026-12-09-wave-22-track-a.md` | Ratchets `@sjcad/cam 36% -> 42%` (`60/49/40/33/61/42`, `1.57×` TO), splits `LINT_GROUPS 6 -> 7` (`domain-interchange` + `domain-leather`), verifies `Q-04 < 11.8 s` (`0` warnings), `+0 B` App JS, `+0 B` WASM |
| **Phase 22A — Track B** (`W22-HEADLESS-3D-PMI-AND-H04-LINK`) | `feat/wave-22-track-b` | **Strictly NEW files only:** `packages/interchange/src/3d/{pmi-3d-annotations,pmi-3d-brep}.ts`, `packages/interchange/tests/3d/{pmi-3d-annotations,pmi-3d-brep}.test.ts`, `packages/horology/src/pmi-tolerance-link.ts`, `packages/horology/tests/pmi-tolerance-link.test.ts`, `docs/handoffs/sessions/2026-12-09-wave-22-track-b.md` *(NEVER touches `3d/index.ts`, `horology/src/index.ts`, `stryker.config.json`, or `vitest.stryker.config.ts`!)* | Complete pure-TS 3D PMI IR (`EQ-INT-015`), B-Rep face-anchor extractor (`P-13 = 0`), & PMI -> `H-04` stack-up link (`EQ-HORO-009`), Traps C-1..C-4 verified (`<= 1e-9 mm`), V8 `>= 92%` lines, local Stryker `>= 70%` (`0` `RuntimeError`s), `+0 B` App JS (not yet barreled), `+0 B` WASM |
| **Phase 22B — Track C** (`W22-APP-MBD-OVERLAY-AND-V1-11`, Sole Integrator) | `feat/wave-22-track-c` | `packages/interchange/src/3d/index.ts`, `packages/interchange/{stryker.config.json,vitest.stryker.config.ts}`, `packages/horology/src/index.ts`, `packages/horology/{stryker.config.json,vitest.stryker.config.ts}`, `.github/workflows/mutation.yml`, `scripts/run-mutation-summary.mjs`, `packages/kernel/tests/w11-group-q-tools.test.ts`, `packages/app/src/viewport/viewport.ts`, `packages/app/src/ui/{pmi-3d-overlay,machinery-panel}.ts`, `packages/app/src/{main.ts,styles.css}`, `packages/app/src/worker/{protocol,cad.worker}.ts`, `packages/app/public/knowledge/{shop-catalogs-v1,hover-help-v1}.json`, `packages/app/tests/{w22-3d-pmi-mbd-stackup,manual-science-audit}.test.ts`, `packages/app/e2e/{hover-help,w22-3d-pmi-mbd-stackup}.spec.ts`, `packages/app/handson/scripts/25-w22-3d-pmi-mbd-stackup.handson.ts`, `docs/handson/scripts/25-w22-3d-pmi-mbd-stackup.md`, `docs/handson/goldens/25-w22-3d-pmi-mbd-stackup/**`, `docs/manual/{README,01-*,05-*,06-*,08-*,formula-registry.json}`, `docs/handoffs/sessions/2026-12-09-wave-22-track-c.md` | Wires barrels (`0` `TS2308`), expands `Q-01` `97 -> 99` shards (`113` pure modules, `96` Ph. 2A, `18` split files unchanged, `horology-pure` multi-shard synced), wires `52 -> 52` RPCs + unified MBD builder + `0`-draw-call `Pmi3DOverlayLayer` + contextual `[hidden]` `mach-pmi-3d-controls` (`0.0000%` drift on `01`–`24`), `OR-14` `695 -> 702` entries / `31 -> 33` prefixes (`100%`), mandatory two-pass refresh, `OR-18` `67 -> 69` (`EQ-INT-015`, `EQ-HORO-009`, `"1.11.0"`, `21/21` audit), E2E `53/53`, Layer 2 Script `25` (`4/4 PROVED_FAIL`, `111/111`), `P-18 <=` Hamilton's binding cap, `+0 B` WASM |
| **Stage Close** (`chore/wave-22-close` -> `v1.11.0`) | `chore/wave-22-close` | Uniform `1.10.0 -> 1.11.0` `package.json`s + lockfile, `CHANGELOG.md`, `README.md`, `docs/USER-GUIDE.md`, `docs/benchmarks/**`, `docs/handoffs/**`, `docs/roadmap/MASTER-ROADMAP.md`, `docs/prompts/{INBOX,NEXT-CHAT}.md` | Uncontended desktop `verify`, `Q-02`, live 2-vCPU CI `99/99` `Q-01` (`<= 38.0 min`, `6/6` floors `60/49/40/33/61/42`), live 3-OS `E-02`, fresh cached corpora (`X-03`/`F-02`/`X-05`), Layer 2 `111/111` (`01`–`25`), `bench --check-regression` vs `v1.10.0` (`b03f7d0`), Dual `@jay` + `@hamilton` Brief `H18` Sign-Off -> cut annotated tag **`v1.11.0`**! |

*(Merge order in Phase 22A: **`Track A -> Track B`** — `0` conflicts in either order!)*

### 6.3 Proposed `ADR 034` Outline for Adams (`@adams`)

1. **Decision 1 — `P-18` Headroom Strategy (Hamilton `A18` Binding Stage 0A vs Standby Trim Ruling) & Strict `+0 B` WASM Freeze (`occt-wasm@5.18.6-sjcad.3` = `4,633,543 B`, `0` `wasm/**` or `occt-wasm-kernel.ts` Edits).**
2. **Decision 2 — Flagship Shop Vertical: Option C — Interactive 3D PMI Viewport Annotations & Live `H-04` Tolerance Stack-Up Link (True MBD, Acyclic `@sjcad/interchange` + `@sjcad/horology` Split, `52 -> 52` Unchanged Worker RPCs, `0` Extra WebGL Draw Calls, Zero-Reflow `getProjectionState`, Contextual Zero-Drift UI Preserving `24/24` Historical Golden Dirs `01`–`24`).**
3. **Decision 3 — `Q-01` Timeout-Safe Upward Ratchet (`60 / 49 / 40 / 33 / 61 / 42`, `@sjcad/cam 36% -> 42%` at `1.57×` Timeout Pool) & `97 -> 99`-Shard Pure-TS Fleet Expansion (`interchange-3d-pmi-annotations`, `horology-pmi-link`, `113` Pure Modules, `18` Split Files Unchanged).**
4. **Decision 4 — `Q-04` ESLint `6 -> 7` Parallel Group Split (`domain-interchange-leather` -> `domain-interchange` + `domain-leather`, `w11-group-q-tools.test.ts:337,343` Synced).**
5. **Decision 5 — `OR-18` Platform & Science Manual Sync (`67 -> 69` `EQ-*`: `EQ-INT-015`, `EQ-HORO-009`, `"1.10.0" -> "1.11.0"`, `21/21` Audit) & Mandatory Dual `@jay` + `@hamilton` Brief `H18` Per-PR Metrology Veto Gates.**
