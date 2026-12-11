# ADR 037: SolidCraft Evaluation & Selective Adoption Strategy (Option A)

- **Status:** Accepted (`2026-12-10`)
- **Evaluated Reference:** `tangency-labs/solidcraft` `HEAD 632a81afcf` (`v0.60.2`, cloned locally to gitignored `.reference/solidcraft`, `5,476,436 LOC` across `102` Rust crates [`72` root workspace + `30` `solidcore` crates], `772` third-party crates, `1.5 GB` pre-build) & live open issues snapshot (`.reference/solidcraft-open-issues.json`).
- **SJ Cad Baseline (`origin/main` `8b019a1`, Wave 24 `v1.13.0` atop `v1.12.0`):** `1,243+` Vitest (`210+` files), `55/55` Playwright E2E, `119/119` Layer 2 (`01`–`27`), `109/112` Scorecard (`81/83` Parity, `25/25` Lead `100%`), `103`-shard `Q-01`, `9`-group `Q-04`, `P-18 = 482.5–490 KB` JS (`<= 500,000 B` cap) / `4,633,543 B` WASM Brotli (`occt-wasm@5.18.6-sjcad.3`).
- **Independent Audits:** `@franklin` (CAD/CAM capabilities & recurring issue root-cause trace) and `@hamilton` (licensing boundaries, `P-01`–`P-18` web/memory/CI envelopes, and `NORTH-STAR.md` / `OWNER-INPUTS.md` metrology).
- **Related ADRs:** Preserves [NORTH-STAR.md](../architecture/NORTH-STAR.md), ADR `001` (kernel selection), ADR `011` (`P-18` & competitive parity), ADR `012` (headless boundaries), ADR `024` (platform science manual), and ADR `036` (Wave 24 `v1.13.0`).

---

## 1. Context & Problem Statement

Owner requested downloading open-source **SolidCraft** (`tangency-labs/solidcraft`) to evaluate whether SJ Cad should build from SolidCraft's codebase (solving its continuously reported issues) or selectively adopt its strengths while continuing on SJ Cad's TypeScript + `occt-wasm` platform.

We evaluated three architectural options:
- **Option A (Selective Adoption):** Keep SJ Cad's `v1.12.0` / `v1.13.0` TS + `occt-wasm` architecture; wire zero-friction `CC0-1.0` STEP conformance fixtures into **Wave 25 (`v1.14.0`)** `X-03` verification (`+0 B` runtime) and queue clean-room adoptions of SolidCraft's highest-leverage architectures (Node/CLI + stdio MCP command bus, constructive sketch decomposition, `AC1015` DXF / contact / DFM references) for **`v1.14+` / `v1.15+`**.
- **Option B (Hybrid Rust/WASM + SJ Cad TS):** Keep SJ Cad's UI/domain packages and OCCT B-Rep, while compiling select SolidCraft crates to lazy-loaded WASM.
- **Option C (Rust Base Pivot):** Strip SolidCraft's branded artwork, install Rust `1.99.1`, fix SolidCraft's recurring bugs, and rewrite SJ Cad's Leathercraft, Horology, and Multi-Axis CAM verticals onto SolidCraft's core.

---

## 2. Empirical Audit Summary

