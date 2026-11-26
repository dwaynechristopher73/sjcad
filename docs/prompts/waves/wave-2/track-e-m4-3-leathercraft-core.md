# Wave 2 — Track E (`M4.3-CORE`): Parametric Leathercraft Addon Engine & 2D Hide Nesting (`@sjcad/leather`)

## Context

Read these files in parallel before writing code:
- `docs/architecture/NORTH-STAR.md` (immutable charter: Leathercraft vertical, canonical IEEE-754 `mm`, `leather` precision profile)
- `docs/decisions/006-surfacing-and-leathercraft.md` (§3: shared `Polygon2DKernel` at `1e6` scale, variable seam allowances, neutral-axis gussets, skiving/hardware, NFP/IFP hide nesting)
- `docs/decisions/011-competitive-benchmarks-and-parity-gates.md` (metrics `L-02` `BEAT`, `L-03` `MUST-MATCH`, `L-04` `BEAT`, `L-05` `BEAT`; §6 corpus license hygiene — never commit third-party ESICUP XML files)
- `docs/research/R2-leathercraft-and-surfacing.md` (§3.4 leathercraft & nesting contracts, §4.5 seam allowance, gusset math, and NFP/IFP + BLF + Seeded SA nesting algorithms, §5.1 golden tests)
- `docs/architecture/OWNER-INPUTS.md` (§3.1–§3.3 hides, wallets, watch straps, belts, SPI; §5.1 `LG-1`/`LG-2`/`LG-3`/`LG-5`; §7 `OR-06`, `OR-09`, `OR-10`, `OR-12`)
- `docs/architecture/REFERENCE-SPECS.md` (§1 belts & US/EU size tables, §2 stitching, §3 wallets/watch straps/gusseted bags, §4.1 `1016 × 610 mm` Trotec Speedy 400 laser bed)
- `docs/prompts/waves/wave-2/WAVE-2-MANIFEST.md` (Wave 2 disjoint ownership & merge contract)
- Existing codebase seams (read-only):
  - `packages/leather/src/stitch-line.ts` (`Point2D`, `MM_PER_INCH`, `MACHINE_SPI_PRESETS`, `PRICKING_IRON_PITCHES_MM`, `LeatherMathError`, `generateStitchLine`, `offsetStitchPath`, `sampleArcSegment`, `spiToPitchMm`)
  - `packages/leather/src/hide-library.ts` (`OWNER_HIDE_LIBRARY`, `LEATHER_OZ_TO_MM`, `ozToMm`, `computeThicknessBand`, `computeStackThicknessBand`, `computeGussetClearanceAllowance`, `getHideMaterialById`, `HideMaterialProfile`, `LaminatedLayerSpec`)
  - `packages/interchange/src/2d/polygon-kernel.ts` & `packages/interchange/src/2d/clipper2-polygon-kernel.ts` (`Polygon2DKernel`, `createClipper2PolygonKernel`, `CLIPPER_SCALE = 1_000_000`, `Polygon2D`, `MultiPolygon2D`, `Bounds2D`, `signedPolygonArea`, `ensurePolygonWinding`, `computePolygonsBounds`)
  - `packages/interchange/src/2d/tiled-export.ts` (`DEFAULT_LASER_BED_MM`, `exportTiled2D`, `TiledExportOptions`, `TiledExportResult` — already exported from `@sjcad/interchange` for `OR-10`)
  - `packages/interchange/src/2d/export-2d-ir.ts` (`Export2DDocument`, `Layer2D`, `Contour2D`, `OperationLayer`, `polygonToContour2D` — exported from `@sjcad/interchange`)
  - `packages/kernel/tests/boundaries.test.ts` (headless package boundary rules)

### Verified Codebase Constraints
- `tsconfig.base.json` enforces `strict: true`, `exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true`, `verbatimModuleSyntax: true`, and ESM `.js` extensions on relative imports.
- Track E is the **sole Wave 2 owner** of `packages/leather/package.json` (adding ONLY workspace dependency `"@sjcad/interchange": "*"` alongside existing `"@sjcad/kernel": "*"` — **zero new external npm dependencies**) and `package-lock.json` (only if workspace linking updates it).
- Do not add `earcut` or any third-party npm package; implement any needed polygon ear-clipping / convex decomposition or segment self-intersection checks in pure TypeScript alongside `@sjcad/interchange`'s `Polygon2DKernel`.
- Track E is `kernel-only` (`Layer 2: N/A`).

### File Ownership Boundaries
- **Branch & Worktree:** `feat/wave-2-track-e` (inside Swarm `workspace: "share"` or isolated worktree `../sjcad-wave-2-track-e`).
- **Owned Allowlist (only create/edit these paths):**
  - `packages/leather/src/patterns/**` (include subpath barrel `packages/leather/src/patterns/index.ts`)
  - `packages/leather/src/nesting/**` (include subpath barrel `packages/leather/src/nesting/index.ts`)
  - `packages/leather/package.json` *(sole owner: additive workspace dep `"@sjcad/interchange": "*"` only; zero external npm deps)*
  - `package-lock.json` *(sole Wave 2 lockfile owner if workspace link updates it)*
  - `packages/leather/tests/patterns/**`
  - `packages/leather/tests/nesting/**`
  - `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-e.md`
- **Forbidden Shared Files (Coordinator-only or owned by other Wave 2 tracks — never modify):**
  - `docs/architecture/NORTH-STAR.md`, `docs/handoffs/CURRENT-STATE.md`, `docs/benchmarks/SCORECARD.md`, `docs/benchmarks/results/**`
  - `docs/prompts/NEXT-CHAT.md`, `docs/prompts/INBOX.md`, `docs/prompts/active-session.md`, `docs/roadmap/MASTER-ROADMAP.md`
  - `packages/kernel/src/index.ts` and `packages/leather/src/index.ts` *(Coordinator wires root re-exports in `chore/wave-2-close`; Track E tests import from `../../src/patterns/index.js` and `../../src/nesting/index.js`)*
  - `packages/leather/src/stitch-line.ts`, `packages/leather/src/hide-library.ts` *(read-only inputs)*
  - `packages/leather/src/unroll/**`, `packages/leather/tests/unroll/**` *(owned by Track D)*
  - `packages/kernel/**`, `packages/interchange/**`, `packages/horology/**`, `packages/assembly/**`, `packages/cam/**`, `packages/app/**`, `docs/handson/**`, root `package.json`, `eslint.config.mjs`, `scripts/**`, `.github/**`

---

## Goal

Based on the architecture, verified codebase seams, and ownership boundaries above, build the headless parametric leathercraft pattern engine (`packages/leather/src/patterns/`) and deterministic 2D hide/sheet NFP nesting engine (`packages/leather/src/nesting/`), reusing `Polygon2DKernel` / `createClipper2PolygonKernel` / `exportTiled2D` from `@sjcad/interchange` and read-only `stitch-line.ts` & `hide-library.ts`, satisfying ADR `011` gates `L-02` (`BEAT`), `L-03` (`MUST-MATCH`), `L-04` (`BEAT`), `L-05` (`BEAT`), and owner requirements `OR-06`, `OR-09`, `OR-10`, `OR-12` (unblocking `LG-1`/`LG-2`/`LG-3`/`LG-5`).

## Technical Specification