### 2.1 Why Option C (SolidCraft Base Pivot) Is Rejected
1. **Catastrophic `P-18` Browser Envelope Failure (`~15.6×` Over Cap):** SolidCraft's own `xtask/web-size-budget.toml` records **`204.9 MB` raw / `72.3 MB` gzip** WASM (cap `256 MB` / `90 MB`) vs. SJ Cad's immutable `<= 5.00 MB` Brotli WASM cap (`4.633 MB` verified). Its web app (`apps/solidcraft-web`) runs B-Rep/sketch/UI on the **main UI thread** (`compute_worker.rs` offloads only Form checks by re-instantiating the `205 MB` WASM), violating `NORTH-STAR.md` §4.2 and `P-17 = 0`.
2. **Zero Coverage Across All Three SJ Cad Verticals & `OR-01`–`OR-18`:**
   - **CNC CAM (`0%`):** `crates/feature-cam` and `crates/engine-cam` are **mechanical radial lift-cam lobe generators** (Norton handbook), **not** CNC CAM. SolidCraft's `ROADMAP.md` confirms *"There is no CAM in SolidCraft yet"* — zero toolpaths, zero volumetric sim, zero G-code post-processors, zero multi-setup workholding/probing, zero Bridgeport DRO sheets (`OR-04`, `OR-08`).
   - **Leathercraft (`0%`):** `solidcore-develop/src/develop.rs` strictly rejects all double-curved (`K != 0`) surfaces (`NotDevelopable`), blocking wet-molded unrolling (`LG-4`). Zero stitch/SPI, skiving, gussets, specialty construction, hide nesting, kerf compensation, pass-through laser tiling, clicker-die tonnage, or HPGL/PLT (`OR-01,02,05–07,09–13`).
   - **Horology (`0%`):** No `µm` display unit (`crates/display-units`), `1e-3 mm` export/arc floor (`crates/io`, `crates/exchange`), `1e-2 mm` face-offset floor, zero watch gear/NIHS-20-02/escapement generators, and mesh-chord contact penetration of **`0.115 mm`** (`#30205` — >2× a `0.05 mm` watch module, ~1,000× too coarse for `1 µm` watchmaking).
3. **Continuously Reported Issues Split Into Quick Fixes vs. Multi-Quarter Kernel R&D:**
   - *Localized / fixable in days–2 weeks:* `#30225` (P1 web fillet/chamfer panic from unguarded `std::thread::scope`/`Builder` on `wasm32`), `#30156` (up to ~20 GB held across 25+ `thread_local!` caches after closing last tab), `#30195` (`17–46 s` undo storms from `256 MiB` snapshot cap + missing `Feature::reads` on targetless `Through All`/tapped holes), `#30199` (2nd Cancel Sketch `Arc::ptr_eq` collision), `#30221` (missing swept-AABB broadphase in `motion_sweep.rs`), `#30184`/`#30177` (pattern eval), `#30182`/`#30180`/`#30208` (sketch edge cases), `#30172`/`#30170`/`#30206` (STEP part-number/split/OCCT placeholder bugs).
   - *Deep `0.0.x` `solidcore` (`2.55M LOC` NVIDIA SMLib port) limitations (months to multi-quarter R&D):* Fillets & G2 corners (`#30143`, `13/22` `kernel_cases_known_failing/fillets/`), boolean SSI/sweep stitching (`#30248` `fix_gaps`, `#30247`), topological apex collapse on drafts (`#30176` `EdgeVanishes`), singular surface loft rejections (`#30146` `IsFlatCorner`), and exact B-Rep contact (`#30205`).