### 1. Unified Pattern Schema & Variable Per-Edge Seam Allowances (`packages/leather/src/patterns/pattern-schema.ts`, `seam-allowance.ts` — `L-02` `BEAT`)
- Define `LeatherPattern2D` matching R2 §3.4 (`id`, `name`, `leatherThicknessMm`, `netContour` CCW, `cutContour` CCW, `cutHoles` CW, `grainDirectionRad`, `stitchLines`, `skivingZones`, `hardwareMarkers`, `alignmentNotches`, `layerMapping` compatible with `@sjcad/interchange` `OperationLayer`) plus a clean converter `leatherPatternToExport2DDocument(patterns, options)` producing `@sjcad/interchange` `Export2DDocument` layers (`cut`, `stitch`, `score`/`pen`, `crease`, `construction`).
- **Variable Per-Edge Seam Allowance (`applyVariableSeamAllowance` — `L-02` `BEAT`):**
  - Accept CCW polygon edges with `defaultAllowanceMm >= 0`, `perEdgeOverrides` (`0 mm` = flush/raw burnished edge), `cornerJoin: 'miter' | 'bevel' | 'round' | 'notched-v'`, `miterLimit` (default `2.5`), and `notchAngleDeg`.
  - Offset each edge $e_i$ outward by $d_i \hat{\mathbf{n}}_i$; handle both equal and unequal adjacent allowances ($d_{i-1} \ne d_i$) via bounded miter intersection or clean perpendicular step/chamfer transition, apply requested corner join on convex corners, and pass the assembled loop through `Polygon2DKernel.booleanOp('union', ..., 'positive')` (at `CLIPPER_SCALE = 1e6`) to eliminate concave self-intersections cleanly.
  - Also offset interior `cutHoles` inward cleanly (emitting structured warning if a hole collapses).
  - Verify `L-02` across **50 diverse test cases** (rectangles, concave notches, acute angles, mixed `0 / 3 / 5 / 8 mm` per-edge allowances, all 4 corner joins, interior holes): perpendicular edge distance error `<= 1e-3 mm` and **0 self-intersections** (`100%` simple CCW output).

### 2. Neutral-Axis Perimeter-Matched Gusset Builder (`packages/leather/src/patterns/gusset-builder.ts` — `L-05` `BEAT`)
- Support `'exterior-flush'`, `'turned-interior'`, and `'accordion'` constructions across gusset depths `75–230 mm` (`REFERENCE-SPECS.md` §3.4), with leather thickness $t$ and neutral-axis bend factor $k \in [0.35, 0.55]$ (default `0.50`, rejecting out-of-range $k$ cleanly with structured error):
  - **Exterior-flush / wrapped:** $L_{\text{gusset}} = L_{\text{panel}} + \left(\sum_j \Delta\theta_j\right) k\, t$ across parent panel edge chain (including straight + arc/filleted corners).
  - **Turned-interior:** Gusset stitch-line length matches parent panel stitch-line length identically; flat width $W_{\text{gusset}} = D_{\text{depth}} + 2 m_{\text{seam}} + 2\left(\frac{\pi}{2} k\, t\right)$.
  - **Accordion:** Parameterized pleat fold count + fold crease lines (`crease` layer) matching parent side lengths.
- Synchronize stitch lines **1:1** with the parent panel via `generateStitchLine` from `../stitch-line.js` (equal hole count and aligned arc-length stations), placing a center registration V-notch at exact $L_{\text{gusset}} / 2$ and corner alignment ticks at every accumulated parent corner station.
- Gate `L-05`: perimeter mismatch `<= 0.05 mm` and exact 1:1 stitch-hole count match.

### 3. Skiving Zones, Hardware Hole Library & Laminated Multi-Layer Construction (`packages/leather/src/patterns/skiving-and-hardware.ts`, `laminated-layers.ts` — `OR-06`)
- **Skiving Zones:** Implement `SkivingZone` (`'feathered-zero' | 'linear-bevel' | 'step-lap' | 'folded-edge'`, `'flesh' | 'grain'` side, `widthMm`, `nominalThicknessMm`, `targetEdgeThicknessMm`), generating inward boundary `score`/`pen` zone polygons and fold-crease segments.
- **Hardware Hole Library:** Implement `HardwareMarker` presets (`rivet-double-cap`, `rivet-copper`, `chicago-screw`, `snap-line-20`, `snap-line-24`, `snap-magnetic`, `buckle-prong-slot`, `sam-browne-stud`, `grommet-eyelet`, `custom-round`, `custom-oblong`) generating exact 2D `cut` hole/slot contours and `construction` cap-clearance circles.
- **Laminated Multi-Layer Construction (`OR-06`):** Build `buildLaminatedPatternStack(...)` modeling multi-layer assemblies (face leather + liner leather + optional thin spring-steel/stainless core) with per-layer trim/skim offsets (e.g., core inset cleanly inside the stitch line with configurable margin, optional rough-cut trim allowance on outer/liner layers, grain orientation per layer, and total thickness tolerance bands computed via `computeStackThicknessBand` from `../hide-library.js`).

### 4. Parametric Leather Product Templates (`packages/leather/src/patterns/{belt-template,wallet-template,watch-strap-template}.ts` — `OR-09`, `OR-10`, `OR-12`)
- **Configurable Belt Feature Library (`OR-09`, unblocks `LG-1`):**
  - One parametric builder driving all owner widths (`30, 35, 40 mm` and `25.4, 31.75, 38.1 mm` / `1, 1.25, 1.5 in`) and full **US `26–60 in`** & **EU `70–130 cm`** size runs (`L = F + S + T`, `A = (n - 1) * p`, verified against `REFERENCE-SPECS.md` §1.2).
  - Dual presets: **dress** (`5` holes @ `25.4 mm` US / `25.0 mm` EU, `3.0–3.5 mm` stitch margin, `5–7 spi`) & **heavy/gun** (`7` holes @ `19.05 mm`, `4.0–4.5 mm` stitch margin, `4–5 spi`).
  - All **3 hole shapes** (oval/teardrop `5 × 3.5 mm`, round `3/16 in` `~4.8 mm`, round `5/32 in` `~4.0 mm`), **3 tip shapes** (`english-point`, `round`, `trapezoid`) + custom tip profile callback/points, **3 keeper layouts** (`fixed-stitched` `15–20 mm`, `fixed-between-fasteners` `25–30 mm`, `floating-only`) + custom R&D positions, parameterized buckle-fold allowance `F` (`50.8 mm` US / `50 mm` EU default), and optional `OR-06` laminated + thin steel core layers.
- **Belt Split-and-Register Preset (`OR-10`):**
  - Provide `buildBeltTiledExport(beltSpec, tiledOptions?)` converting belt `LeatherPattern2D` layers to `@sjcad/interchange` `Export2DDocument` and invoking `exportTiled2D` (default `DEFAULT_LASER_BED_MM` = `1016 × 610 mm`, configurable overlap & cross-hair registration marks) so sizes `34–60` (up to `1714.5 mm`) tile deterministically with `exceededBed === true` and matching overlap registration marks.
- **Multi-Style Wallet Templates (`OR-12`, unblocks `LG-2`):**
  - Parameterized across all **3 owner styles** (`OWNER-INPUTS.md` §3.1a, `REFERENCE-SPECS.md` §3.1 & §3.3): (1) `'bifold-turned'` (ISO/IEC 7810 ID-1 card `85.60 × 53.98 mm` + US banknote `155.96 × 66.29 mm`, `98–102 mm` slot width, `45–50 mm` T-slot reveal, `3–4 mm` seam allowance, `5–6 mm` turned-edge skived allowance), (2) `'slim-raw-edge'` (`92–95 mm` outer width, `0 mm` turn allowance, burnished edges), and (3) `'custom'` maker-defined parameters. Emits multi-panel `LeatherPattern2D[]` with 1:1 paired perimeter stitch counts across mating panels.
- **Multi-Style Watch-Strap Templates (`OR-12`, unblocks `LG-5`):**
  - Parameterized across **both owner styles** (`OWNER-INPUTS.md` §3.1a, `REFERENCE-SPECS.md` §3.2): (1) `'dress-standard'` (`115/75 mm`, `20/18` or `20/16` taper, `6–7` holes @ `6.0–7.0 mm` pitch, `2.0 mm` round or `2 × 3 mm` oval, flat `2.5–3.0 mm` or padded `4.0–4.5 mm` tapering to `2.2–2.5 mm`, `8–10 spi`) and (2) `'heavy-tool'` (`4.0 mm` unpadded / `5.0 mm` padded, `7` holes @ `6.5 mm` pitch, `22/20` or `20/20` taper), including lug spring-bar fold/skiving zones (`1.5 mm` spring bar) and buckle tang slot.