4. **Extreme Local Dev & CI Cost:** Requires pinned Rust `1.99.1` (`edition = "2024"`, not installed locally), `1.5–2 min` incremental thin-LTO links, and 8–16-vCPU paid Blacksmith CI runners with `20 GB` `sccache` sticky disks and `120–240 min` job timeouts (vs. SJ Cad's standard GitHub Actions CI).

### 2.2 Why Option B (Hybrid Rust/WASM) Is Deferred
SJ Cad has only **`366 KB`** of WASM headroom below `P-18` (`4,633,543 B / 5,000,000 B`, `166 KB` below the `4.800 MB` watch threshold). Embedding a secondary Rust/WASM runtime introduces dual-language CI complexity, data-model duplication, and high `P-18` regression risk without unblocking any active Wave metric.

---

## 3. Decision (Option A — Selective Adoption & License Firewall)

1. **Stay on SJ Cad's TypeScript + `occt-wasm` Platform:** Preserve our shipped `v1.12.0` / `v1.13.0` vertical lead (`109/112` Scorecard, `25/25` Lead, `P-18` compliant) with zero `NORTH-STAR.md` drift.
2. **Retain `.reference/` Strictly Out of Git:** Add `.reference/` to `.gitignore` so local read-only upstream checkouts never pollute `git status`.
3. **Enforce a Strict License Firewall:**
   - **NEVER copy (`LicenseRef-SolidCraft-Brand`):** Any of the `526` restricted brand/artwork files (`crates/look/icons/**`, `assets/icons/app/**`, `assets/branding/**`, `crates/viewport/src/app_icon.rs`) or third-party trademarks (`discord.svg`, `kofi.svg`, `blacksmith-ci-powered.png`).
   - **Frictionless public domain (`CC0-1.0`):** May be adopted directly with provenance attribution (STEP conformance corpus below).
   - **Clean-room vs. direct port (`MIT OR Apache-2.0` / `Apache-2.0` `solidcore`):** Prefer clean-room TypeScript implementations inspired by SolidCraft's architecture and published algorithms. If any code is ever directly ported from `solidcore/`, retain `solidcore/NOTICE` (NVIDIA Omniverse `usd-brep` attribution) per Apache-2.0 §4.

---

## 4. Actionable Adoption Plan

### 4.1 Wave 25 (`v1.14.0`) Planning Intake (`+0 B` Runtime JS/WASM)
- **`17` Unique `CC0-1.0` STEP Conformance Fixtures (`X-03` Companion Suite):** Wire the `17` formula-generated `CC0-1.0` STEP parts from `https://github.com/dan335/step-conformance` (`corpus/generated`, commit `96f30bb`; staged locally in `.reference/solidcraft/tests/step-conformance/` — `cone_point`, `cone_point_vertex`, `cylinder`, `cylinder_inch`, `cylinder_nurbs`, `cylinder_placed`, `cylinder_seam`, `cylinder_twice`, `dome`, `dome_nurbs`, `far_cylinder`, `grooved_shaft`, `plate_100_holes`, `sheet_disc`, `tiny_pin`, `torus_ring_nurbs`, `washer`) into Wave 25 `X-03` STEP import/volume/bbox/face-count regression verification (including imperial inch conversion `cylinder_inch`, large-coordinate `far_cylinder`, micro-scale horology `tiny_pin`, and NURBS `cylinder_nurbs`/`dome_nurbs`/`torus_ring_nurbs`).
- **Regression Guardrails Learned From SolidCraft's Open Issues:** Ensure SJ Cad's STEP/interchange regression suite explicitly asserts part-number round-trip (`#30172`), shared sub-assembly export (`#30170`), and OCCT translator placeholder-name hygiene (`#30206`).

### 4.2 `v1.14+` / `v1.15+` Selective Adoption Backlog
1. **Unified JSON Command Bus + Headless CLI + Stdio MCP Server (`0 B` Browser Bundle Delta):** Adopt SolidCraft's standout automation pattern (`crates/engine` + `crates/mcp*` + `typescript/src`) as a Node/CLI + stdio MCP companion package driving SJ Cad's existing 6 headless packages (`@sjcad/{kernel,interchange,leather,horology,assembly,cam}`) through the same deterministic command pipeline as the browser UI.
2. **Constructive 2D Sketch Decomposition:** Clean-room TS adoption of Owen (1991) / Fudos-Hoffmann (1997) cluster decomposition ahead of SJ Cad's LM solver (referencing `crates/sketch/src/decompose.rs`) plus associative freeform spline offsets.
3. **Interchange, Contact & DFM Hardening References:**
   - AutoCAD `AC1015` DXF dictionary/symbol-table completeness (`crates/io/src/dxf_out.rs`) to strengthen industrial DXF interoperability.
   - Exact `1e-6 mm` flat-prism outline contact checks (`crates/feature-contact`) and CNC dogbone/tab-slot/machinability DFM rules (`crates/feature-fabrication`).
   - Watertight face-tagged CAE snapshot schema (`crates/exchange`) and interval-arithmetic developability bounds (`solidcore-develop/src/flat.rs`).

---

## 5. Revisit Gate (Future Kernel-Swap Criteria)

Only re-open Option B/C for a dedicated R&D spike if a future `solidcore` release satisfies **all four** hard gates:
1. `solidcore` reaches `>= 1.0` B-Rep maturity with `0` known-failing fillet/boolean/draft regressions on SJ Cad's Golden Projects.
2. Verified `<= 1e-4 mm` horology B-Rep and exact contact precision (eliminating `#30205`-class mesh penetration).
3. Clean single-threaded `wasm32` execution inside a Dedicated Web Worker with zero thread panics (`#30225`) and `P-13 = 0` memory release.
4. Standalone `solidcore` Brotli WASM footprint fits within SJ Cad's `P-18 <= 5,000,000 B` ceiling.