### 5. Deterministic 2D Hide & Sheet Pattern Nesting (`packages/leather/src/nesting/**` — `L-03`, `L-04` `BEAT`)
- **Geometry Engine:** Use `Polygon2DKernel` (`createClipper2PolygonKernel()`, `CLIPPER_SCALE = 1e6`) from `@sjcad/interchange`.
- **Usable Hide & Clearance Prep:**
  - Erode `boundaryPolygon` inward by `borderMarginMm` (`offset(..., -borderMarginMm)`), then subtract `defectZones` via `booleanOp('difference')` to compute $H_{\text{usable}}$.
  - Pre-inflate each part's `cutContour` outward by $\delta_{\text{part}} = \frac{1}{2}(\text{partSpacingMm} + \text{laserKerfMm})$ so touching placements guarantee exact cut clearance.
- **IFP & NFP Computation (`nfp.ts`):**
  - Compute grain-legal rotations from `GrainLockMode` (`'locked-0'`, `'bidirectional-0-180'`, `'orthogonal-90'`, `'free-step'`) anchored to `hideGrainAngleRad` (enforcing grain alignment strictly within `±1 deg`, `L-04`).
  - Compute Inner-Fit Polygons (`IFP`) against $H_{\text{usable}}$ (including interior defect holes) and cache exact pairwise No-Fit Polygons (`NFP`) using `Polygon2DKernel.minkowskiDiff` + pure-TS concave-to-convex decomposition where needed so concave pockets/notches pack tightly without overlap.
- **Placement & Seeded Simulated Annealing (`nester.ts`):**
  - Bottom-Left-Fill (BLF) over feasible boundary vertices $\mathcal{F}_i = \text{IFP}(H_{\text{usable}}, P_i) \setminus \bigcup_{j < i} \text{NFP}(P_j, P_i)$, minimizing strip length / bounding-box area (sheets) or backbone-aligned compactness (irregular hides), spawning additional sheets cleanly when parts exceed a single sheet.
  - Deterministic **Seeded Simulated Annealing** (Mulberry32 PRNG keyed by `randomSeed`) perturbing placement order & grain-legal rotations within `maxIterations` and `timeBudgetMs`, guaranteeing **bit-identical** `NestingResult` for identical seeds.
- **Mandatory Exact Post-Verification (`L-04` `BEAT`):**
  - Verify every placed pair $(P_i, P_j)$ has `booleanOp('intersection')` area `=== 0` (at inflated clearance) and every placed part has `booleanOp('difference', [P_i], H_usable)` area `=== 0`, setting `verifiedNonOverlapping` and `verifiedWithinUsableBounds`.
- **Reproducible ESICUP-Style Irregular Benchmark Suite (`packages/leather/tests/nesting/l03-nesting-bench.test.ts` — `L-03`):**
  - Build pure-TS programmatic irregular polygon benchmark instances (L-shapes, notched/concave polygons, multi-panel leather kits — never commit third-party ESICUP XML files per ADR `011` §6) verifying bit-identical seeded determinism, zero overlaps, and high packing utilization (`>= 95%` against known optimal/reference packing on exact-tiling and irregular benchmark suites within bounded time).

---

## Non-Goals

- Do not touch `packages/kernel/**`, `packages/interchange/**`, `packages/app/**`, `packages/leather/src/index.ts`, `packages/leather/src/stitch-line.ts`, `packages/leather/src/hide-library.ts`, or `packages/leather/src/unroll/**`.
- Do not add any external npm dependencies to `packages/leather/package.json` or root `package.json` (only add workspace dep `"@sjcad/interchange": "*"`).
- Do not commit third-party licensed ESICUP XML datasets to Git (ADR `011` §6).
- Do not implement 3D-to-2D surface unrolling or `Squish` (owned by Track D).

---

## Verification Protocol

1. Name ADR `011` Vitest tests starting with their exact metric IDs (`L-02`, `L-03`, `L-04`, `L-05`) so `run-benchmarks.mjs` can ingest them cleanly at Wave 2 close.
2. Cover golden verification suites in `packages/leather/tests/patterns/` and `packages/leather/tests/nesting/`:
   - `L-02`: 50-case variable per-edge seam-allowance suite across all 4 corner joins (`miter`/`bevel`/`round`/`notched-v`), unequal allowances including `0 mm`, concave corners, and interior holes (`<= 1e-3 mm` accuracy, `0` self-intersections).
   - `L-05`: Exterior-flush, turned-interior, and accordion gussets across `75–230 mm` depth and $k \in [0.35, 0.55]$ (`<= 0.05 mm` perimeter match, exact 1:1 stitch-hole count match, center notch at $L/2$).
   - `OR-06`, `OR-09`, `OR-10`, `OR-12`: Laminated + steel-core stack offsets & thickness bands; full US `26–60` & EU `70–130` belt sizing + 3 hole shapes + 3 tip shapes + 3 keeper modes; size 60 (`1714.5 mm`) belt tiled split-and-register export over `1016 × 610 mm` bed; bifold-turned / slim-raw-edge / custom wallets with paired mating stitch counts; dress & heavy/tool watch straps.
   - `L-04`: Irregular hide polygon with `>= 2` interior defect/scar zones + `>= 12` mixed concave/rectangular panels under `bidirectional-0-180` & `locked-0` grain locks (`0` defect overlaps, `0` part overlaps with kerf + spacing inflation, grain angle within `±1 deg`, bit-identical repeatability per `randomSeed`).
   - `L-03`: Reproducible ESICUP-style irregular nesting benchmark suite confirming deterministic seeded utilization and zero overlaps.
3. Run the full validation chain in one shell pass:
   ```bash
   npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle
   ```
4. Verify strict ownership with `git diff --name-only main..HEAD` (zero files outside Track E's Owned Allowlist).
5. Write `docs/handoffs/sessions/<YYYY-MM-DD>-wave-2-track-e.md` using `docs/handoffs/SESSION-REPORT-TEMPLATE.md`.
6. **70% Context Ceiling:** If approaching ~70% context before full completion, stop starting new sub-tasks, ensure the worktree compiles cleanly, commit WIP on `feat/wave-2-track-e`, write the session handoff report, and exit cleanly.

---

## Definition of Done (3 Binary Pass/Fail Checks)

1. **Contract & Accuracy (`PASS/FAIL`):** `npm run typecheck && npm run lint && npm run test:unit && npm run build && npm run check:bundle` pass with `0` failures and `0` skipped tests: `L-02` achieves `<= 1e-3 mm` offset accuracy and `0` self-intersections across all 50 cases; `L-05` achieves `<= 0.05 mm` gusset perimeter error and exact 1:1 stitch-hole count pairing; `L-04` achieves `0` defect/part overlaps and grain alignment within `±1 deg` on irregular hides with scars; `L-03` reproducible irregular nesting benchmark is bit-identical per seed; and `OR-06`/`OR-09`/`OR-10`/`OR-12` belt, laminated steel-core, tiled belt split-and-register, wallet, and watch-strap golden tests pass.
2. **Failure-Mode & Boundary Guard (`PASS/FAIL`):** `packages/kernel/tests/boundaries.test.ts` passes (`5/5`, zero `occt-wasm`/`three`/DOM/`@sjcad/app` imports), `packages/leather/package.json` adds ONLY `"@sjcad/interchange": "*"` with zero external npm dependencies, and `git diff --name-only main..HEAD` touches zero Forbidden Shared Files (including zero edits to `packages/leather/src/index.ts`, `stitch-line.ts`, `hide-library.ts`, or `unroll/**`).
3. **Edge / Diagnostic Trap (`PASS/FAIL`):** Invalid negative seam allowances, out-of-range neutral-axis $k \notin [0.35, 0.55]$, collapsed interior holes, unplaceable oversized parts exceeding usable hide bounds, or belt core widths violating stitch-line clearance throw structured domain errors or return explicit diagnostics (`unplacedPatternIds` / warnings) without silent `NaN`, silent overlaps, or fabricated unmeasured hide stretch values.
